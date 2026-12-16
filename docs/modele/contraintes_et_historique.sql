-- =============================================================================
--  PILOT DPI — Contraintes, historique et fonctions métier
--
--  Ce que Prisma ne sait pas exprimer dans schema.prisma.
--  À appliquer APRÈS la migration initiale générée par Prisma :
--
--    npx prisma migrate dev --name init
--    npx prisma migrate dev --create-only --name contraintes_et_historique
--    → coller ce fichier dans le migration.sql créé, puis :
--    npx prisma migrate dev
--
--  PostgreSQL 13 minimum (gen_random_uuid intégré). Testé sur PostgreSQL 16.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Règles de cohérence (CHECK)
--    Le fichier Excel actuel contenait un projet « Terminé » à 65 % :
--    la base refuse désormais ce cas.
-- -----------------------------------------------------------------------------

ALTER TABLE projets
  ADD CONSTRAINT ck_projets_avancement_borne
    CHECK (avancement BETWEEN 0 AND 100),
  ADD CONSTRAINT ck_projets_termine_a_100
    CHECK (statut <> 'TERMINE' OR avancement = 100),
  ADD CONSTRAINT ck_projets_dates
    CHECK (date_fin_prevue IS NULL OR date_debut IS NULL OR date_fin_prevue >= date_debut),
  ADD CONSTRAINT ck_projets_budgets_positifs
    CHECK (COALESCE(budget_prevu, 0) >= 0 AND COALESCE(budget_consomme, 0) >= 0),
  ADD CONSTRAINT ck_projets_charge_positive
    CHECK (charge_estimee_jh IS NULL OR charge_estimee_jh >= 0);

ALTER TABLE jalons
  ADD CONSTRAINT ck_jalons_dates
    CHECK (date_debut IS NULL OR date_fin_prevue >= date_debut);

ALTER TABLE snapshots_projet
  ADD CONSTRAINT ck_snapshots_avancement_borne
    CHECK (avancement BETWEEN 0 AND 100);

ALTER TABLE reunions
  ADD CONSTRAINT ck_reunions_pas_sa_propre_precedente
    CHECK (reunion_precedente_id IS NULL OR reunion_precedente_id <> id);


-- -----------------------------------------------------------------------------
-- 2. Index partiels : déclarés dans schema.prisma (preview « partialIndexes »)
--    - ux_projet_responsables_un_principal : un seul responsable principal
--    - ux_alertes_cle_active : une seule alerte ACTIVE par clé
-- -----------------------------------------------------------------------------


-- -----------------------------------------------------------------------------
-- 3. Historique automatique
--
--    Chaque INSERT / UPDATE / DELETE sur les tables suivies écrit dans
--    `historique` : une ligne par champ modifié, avec l'ancienne et la
--    nouvelle valeur.
--
--    L'auteur est lu dans la variable de session `app.utilisateur_id`.
--    Côté NestJS, chaque écriture passe par une transaction qui la positionne :
--
--      await prisma.$transaction(async (tx) => {
--        await tx.$executeRaw`SELECT set_config('app.utilisateur_id', ${userId}, true)`;
--        await tx.projet.update({ ... });
--      });
--
--    Le `true` limite la variable à la transaction : pas de fuite entre requêtes.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_historiser() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_auteur   uuid := NULLIF(current_setting('app.utilisateur_id', true), '')::uuid;
  v_ancien   jsonb;
  v_nouveau  jsonb;
  v_entite_id text;
  v_champ    text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN v_ancien  := to_jsonb(OLD); END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN v_nouveau := to_jsonb(NEW); END IF;

  -- Les tables de liaison n'ont pas de colonne id : on rattache au projet
  v_entite_id := COALESCE(v_nouveau ->> 'id', v_ancien ->> 'id',
                          v_nouveau ->> 'projet_id', v_ancien ->> 'projet_id');

  IF TG_OP = 'INSERT' THEN
    INSERT INTO historique (entite, entite_id, operation, nouvelle_valeur, auteur_id)
    VALUES (TG_TABLE_NAME, v_entite_id, 'CREATION', v_nouveau::text, v_auteur);
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    INSERT INTO historique (entite, entite_id, operation, ancienne_valeur, auteur_id)
    VALUES (TG_TABLE_NAME, v_entite_id, 'SUPPRESSION', v_ancien::text, v_auteur);
    RETURN OLD;
  END IF;

  FOR v_champ IN SELECT jsonb_object_keys(v_nouveau) LOOP
    CONTINUE WHEN v_champ IN ('created_at', 'updated_at');
    IF (v_ancien -> v_champ) IS DISTINCT FROM (v_nouveau -> v_champ) THEN
      INSERT INTO historique (entite, entite_id, operation, champ,
                              ancienne_valeur, nouvelle_valeur, auteur_id)
      VALUES (TG_TABLE_NAME, v_entite_id, 'MODIFICATION', v_champ,
              v_ancien ->> v_champ, v_nouveau ->> v_champ, v_auteur);
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_historique_projets
  AFTER INSERT OR UPDATE OR DELETE ON projets
  FOR EACH ROW EXECUTE FUNCTION fn_historiser();

