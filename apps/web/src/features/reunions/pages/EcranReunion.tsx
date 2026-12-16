import type { ProjetEnSeance, SeanceReunion } from '@pilot-dpi/contrats';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Maximize, Minimize, Users } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EtatErreur, SqueletteListe } from '../../../components/Etats.tsx';
import { ModeProjection } from '../../../components/ModeProjection.tsx';
import { Button } from '../../../components/ui/button.tsx';
import {
  formaterDate,
  formaterDateHeure,
  formaterDuree,
  formaterRelatif,
} from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useMoi } from '../../auth/api.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { cleSeance, useReunions, useSaisieSeance, useSeance } from '../api.ts';
import { cheminNotes, ContexteFile } from '../contexte.ts';
import type { EtatFile, FileEnregistrement } from '../fileEnregistrement.ts';
import { useFileEnregistrement } from '../useFileEnregistrement.ts';
import { OrdrePassage } from '../composants/OrdrePassage.tsx';
import { PanneauCloture, PanneauPresences } from '../composants/Panneaux.tsx';
import { type Saisie, VueProjet } from '../composants/VueProjet.tsx';
import {
  BilanActions,
  VueActionsPrecedentes,
  VueDivers,
  VueTransverses,
} from '../composants/VuesAnnexes.tsx';

type Vue = { type: 'projet'; code: string } | { type: 'actions' | 'transverses' | 'divers' };

/**
 * Écran de réunion (F3) : toujours sombre (ModeProjection), lisible projeté à trois
 * mètres. Raccourcis : → suivant · ← précédent · D décision · A action · T traité · F plein écran.
 */
export default function EcranReunion() {
  const numero = Number(useParams().numero);
  const { data: moi } = useMoi();
  // La file des notes est propre au compte : on attend de savoir qui est connecté
  return moi ? <EcranSeance key={moi.id} numero={numero} utilisateurId={moi.id} /> : null;
}

function EcranSeance({ numero, utilisateurId }: { numero: number; utilisateurId: string }) {
  const requete = useSeance(numero);
  const { file, etat } = useFileEnregistrement(numero, utilisateurId);

  return (
    <ModeProjection className="flex flex-col">
      <ContexteFile.Provider value={file}>
        {requete.isPending ? (
          <div className="p-10">
            <SqueletteListe />
          </div>
        ) : requete.isError ? (
          <div className="flex flex-col gap-4 p-10">
            <EtatErreur erreur={requete.error} reessayer={() => void requete.refetch()} />
            <Link to="/reunions" className="text-accent underline">
              Retour aux réunions
            </Link>
          </div>
        ) : (
          <Seance seance={requete.data} file={file} etat={etat} />
        )}
      </ContexteFile.Provider>
    </ModeProjection>
  );
}

