-- CreateEnum
CREATE TYPE "role" AS ENUM ('COORDINATEUR', 'RESPONSABLE', 'MEMBRE');

-- CreateEnum
CREATE TYPE "statut_projet" AS ENUM ('NON_DEMARRE', 'EN_COURS', 'EN_MAINTENANCE', 'SUSPENDU', 'TERMINE');

-- CreateEnum
CREATE TYPE "meteo" AS ENUM ('VERT', 'ORANGE', 'ROUGE');

-- CreateEnum
CREATE TYPE "priorite" AS ENUM ('HAUTE', 'MOYENNE', 'BASSE');

-- CreateEnum
CREATE TYPE "statut_jalon" AS ENUM ('A_VENIR', 'EN_COURS', 'ATTEINT', 'ANNULE');

-- CreateEnum
CREATE TYPE "niveau_risque" AS ENUM ('FAIBLE', 'MOYEN', 'ELEVE');

-- CreateEnum
CREATE TYPE "statut_risque" AS ENUM ('OUVERT', 'CLOS');

-- CreateEnum
CREATE TYPE "categorie_blocage" AS ENUM ('INFRASTRUCTURE', 'CLIENT', 'RESSOURCE', 'TECHNIQUE', 'FOURNISSEUR', 'AUTRE');

-- CreateEnum
CREATE TYPE "statut_blocage" AS ENUM ('OUVERT', 'RESOLU');