CREATE TRIGGER trg_historique_projet_responsables
  AFTER INSERT OR UPDATE OR DELETE ON projet_responsables
  FOR EACH ROW EXECUTE FUNCTION fn_historiser();

CREATE TRIGGER trg_historique_jalons
  AFTER INSERT OR UPDATE OR DELETE ON jalons
  FOR EACH ROW EXECUTE FUNCTION fn_historiser();

CREATE TRIGGER trg_historique_risques
  AFTER INSERT OR UPDATE OR DELETE ON risques
  FOR EACH ROW EXECUTE FUNCTION fn_historiser();

CREATE TRIGGER trg_historique_blocages
  AFTER INSERT OR UPDATE OR DELETE ON blocages
  FOR EACH ROW EXECUTE FUNCTION fn_historiser();

CREATE TRIGGER trg_historique_actions
  AFTER INSERT OR UPDATE OR DELETE ON actions
  FOR EACH ROW EXECUTE FUNCTION fn_historiser();


-- -----------------------------------------------------------------------------
-- 4. Clôture d'une réunion : snapshot de tous les projets
--
--    Appelée par l'API quand l'animateur clique sur « Clôturer la réunion ».
--    Tout se fait dans une seule transaction : soit la réunion est clôturée
--    avec ses snapshots, soit rien ne change.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION cloturer_reunion(p_reunion_id uuid) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_statut statut_reunion;
  v_nb     integer;
BEGIN
  SELECT statut INTO v_statut FROM reunions WHERE id = p_reunion_id FOR UPDATE;

  IF v_statut IS NULL THEN
    RAISE EXCEPTION 'Réunion % introuvable', p_reunion_id;
  ELSIF v_statut = 'CLOTUREE' THEN
    RAISE EXCEPTION 'La réunion % est déjà clôturée', p_reunion_id;
  ELSIF v_statut = 'ANNULEE' THEN
    RAISE EXCEPTION 'La réunion % est annulée', p_reunion_id;
  END IF;

  INSERT INTO snapshots_projet (
    id, reunion_id, projet_id, statut, meteo, priorite, avancement,
    date_debut, date_fin_prevue, budget_consomme, fait_marquant,
    responsable_principal, nb_risques_ouverts, nb_blocages_ouverts, captured_at
  )
  SELECT
    gen_random_uuid(), p_reunion_id, p.id, p.statut, p.meteo, p.priorite, p.avancement,
    p.date_debut, p.date_fin_prevue, p.budget_consomme, p.fait_marquant,
    (SELECT u.prenom || ' ' || u.nom
       FROM projet_responsables pr
       JOIN utilisateurs u ON u.id = pr.utilisateur_id
      WHERE pr.projet_id = p.id AND pr.principal),
    (SELECT count(*) FROM risques r WHERE r.projet_id = p.id AND r.statut = 'OUVERT'),
    (SELECT count(*) FROM blocage_projets bp
       JOIN blocages b ON b.id = bp.blocage_id
      WHERE bp.projet_id = p.id AND b.statut = 'OUVERT'),
    now()
  FROM projets p;

  GET DIAGNOSTICS v_nb = ROW_COUNT;

  UPDATE reunions
     SET statut = 'CLOTUREE', cloturee_at = now(), updated_at = now()
   WHERE id = p_reunion_id;

  RETURN v_nb;