function Seance({
  seance,
  file,
  etat,
}: {
  seance: SeanceReunion;
  file: FileEnregistrement;
  etat: EtatFile;
}) {
  const { reunion, projets } = seance;
  const numero = reunion.numero;
  const peutAnimer = usePeut('animerReunion');
  const modifiable = peutAnimer && reunion.statut === 'EN_COURS';
  const client = useQueryClient();
  const saisieSeance = useSaisieSeance(numero);
  const { data: reunions } = useReunions();
  const [parametres, setParametres] = useSearchParams();
  const [saisie, setSaisie] = useState<Saisie>(null);
  const [cloture, setCloture] = useState(false);
  const [presences, setPresences] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);

  // « traité » : la valeur en attente d'envoi l'emporte sur celle du serveur
  const traites = useCallback(
    (code: string) => {
      const enAttente = file.valeurEnAttente(cheminNotes(numero, code), 'traite');
      return typeof enAttente === 'boolean'
        ? enAttente
        : (projets.find((p) => p.code === code)?.traite ?? false);
    },
    // `etat` change à chaque envoi : la liste se met à jour
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [file, numero, projets, etat],
  );
  const nbTraites = projets.filter((p) => traites(p.code)).length;

  const vue: Vue = useMemo(() => {
    const code = parametres.get('projet');
    const type = parametres.get('vue');
    if (code && projets.some((p) => p.code === code)) return { type: 'projet', code };
    if (type === 'actions' || type === 'transverses' || type === 'divers') return { type };
    // Les actions précédentes en tête (RG-26), puis le premier projet non traité
    if (seance.actionsPrecedentes.ouvertes.length && reunion.statut === 'EN_COURS' && !nbTraites) {
      return { type: 'actions' };
    }
    const premier = projets.find((p) => !traites(p.code)) ?? projets[0];
    return premier ? { type: 'projet', code: premier.code } : { type: 'divers' };
  }, [
    parametres,
    projets,
    seance.actionsPrecedentes.ouvertes.length,
    reunion.statut,
    nbTraites,
    traites,
  ]);

  const aller = useCallback(
    (cible: Vue) => {
      setSaisie(null);
      setParametres(cible.type === 'projet' ? { projet: cible.code } : { vue: cible.type }, {
        replace: true,
      });
      window.scrollTo({ top: 0 });
    },
    [setParametres],
  );

  const indexCourant = vue.type === 'projet' ? projets.findIndex((p) => p.code === vue.code) : -1;
  const deplacer = useCallback(
    (sens: -1 | 1) => {
      if (vue.type === 'actions' && sens === 1 && projets[0])
        return aller({ type: 'projet', code: projets[0].code });
      const cible = projets[indexCourant + sens];
      if (cible) aller({ type: 'projet', code: cible.code });
      else if (sens === 1 && indexCourant === projets.length - 1) aller({ type: 'divers' });
    },
    [vue.type, projets, indexCourant, aller],
  );

  const marquerTraite = useCallback(
    (code: string, valeur: boolean) => {
      file.enregistrer(cheminNotes(numero, code), { traite: valeur }, 0);
      // Affichage immédiat : la liste et la progression n'attendent pas le serveur
      client.setQueryData<SeanceReunion>(cleSeance(numero), (s) =>
        s
          ? {
              ...s,
              projets: s.projets.map((p) => (p.code === code ? { ...p, traite: valeur } : p)),
            }
          : s,
      );
    },
    [file, numero, client],
  );

  const basculerPleinEcran = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }, []);
  useEffect(() => {
    const suivre = () => setPleinEcran(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', suivre);
    return () => document.removeEventListener('fullscreenchange', suivre);
  }, []);

  const projetCourant = vue.type === 'projet' ? projets[indexCourant] : undefined;

  const traiterEtSuivre = useCallback(() => {
    if (!projetCourant) return;
    if (modifiable) marquerTraite(projetCourant.code, true);
    deplacer(1);
  }, [projetCourant, modifiable, marquerTraite, deplacer]);

  // Raccourcis clavier, hors des champs de saisie
  useEffect(() => {
    function surTouche(e: KeyboardEvent) {
      const cible = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (cible?.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
      const touche = e.key.toLowerCase();
      if (touche === 'arrowright') deplacer(1);
      else if (touche === 'arrowleft') deplacer(-1);
      else if (touche === 'f') basculerPleinEcran();
      else if (!modifiable) return;
      else if (touche === 'd' && projetCourant) setSaisie('decision');
      else if (touche === 'a' && projetCourant) setSaisie('action');
      else if (touche === 't') traiterEtSuivre();
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [deplacer, basculerPleinEcran, modifiable, projetCourant, traiterEtSuivre]);

  function reordonner(code: string, sens: -1 | 1) {
    const codes = projets.map((p) => p.code);
    const i = codes.indexOf(code);
    const j = i + sens;
    if (j < 0 || j >= codes.length) return;
    [codes[i], codes[j]] = [codes[j]!, codes[i]!];
    // Affichage immédiat, puis enregistrement
    client.setQueryData<SeanceReunion>(cleSeance(numero), (s) =>
      s ? { ...s, projets: codes.map((c) => s.projets.find((p) => p.code === c)!) } : s,
    );
    saisieSeance.reordonner.mutate(codes);
  }

  async function cloturer() {
    if (!(await file.toutEnvoyer())) {
      throw new Error(
        'Des notes ne sont pas encore enregistrées (connexion perdue). Attendez le retour du réseau, puis clôturez.',
      );
    }
    return saisieSeance.cloturer.mutateAsync();
  }

  const prochaine =
    reunions?.planifiees.find((r) => r.numero !== numero)?.date.slice(0, 10) ?? null;

  const pied = (
    <PiedSeance
      modifiable={modifiable}
      etat={etat}
      projet={projetCourant}
      traite={projetCourant ? traites(projetCourant.code) : false}
      dernier={indexCourant === projets.length - 1}
      setSaisie={setSaisie}
      onTraiter={traiterEtSuivre}
      onDetraiter={() => projetCourant && marquerTraite(projetCourant.code, false)}
      onSuivant={() => deplacer(1)}
      vue={vue.type}
    />
  );

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4 border-b border-bordure px-6 py-4 lg:px-8">
        <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <Link
            to="/reunions"
            className="self-center rounded-m p-1 text-texte-doux hover:text-texte"
            aria-label="Retour aux réunions"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <span className="font-titre text-xl font-semibold">Réunion n° {numero}</span>
          <span className="text-s text-texte-doux">
            {[formaterDateHeure(reunion.date), reunion.lieu].filter(Boolean).join(' · ')}
          </span>
        </div>
        <div className="flex min-w-60 flex-[1_1_16rem] items-center gap-3.5">
          <div
            role="progressbar"
            aria-label="Projets traités"
            aria-valuemin={0}
            aria-valuemax={projets.length}
            aria-valuenow={nbTraites}
            className="h-2 flex-1 overflow-hidden rounded-full bg-bordure"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-(--duree-normale)"
              style={{ width: `${projets.length ? (nbTraites / projets.length) * 100 : 0}%` }}
            />
          </div>
          <span className="chiffres text-s whitespace-nowrap">
            <b>{nbTraites}</b> / {projets.length} traités
          </span>
        </div>
        <div className="flex gap-2.5">
          <Button
            variante="secondaire"
            taille="icone"
            className="size-11 border-bordure-forte bg-transparent"
            aria-label="Participants"
            onClick={() => setPresences(true)}
          >
            <Users aria-hidden />
          </Button>
          <Button
            variante="secondaire"
            taille="icone"
            className="size-11 border-bordure-forte bg-transparent"
            aria-label={pleinEcran ? 'Quitter le plein écran' : 'Plein écran'}
            aria-keyshortcuts="F"
            onClick={basculerPleinEcran}
          >
            {pleinEcran ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
          </Button>
          {modifiable && (
            <Button
              className="bg-texte text-fond hover:bg-texte-doux"
              onClick={() => setCloture(true)}
            >
              Clôturer la réunion
            </Button>
          )}
        </div>
      </header>

      {reunion.statut === 'CLOTUREE' && (
        <p
          role="status"
          className="border-b border-bordure bg-surface px-8 py-3 text-s text-texte-doux"
        >
          Réunion clôturée le {formaterDate(reunion.clotureeAt)} : lecture seule.{' '}
          <Link
            to={`/reunions/${numero}/compte-rendu`}
            className="font-medium text-accent hover:underline"
          >
            Voir le compte rendu
          </Link>
        </p>
      )}
      {etat.erreur && (
        <p role="alert" className="bg-meteo-rouge-fond px-8 py-3 text-s text-meteo-rouge-texte">
          {etat.erreur}
        </p>
      )}

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="flex flex-col gap-6 border-bordure px-5 py-6 lg:sticky lg:top-0 lg:max-h-dvh lg:w-80 lg:shrink-0 lg:self-start lg:overflow-y-auto xl:w-88">
          <button
            type="button"
            onClick={() => aller({ type: 'actions' })}
            aria-current={vue.type === 'actions' ? 'page' : undefined}
            className={cn(
              '-m-2 flex flex-col gap-2.5 rounded-m p-2 text-left hover:bg-surface',
              vue.type === 'actions' && 'trait-fort border-accent bg-accent-doux',
            )}
          >
            <span className="etiquette text-xs">
              {seance.actionsPrecedentes.reunion
                ? `Actions de la réunion n° ${seance.actionsPrecedentes.reunion.numero}`
                : 'Actions ouvertes'}
            </span>
            <BilanActions bilan={seance.actionsPrecedentes.bilan} />
            {seance.actionsPrecedentes.ouvertes.length > 0 && (
              <span className="text-xs text-texte-doux">
                {seance.actionsPrecedentes.ouvertes.length} non soldée
                {seance.actionsPrecedentes.ouvertes.length > 1 ? 's' : ''} à revoir
              </span>
            )}
          </button>

          <OrdrePassage
            projets={projets}
            traites={traites}
            courant={vue.type === 'projet' ? vue.code : null}
            modifiable={modifiable}
            onChoisir={(code) => aller({ type: 'projet', code })}
            onDeplacer={reordonner}
          />

          {seance.blocagesTransverses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => aller({ type: 'transverses' })}
              className="flex flex-col gap-2 rounded-l bg-surface p-3.5 text-left hover:bg-surface-2"
            >
              <span className="etiquette">Blocage transverse</span>
              <span className="text-s font-semibold">{b.libelle}</span>
              <span className="text-xs text-texte-doux">
                Bloque {b.projets.length} projets · ouvert depuis {formaterDuree(b.dateOuverture)}
              </span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => aller({ type: 'divers' })}
            aria-current={vue.type === 'divers' ? 'page' : undefined}
            className={cn(
              'self-start rounded-m px-1 py-1 text-s text-texte-doux hover:text-texte',
              vue.type === 'divers' && 'font-semibold text-texte',
            )}
          >
            Points divers · <span className="chiffres">{seance.pointsDivers.length}</span>
          </button>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col border-bordure px-6 pt-8 lg:border-l lg:min-h-[calc(100dvh-5rem)] lg:px-10">
          {vue.type === 'projet' && projetCourant ? (
            <VueProjet
              key={projetCourant.code}
              projet={projetCourant}
              numero={numero}
              modifiable={modifiable}
              traite={traites(projetCourant.code)}
              decisions={seance.decisions.filter((d) => d.projet?.code === projetCourant.code)}
              actions={seance.actions.filter((a) => a.projet?.code === projetCourant.code)}
              saisie={saisie}
              setSaisie={setSaisie}
              prochaineReunion={prochaine}
              onCreerDecision={(libelle) =>
                saisieSeance.creerDecision.mutateAsync({ libelle, projet: projetCourant.code })
              }
              onSupprimerDecision={(id) => saisieSeance.supprimerDecision.mutate(id)}
              onCreerAction={(action) =>
                saisieSeance.creerAction.mutateAsync({ ...action, projet: projetCourant.code })
              }
              onSupprimerAction={(id) => saisieSeance.supprimerAction.mutate(id)}
              pied={pied}
            />
          ) : vue.type === 'actions' ? (
            <VueActionsPrecedentes
              actions={seance.actionsPrecedentes}
              modifiable={modifiable}
              pied={pied}
            />
          ) : vue.type === 'transverses' ? (
            <VueTransverses
              blocages={seance.blocagesTransverses}
              allerAuProjet={(code) =>
                projets.some((p) => p.code === code) && aller({ type: 'projet', code })
              }
            />
          ) : (
            <VueDivers
              numero={numero}
              points={seance.pointsDivers}
              modifiable={modifiable}
              onCreer={(sujet) => saisieSeance.creerPointDivers.mutateAsync({ sujet })}
              onSupprimer={(id) => saisieSeance.supprimerPointDivers.mutate(id)}
            />
          )}
        </main>
      </div>

      {/* Reste monté après la clôture pour afficher le bilan */}
      {(modifiable || cloture) && (
        <PanneauCloture
          ouvert={cloture}
          onFermer={() => setCloture(false)}
          seance={seance}
          traites={traites}
          onCloturer={cloturer}
        />
      )}
      <PanneauPresences
        ouvert={presences}
        onFermer={() => setPresences(false)}
        reunion={reunion}
        modifiable={peutAnimer && reunion.statut !== 'CLOTUREE' && reunion.statut !== 'ANNULEE'}
      />
    </>
  );
}

function PiedSeance({
  modifiable,
  etat,
  projet,
  traite,
  dernier,
  setSaisie,
  onTraiter,
  onDetraiter,
  onSuivant,
  vue,
}: {
  modifiable: boolean;
  etat: EtatFile;
  projet: ProjetEnSeance | undefined;
  traite: boolean;
  dernier: boolean;
  setSaisie: (s: Saisie) => void;
  onTraiter: () => void;
  onDetraiter: () => void;
  onSuivant: () => void;
  vue: Vue['type'];
}) {
  if (vue === 'actions') {
    return (
      <div className="sticky bottom-0 mt-auto flex justify-end bg-fond py-4">
        <Button className="h-13 px-6 text-m" onClick={onSuivant}>
          Commencer la revue des projets <ArrowRight aria-hidden />
        </Button>
      </div>
    );
  }
  if (!projet) return null;
  return (
    <div className="sticky bottom-0 mt-auto flex flex-wrap items-center gap-3 border-t border-bordure bg-fond py-4">
      {modifiable && (
        <>
          <BoutonRaccourci touche="D" onClick={() => setSaisie('decision')}>
            + Décision
          </BoutonRaccourci>
          <BoutonRaccourci touche="A" onClick={() => setSaisie('action')}>
            + Action
          </BoutonRaccourci>
          <IndicateurEnregistrement etat={etat} />
        </>
      )}
      <div className="ml-auto flex items-center gap-3">
        {modifiable && traite && (
          <Button variante="fantome" onClick={onDetraiter}>
            Marquer non traité
          </Button>
        )}
        {modifiable && !traite ? (
          <Button className="h-13 px-6 text-m" aria-keyshortcuts="T" onClick={onTraiter}>
            Traité · {dernier ? 'Points divers' : 'Projet suivant'} <ArrowRight aria-hidden />
          </Button>
        ) : (
          <Button className="h-13 px-6 text-m" aria-keyshortcuts="ArrowRight" onClick={onSuivant}>
            {dernier ? 'Points divers' : 'Projet suivant'} <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}

function BoutonRaccourci({
  touche,
  onClick,
  children,
}: {
  touche: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variante="secondaire"
      className="h-12 bg-surface-2 font-medium"
      aria-keyshortcuts={touche}
      onClick={onClick}
    >
      {children}
      <kbd className="chiffres text-xs text-texte-doux">{touche}</kbd>
    </Button>
  );
}

/** « Enregistré il y a 2 s », « Enregistrement… », ou « Hors ligne · 2 en attente ». */
function IndicateurEnregistrement({ etat }: { etat: EtatFile }) {
  const [, rafraichir] = useState(0);
  useEffect(() => {
    const minuteur = setInterval(() => rafraichir((n) => n + 1), 5_000);
    return () => clearInterval(minuteur);
  }, []);
  const { texte, couleur } = etat.horsLigne
    ? {
        texte: `Hors ligne · ${etat.enAttente} en attente, rien n’est perdu`,
        couleur: 'bg-meteo-orange',
      }
    : etat.enAttente || etat.envoiEnCours
      ? { texte: 'Enregistrement…', couleur: 'bg-texte-faible' }
      : etat.derniereReussite
        ? {
            texte: `Enregistré ${formaterRelatif(new Date(etat.derniereReussite).toISOString())}`,
            couleur: 'bg-meteo-vert',
          }
        : { texte: 'Enregistrement automatique', couleur: 'bg-texte-faible' };
  return (
    <span role="status" className="ml-2 inline-flex items-center gap-1.5 text-xs text-texte-faible">
      <span aria-hidden className={cn('size-2.5 rounded-full', couleur)} />
      {texte}
    </span>
  );
}