-- CreateEnum
CREATE TYPE "statut_reunion" AS ENUM ('PLANIFIEE', 'EN_COURS', 'CLOTUREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "presence" AS ENUM ('PRESENT', 'ABSENT', 'EXCUSE');

-- CreateEnum
CREATE TYPE "statut_action" AS ENUM ('A_FAIRE', 'EN_COURS', 'FAITE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "statut_compte_rendu" AS ENUM ('BROUILLON', 'DIFFUSE', 'VALIDE');

-- CreateEnum
CREATE TYPE "type_alerte" AS ENUM ('FICHE_NON_A_JOUR', 'PROJET_STAGNANT', 'BLOQUE_EN_FIN', 'DATE_DEPASSEE', 'JALON_EN_RETARD', 'METEO_SANS_ACTION', 'ACTION_EN_RETARD');

-- CreateEnum
CREATE TYPE "niveau_alerte" AS ENUM ('ATTENTION', 'CRITIQUE');

-- CreateEnum
CREATE TYPE "statut_alerte" AS ENUM ('ACTIVE', 'RESOLUE', 'IGNOREE');

-- CreateEnum
CREATE TYPE "canal_notification" AS ENUM ('EMAIL', 'WHATSAPP', 'SMS');

-- CreateEnum
CREATE TYPE "type_notification" AS ENUM ('INVITATION_REUNION', 'RAPPEL_MISE_A_JOUR', 'RELANCE_ACTION', 'ALERTE', 'COMPTE_RENDU');

-- CreateEnum
CREATE TYPE "statut_notification" AS ENUM ('EN_ATTENTE', 'ENVOYEE', 'ECHEC');

-- CreateEnum
CREATE TYPE "operation_historique" AS ENUM ('CREATION', 'MODIFICATION', 'SUPPRESSION');

-- CreateTable
CREATE TABLE "utilisateurs" (
    "id" UUID NOT NULL,
    "prenom" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mot_de_passe_hash" TEXT NOT NULL,
    "doit_changer_mot_de_passe" BOOLEAN NOT NULL DEFAULT true,
    "role" "role" NOT NULL DEFAULT 'MEMBRE',
    "telephone" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "derniere_connexion" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "utilisateurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "sigle" TEXT,
    "secteur" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametres" (
    "cle" TEXT NOT NULL,
    "valeur" TEXT NOT NULL,
    "description" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parametres_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "projets" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "client_id" UUID,
    "statut" "statut_projet" NOT NULL DEFAULT 'NON_DEMARRE',
    "meteo" "meteo",
    "priorite" "priorite" NOT NULL DEFAULT 'MOYENNE',
    "avancement" INTEGER NOT NULL DEFAULT 0,
    "date_debut" DATE,
    "date_fin_prevue" DATE,
    "date_fin_reelle" DATE,
    "charge_estimee_jh" DECIMAL(8,1),
    "budget_prevu" DECIMAL(14,0),
    "budget_consomme" DECIMAL(14,0),
    "fait_marquant" TEXT,
    "derniere_mise_a_jour" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projet_responsables" (
    "projet_id" UUID NOT NULL,
    "utilisateur_id" UUID NOT NULL,
    "principal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "projet_responsables_pkey" PRIMARY KEY ("projet_id","utilisateur_id")
);

-- CreateTable
CREATE TABLE "jalons" (
    "id" UUID NOT NULL,
    "projet_id" UUID NOT NULL,
    "libelle" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "date_debut" DATE,
    "date_fin_prevue" DATE NOT NULL,
    "date_fin_reelle" DATE,
    "statut" "statut_jalon" NOT NULL DEFAULT 'A_VENIR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jalons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risques" (
    "id" UUID NOT NULL,
    "projet_id" UUID NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "niveau" "niveau_risque" NOT NULL DEFAULT 'MOYEN',
    "statut" "statut_risque" NOT NULL DEFAULT 'OUVERT',
    "plan_traitement" TEXT,
    "date_identification" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "date_cloture" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "risques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocages" (
    "id" UUID NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "categorie" "categorie_blocage" NOT NULL DEFAULT 'AUTRE',
    "transverse" BOOLEAN NOT NULL DEFAULT false,
    "statut" "statut_blocage" NOT NULL DEFAULT 'OUVERT',
    "date_ouverture" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "date_resolution" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blocages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocage_projets" (
    "blocage_id" UUID NOT NULL,
    "projet_id" UUID NOT NULL,

    CONSTRAINT "blocage_projets_pkey" PRIMARY KEY ("blocage_id","projet_id")
);

-- CreateTable
CREATE TABLE "reunions" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "titre" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "lieu" TEXT,
    "statut" "statut_reunion" NOT NULL DEFAULT 'PLANIFIEE',
    "ordre_du_jour" TEXT,
    "animateur_id" UUID NOT NULL,
    "secretaire_id" UUID,
    "reunion_precedente_id" UUID,
    "ouverte_at" TIMESTAMP(3),
    "cloturee_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reunions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participations_reunion" (
    "reunion_id" UUID NOT NULL,
    "utilisateur_id" UUID NOT NULL,
    "presence" "presence" NOT NULL DEFAULT 'PRESENT',

    CONSTRAINT "participations_reunion_pkey" PRIMARY KEY ("reunion_id","utilisateur_id")
);

-- CreateTable
CREATE TABLE "points_projet_reunion" (
    "id" UUID NOT NULL,
    "reunion_id" UUID NOT NULL,
    "projet_id" UUID NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "points_abordes" TEXT,
    "blocages_evoques" TEXT,
    "traite" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "points_projet_reunion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "points_divers" (
    "id" UUID NOT NULL,
    "reunion_id" UUID NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "sujet" TEXT NOT NULL,
    "contenu" TEXT,

    CONSTRAINT "points_divers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "snapshots_projet" (
    "id" UUID NOT NULL,
    "reunion_id" UUID NOT NULL,
    "projet_id" UUID NOT NULL,
    "statut" "statut_projet" NOT NULL,
    "meteo" "meteo",
    "priorite" "priorite" NOT NULL,
    "avancement" INTEGER NOT NULL,
    "date_debut" DATE,
    "date_fin_prevue" DATE,
    "budget_consomme" DECIMAL(14,0),
    "fait_marquant" TEXT,
    "responsable_principal" TEXT,
    "nb_risques_ouverts" INTEGER NOT NULL DEFAULT 0,
    "nb_blocages_ouverts" INTEGER NOT NULL DEFAULT 0,
    "captured_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "snapshots_projet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decisions" (
    "id" UUID NOT NULL,
    "reunion_id" UUID NOT NULL,
    "projet_id" UUID,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "actions" (
    "id" UUID NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "responsable_id" UUID NOT NULL,
    "echeance" DATE NOT NULL,
    "statut" "statut_action" NOT NULL DEFAULT 'A_FAIRE',
    "date_realisation" TIMESTAMP(3),
    "commentaire" TEXT,
    "reunion_origine_id" UUID,
    "projet_id" UUID,
    "blocage_id" UUID,
    "decision_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comptes_rendus" (
    "id" UUID NOT NULL,
    "reunion_id" UUID NOT NULL,
    "statut" "statut_compte_rendu" NOT NULL DEFAULT 'BROUILLON',
    "version" INTEGER NOT NULL DEFAULT 1,
    "contenu" JSONB NOT NULL,
    "fichier_pdf" TEXT,
    "genere_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diffuse_at" TIMESTAMP(3),
    "diffuse_par_id" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comptes_rendus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alertes" (
    "id" UUID NOT NULL,
    "type" "type_alerte" NOT NULL,
    "niveau" "niveau_alerte" NOT NULL DEFAULT 'ATTENTION',
    "cle" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "projet_id" UUID,
    "action_id" UUID,
    "statut" "statut_alerte" NOT NULL DEFAULT 'ACTIVE',
    "detectee_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolue_at" TIMESTAMP(3),

    CONSTRAINT "alertes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "destinataire_id" UUID NOT NULL,
    "canal" "canal_notification" NOT NULL DEFAULT 'EMAIL',
    "type" "type_notification" NOT NULL,
    "sujet" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "statut" "statut_notification" NOT NULL DEFAULT 'EN_ATTENTE',
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,
    "entite_type" TEXT,
    "entite_id" TEXT,
    "planifiee_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "envoyee_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historique" (
    "id" BIGSERIAL NOT NULL,
    "entite" TEXT NOT NULL,
    "entite_id" TEXT NOT NULL,
    "operation" "operation_historique" NOT NULL,
    "champ" TEXT,
    "ancienne_valeur" TEXT,
    "nouvelle_valeur" TEXT,
    "auteur_id" UUID,
    "date_modification" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historique_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_email_key" ON "utilisateurs"("email");

-- CreateIndex
CREATE UNIQUE INDEX "clients_nom_key" ON "clients"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "projets_code_key" ON "projets"("code");

-- CreateIndex
CREATE INDEX "projets_statut_idx" ON "projets"("statut");

-- CreateIndex
CREATE INDEX "projets_client_id_idx" ON "projets"("client_id");

-- CreateIndex
CREATE INDEX "projet_responsables_utilisateur_id_idx" ON "projet_responsables"("utilisateur_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_projet_responsables_un_principal" ON "projet_responsables"("projet_id") WHERE ("principal" = true);

-- CreateIndex
CREATE INDEX "jalons_projet_id_idx" ON "jalons"("projet_id");

-- CreateIndex
CREATE INDEX "risques_projet_id_statut_idx" ON "risques"("projet_id", "statut");

-- CreateIndex
CREATE INDEX "blocages_statut_categorie_idx" ON "blocages"("statut", "categorie");

-- CreateIndex
CREATE INDEX "blocage_projets_projet_id_idx" ON "blocage_projets"("projet_id");

-- CreateIndex
CREATE UNIQUE INDEX "reunions_numero_key" ON "reunions"("numero");

-- CreateIndex
CREATE INDEX "reunions_date_idx" ON "reunions"("date");

-- CreateIndex
CREATE INDEX "reunions_statut_idx" ON "reunions"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "points_projet_reunion_reunion_id_projet_id_key" ON "points_projet_reunion"("reunion_id", "projet_id");

-- CreateIndex
CREATE INDEX "points_divers_reunion_id_idx" ON "points_divers"("reunion_id");

-- CreateIndex
CREATE INDEX "snapshots_projet_projet_id_idx" ON "snapshots_projet"("projet_id");

-- CreateIndex
CREATE UNIQUE INDEX "snapshots_projet_reunion_id_projet_id_key" ON "snapshots_projet"("reunion_id", "projet_id");

-- CreateIndex
CREATE INDEX "decisions_reunion_id_idx" ON "decisions"("reunion_id");

-- CreateIndex
CREATE INDEX "decisions_projet_id_idx" ON "decisions"("projet_id");

-- CreateIndex
CREATE INDEX "actions_responsable_id_statut_idx" ON "actions"("responsable_id", "statut");

-- CreateIndex
CREATE INDEX "actions_statut_echeance_idx" ON "actions"("statut", "echeance");

-- CreateIndex
CREATE INDEX "actions_projet_id_idx" ON "actions"("projet_id");

-- CreateIndex
CREATE UNIQUE INDEX "comptes_rendus_reunion_id_key" ON "comptes_rendus"("reunion_id");

-- CreateIndex
CREATE INDEX "alertes_statut_type_idx" ON "alertes"("statut", "type");

-- CreateIndex
CREATE INDEX "alertes_projet_id_idx" ON "alertes"("projet_id");

-- CreateIndex
CREATE UNIQUE INDEX "ux_alertes_cle_active" ON "alertes"("cle") WHERE ("statut" = 'ACTIVE');

-- CreateIndex
CREATE INDEX "notifications_statut_planifiee_at_idx" ON "notifications"("statut", "planifiee_at");

-- CreateIndex
CREATE INDEX "notifications_destinataire_id_idx" ON "notifications"("destinataire_id");

-- CreateIndex
CREATE INDEX "historique_entite_entite_id_date_modification_idx" ON "historique"("entite", "entite_id", "date_modification");

-- CreateIndex
CREATE INDEX "historique_auteur_id_idx" ON "historique"("auteur_id");

-- AddForeignKey
ALTER TABLE "projets" ADD CONSTRAINT "projets_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projet_responsables" ADD CONSTRAINT "projet_responsables_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projet_responsables" ADD CONSTRAINT "projet_responsables_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jalons" ADD CONSTRAINT "jalons_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risques" ADD CONSTRAINT "risques_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocage_projets" ADD CONSTRAINT "blocage_projets_blocage_id_fkey" FOREIGN KEY ("blocage_id") REFERENCES "blocages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocage_projets" ADD CONSTRAINT "blocage_projets_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunions" ADD CONSTRAINT "reunions_animateur_id_fkey" FOREIGN KEY ("animateur_id") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunions" ADD CONSTRAINT "reunions_secretaire_id_fkey" FOREIGN KEY ("secretaire_id") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunions" ADD CONSTRAINT "reunions_reunion_precedente_id_fkey" FOREIGN KEY ("reunion_precedente_id") REFERENCES "reunions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participations_reunion" ADD CONSTRAINT "participations_reunion_reunion_id_fkey" FOREIGN KEY ("reunion_id") REFERENCES "reunions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participations_reunion" ADD CONSTRAINT "participations_reunion_utilisateur_id_fkey" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "points_projet_reunion" ADD CONSTRAINT "points_projet_reunion_reunion_id_fkey" FOREIGN KEY ("reunion_id") REFERENCES "reunions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "points_projet_reunion" ADD CONSTRAINT "points_projet_reunion_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "points_divers" ADD CONSTRAINT "points_divers_reunion_id_fkey" FOREIGN KEY ("reunion_id") REFERENCES "reunions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "snapshots_projet" ADD CONSTRAINT "snapshots_projet_reunion_id_fkey" FOREIGN KEY ("reunion_id") REFERENCES "reunions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "snapshots_projet" ADD CONSTRAINT "snapshots_projet_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_reunion_id_fkey" FOREIGN KEY ("reunion_id") REFERENCES "reunions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actions" ADD CONSTRAINT "actions_responsable_id_fkey" FOREIGN KEY ("responsable_id") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actions" ADD CONSTRAINT "actions_reunion_origine_id_fkey" FOREIGN KEY ("reunion_origine_id") REFERENCES "reunions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actions" ADD CONSTRAINT "actions_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actions" ADD CONSTRAINT "actions_blocage_id_fkey" FOREIGN KEY ("blocage_id") REFERENCES "blocages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actions" ADD CONSTRAINT "actions_decision_id_fkey" FOREIGN KEY ("decision_id") REFERENCES "decisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comptes_rendus" ADD CONSTRAINT "comptes_rendus_reunion_id_fkey" FOREIGN KEY ("reunion_id") REFERENCES "reunions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comptes_rendus" ADD CONSTRAINT "comptes_rendus_diffuse_par_id_fkey" FOREIGN KEY ("diffuse_par_id") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertes" ADD CONSTRAINT "alertes_projet_id_fkey" FOREIGN KEY ("projet_id") REFERENCES "projets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alertes" ADD CONSTRAINT "alertes_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "actions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_destinataire_id_fkey" FOREIGN KEY ("destinataire_id") REFERENCES "utilisateurs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historique" ADD CONSTRAINT "historique_auteur_id_fkey" FOREIGN KEY ("auteur_id") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
