import {
  type AlerteResume,
  type FiltresAlertes,
  LIBELLES_TYPE_ALERTE,
  TYPES_ALERTE,
  type TypeAlerte,
} from '@pilot-dpi/contrats';
import { CircleCheck, Clock } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Champ } from '../../../components/Champ.tsx';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { PictoMeteo, PlaqueCode } from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { formaterDate, formaterRelatif } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { useAlertes, useIgnorerAlerte } from '../api.ts';
import { BadgeNiveau } from '../composants/NiveauAlerte.tsx';

type Vue = 'actives' | 'critiques' | 'ignorees' | 'resolues';

const FILTRES_VUE: Record<Vue, Pick<FiltresAlertes, 'statut' | 'niveau'>> = {
  actives: { statut: 'ACTIVE' },
  critiques: { statut: 'ACTIVE', niveau: 'CRITIQUE' },
  ignorees: { statut: 'IGNOREE' },
  resolues: { statut: 'RESOLUE' },
};

/**
 * Alertes (F8) : ce que la tâche horaire a détecté, le plus grave d'abord. Une alerte se
 * résout d'elle-même quand sa cause disparaît ; le coordinateur peut l'ignorer avec un motif.
 */
export default function Alertes() {
  const [params, setParams] = useSearchParams();
  const vue = (params.get('vue') as Vue | null) ?? 'actives';
  const type = (params.get('type') as TypeAlerte | null) ?? undefined;
  const projet = params.get('projet') ?? undefined;
  const liste = useAlertes({ ...FILTRES_VUE[vue], type, projet });
  const peutIgnorer = usePeut('ignorerAlertes');
  const [aIgnorer, setAIgnorer] = useState<AlerteResume | null>(null);
  const compteurs = liste.data?.compteurs;

  const modifier = (changements: Record<string, string | undefined>) => {
    const suivants = new URLSearchParams(params);
    for (const [cle, valeur] of Object.entries(changements)) {
      if (valeur) suivants.set(cle, valeur);
      else suivants.delete(cle);
    }
    setParams(suivants, { replace: true });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl">Alertes</h1>
        <p className="text-s text-texte-doux">
          Recalculées toutes les heures. Une alerte disparaît d’elle-même quand sa cause est réglée.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer">
          {(
            [
              ['actives', 'Actives', compteurs?.actives],
              ['critiques', 'Critiques', compteurs?.critiques],
              ['ignorees', 'Ignorées', compteurs?.ignorees],
              ['resolues', 'Résolues', undefined],
            ] as const
          ).map(([cle, libelle, nombre]) => (
            <Filtre
              key={cle}
              actif={vue === cle}
              onClick={() => modifier({ vue: cle === 'actives' ? undefined : cle })}
            >
              {libelle}
              {nombre !== undefined && <span className="chiffres">{nombre}</span>}
            </Filtre>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {projet && (
            <Button
              variante="fantome"
              taille="petite"
              onClick={() => modifier({ projet: undefined })}
            >
              Projet {projet} · tout afficher
            </Button>
          )}
          <Select
            aria-label="Type d’alerte"
            value={type ?? ''}
            onChange={(e) => modifier({ type: e.target.value || undefined })}
            className="w-auto"
          >
            <option value="">Tous les types</option>
            {TYPES_ALERTE.map((t) => (
              <option key={t} value={t}>
                {LIBELLES_TYPE_ALERTE[t]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {liste.isPending && <SqueletteListe lignes={6} />}
      {liste.isError && <EtatErreur erreur={liste.error} reessayer={() => void liste.refetch()} />}
      {liste.data && liste.data.alertes.length === 0 && (
        <EtatVide titre={vue === 'resolues' ? 'Aucune alerte résolue' : 'Rien à signaler'}>
          {vue === 'ignorees'
            ? 'Aucune alerte ignorée en cours.'
            : vue === 'resolues'
              ? 'Les alertes réglées apparaîtront ici.'
              : 'Aucun projet ni aucune action ne demande d’attention particulière.'}
        </EtatVide>
      )}
      {liste.data && liste.data.alertes.length > 0 && (
        <Card className="p-2">
          <ul className="flex flex-col divide-y divide-bordure">
            {liste.data.alertes.map((a) => (
              <LigneAlerte
                key={a.id}
                alerte={a}
                action={
                  peutIgnorer && a.statut === 'ACTIVE' ? (
                    <Button variante="fantome" taille="petite" onClick={() => setAIgnorer(a)}>
                      Ignorer
                    </Button>
                  ) : null
                }
              />
            ))}
          </ul>
        </Card>
      )}

      <PanneauIgnorer alerte={aIgnorer} onFermer={() => setAIgnorer(null)} />
    </div>
  );
}

function LigneAlerte({ alerte: a, action }: { alerte: AlerteResume; action: ReactNode }) {
  const titre = a.action?.libelle ?? (a.projet ? a.projet.nom : LIBELLES_TYPE_ALERTE[a.type]);
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 px-3 py-3.5 sm:flex-nowrap">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="mt-1">
          {a.action ? (
            <Clock
              className={cn(
                'size-3.5',
                a.niveau === 'CRITIQUE' ? 'text-meteo-rouge' : 'text-meteo-orange',
              )}
              aria-hidden
            />
          ) : (
            <PictoMeteo meteo={a.projet?.meteo ?? null} />
          )}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {a.projet && (
              <Link to={`/projets/${a.projet.code}`} className="shrink-0">
                <PlaqueCode code={a.projet.code} />
              </Link>
            )}
            <span className="font-semibold">{titre}</span>
          </div>
          <p className="text-s text-texte-doux">
            <span className="text-texte">{LIBELLES_TYPE_ALERTE[a.type]}</span> · {a.message}
            {a.action && ` · ${a.action.responsable}`}
          </p>
          <p className="text-xs text-texte-faible">
            {a.statut === 'RESOLUE' && a.resolueAt
              ? `Résolue ${formaterRelatif(a.resolueAt)}, détectée le ${formaterDate(a.detecteeAt)}`
              : `Détectée ${formaterRelatif(a.detecteeAt)}`}
          </p>
          {a.statut === 'IGNOREE' && a.motif && (
            <p className="mt-1 text-s">
              Ignorée par {a.ignoreePar ?? 'un coordinateur'}
              {a.ignoreeAt && ` ${formaterRelatif(a.ignoreeAt)}`} : « {a.motif} »
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
        {a.statut === 'RESOLUE' ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-meteo-vert-texte">
            <CircleCheck className="size-3.5 text-meteo-vert" aria-hidden /> Résolue
          </span>
        ) : (
          <BadgeNiveau niveau={a.niveau} />
        )}
        {action}
      </div>
    </li>
  );
}

function PanneauIgnorer({
  alerte,
  onFermer,
}: {
  alerte: AlerteResume | null;
  onFermer: () => void;
}) {
  const ignorer = useIgnorerAlerte();
  const [motif, setMotif] = useState('');
  const erreurs = erreursParChamp(ignorer.error);

  function fermer() {
    ignorer.reset();
    setMotif('');
    onFermer();
  }

  function soumettre(e: FormEvent) {
    e.preventDefault();
    if (alerte) ignorer.mutate({ id: alerte.id, motif }, { onSuccess: fermer });
  }

  return (
    <Panneau
      ouvert={alerte !== null}
      onFermer={fermer}
      titre="Ignorer l’alerte"
      description={
        alerte &&
        `${alerte.projet ? `${alerte.projet.code} · ` : ''}${LIBELLES_TYPE_ALERTE[alerte.type]} : ${alerte.message}`
      }
      pied={
        <>
          <Button variante="secondaire" onClick={fermer}>
            Annuler
          </Button>
          <Button type="submit" form="form-ignorer" disabled={ignorer.isPending}>
            Ignorer
          </Button>
        </>
      }
    >
      <form id="form-ignorer" onSubmit={soumettre} className="flex flex-col gap-4">
        <p className="text-s text-texte-doux">
          L’alerte quitte les listes tant que sa cause dure. Si la cause disparaît puis revient, une
          nouvelle alerte apparaîtra.
        </p>
        <Champ
          id="alerte-motif"
          libelle="Motif"
          erreur={erreurs.motif}
          aide="Visible par tous, avec votre nom."
        >
          <Textarea
            id="alerte-motif"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            placeholder="Par exemple : report de la date validé par le client le 12 déc."
            required
          />
        </Champ>
        {ignorer.isError && !erreurs.motif && (
          <Alert variante="erreur">{messageErreur(ignorer.error)}</Alert>
        )}
      </form>
    </Panneau>
  );
}

function Filtre({
  actif,
  onClick,
  children,
}: {
  actif: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
        actif ? 'bg-texte text-surface' : 'bg-surface-2 text-texte hover:bg-bordure',
      )}
    >
      {children}
    </button>
  );
}