END;
$$;


-- -----------------------------------------------------------------------------
-- 5. Vue delta : état actuel de chaque projet comparé à la dernière réunion
--    clôturée. C'est cette vue qui alimente l'écran de réunion.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_delta_projets AS
WITH derniere_reunion AS (
  SELECT id, date
    FROM reunions
   WHERE statut = 'CLOTUREE'
   ORDER BY date DESC
   LIMIT 1
)
SELECT
  p.id                                   AS projet_id,
  p.code,
  p.nom,
  dr.id                                  AS reunion_reference_id,
  (s.id IS NULL)                         AS nouveau,
  s.statut                               AS statut_avant,
  p.statut                               AS statut_apres,
  s.meteo                                AS meteo_avant,
  p.meteo                                AS meteo_apres,
  s.avancement                           AS avancement_avant,
  p.avancement                           AS avancement_apres,
  p.avancement - s.avancement            AS ecart_avancement,
  s.date_fin_prevue                      AS fin_prevue_avant,
  p.date_fin_prevue                      AS fin_prevue_apres,
  p.date_fin_prevue - s.date_fin_prevue  AS glissement_jours,
  (   s.id IS NULL
   OR s.statut          IS DISTINCT FROM p.statut
   OR s.meteo           IS DISTINCT FROM p.meteo
   OR s.avancement      IS DISTINCT FROM p.avancement
   OR s.date_fin_prevue IS DISTINCT FROM p.date_fin_prevue
  )                                      AS a_change,
  (s.avancement IS NOT NULL AND p.avancement < s.avancement) AS recul_avancement
FROM projets p
LEFT JOIN derniere_reunion dr ON true
LEFT JOIN snapshots_projet s
       ON s.projet_id = p.id
      AND s.reunion_id = dr.id;


-- -----------------------------------------------------------------------------
-- 6. Codes projet (P001, P002…) attribués sans doublon, même en concurrence
--    Utilisation : SELECT prochain_code_projet();
--    Après un import, recaler la séquence : SELECT recaler_code_projet();
-- -----------------------------------------------------------------------------

CREATE SEQUENCE seq_code_projet START 1;

CREATE OR REPLACE FUNCTION prochain_code_projet() RETURNS text
LANGUAGE sql AS $$
  SELECT 'P' || lpad(nextval('seq_code_projet')::text, 3, '0');
$$;

CREATE OR REPLACE FUNCTION recaler_code_projet() RETURNS bigint
LANGUAGE sql AS $$
  SELECT setval('seq_code_projet',
                GREATEST(1, COALESCE(MAX(substring(code FROM '^P(\d+)$')::bigint), 0)),
                COALESCE(MAX(substring(code FROM '^P(\d+)$')::bigint), 0) > 0)
    FROM projets;
$$;


-- -----------------------------------------------------------------------------
-- 7. Paramètres par défaut (modifiables par le coordinateur)
-- -----------------------------------------------------------------------------

INSERT INTO parametres (cle, valeur, description, updated_at) VALUES
  ('RAPPEL_JOURS_AVANT_REUNION', '2',  'Nombre de jours avant la réunion pour le rappel de mise à jour', now()),
  ('SEUIL_STAGNATION_REUNIONS',  '2',  'Alerte si l''avancement est inchangé depuis ce nombre de réunions', now()),
  ('SEUIL_BLOCAGE_FIN_POURCENT', '90', 'Seuil d''avancement à partir duquel on surveille le blocage en fin de projet', now()),
  ('SEUIL_BLOCAGE_FIN_JOURS',    '30', 'Alerte si le projet reste au-dessus du seuil sans être terminé pendant ce nombre de jours', now()),
  ('RELANCE_ACTION_JOURS_AVANT', '1',  'Nombre de jours avant l''échéance pour le rappel d''action', now())
ON CONFLICT (cle) DO NOTHING;
