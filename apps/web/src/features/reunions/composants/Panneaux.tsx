import {
  type BilanCloture,
  LIBELLES_PRESENCE,
  nomComplet,
  PRESENCES,
  type ReunionDetail,
  type SeanceReunion,
} from '@pilot-dpi/contrats';
import { useState } from 'react';
import { Link } from 'react-router';
import { PlaqueCode } from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button, variantesBouton } from '../../../components/ui/button.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { cn } from '../../../lib/utils.ts';
import { useParticipants } from '../api.ts';

/**
 * Clôture (RG-23, RG-24) : récapitulatif avant de confirmer, avec la liste des projets
 * non traités. La saisie en attente part d'abord : rien ne doit se perdre.
 */
export function PanneauCloture({
  ouvert,
  onFermer,
  seance,
  traites,
  onCloturer,
}: {
  ouvert: boolean;
  onFermer: () => void;
  seance: SeanceReunion;
  traites: (code: string) => boolean;
  onCloturer: () => Promise<BilanCloture>;
}) {
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [bilan, setBilan] = useState<BilanCloture | null>(null);
  const nonTraites = seance.projets.filter((p) => !traites(p.code));
  const nb = seance.projets.length;

  async function confirmer() {
    setEnvoi(true);
    setErreur(null);
    try {
      setBilan(await onCloturer());
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setEnvoi(false);
    }
  }

  if (bilan) {
    return (
      <Panneau
        ouvert={ouvert}
        onFermer={onFermer}
        titre={`Réunion n° ${bilan.numero} clôturée`}
        pied={
          <>
            <Button variante="secondaire" onClick={onFermer}>
              Fermer
            </Button>
            <Link
              to={`/reunions/${bilan.numero}/compte-rendu`}
              className={variantesBouton({ variante: 'principal' })}
            >
              Relire le compte rendu
            </Link>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-m">
          <p>
            La photo des <b className="chiffres">{bilan.projetsPhotographies}</b> projets est prise
            : elle servira de référence à la prochaine réunion.
          </p>
          <p>
            <b className="chiffres">{bilan.traites}</b> projets traités ·{' '}
            <b className="chiffres">{bilan.decisions}</b> décisions ·{' '}
            <b className="chiffres">{bilan.actions}</b> actions.
          </p>
          <p className="text-texte-doux">
            La réunion n’est plus modifiable. Le brouillon du compte rendu est prêt : relisez-le,
            corrigez-le si besoin, puis envoyez-le aux participants.
          </p>
        </div>
      </Panneau>
    );
  }

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre={`Clôturer la réunion n° ${seance.reunion.numero}`}
      description="Une réunion clôturée n’est plus modifiable."
      pied={
        <>
          <Button variante="secondaire" onClick={onFermer}>
            Continuer la réunion
          </Button>
          <Button onClick={() => void confirmer()} disabled={envoi}>
            {envoi ? 'Clôture…' : 'Clôturer la réunion'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <dl className="grid grid-cols-3 gap-3">
          {(
            [
              ['Traités', `${nb - nonTraites.length} / ${nb}`],
              ['Décisions', seance.decisions.length],
              ['Actions', seance.actions.length],
            ] as const
          ).map(([titre, valeur]) => (
            <div key={titre} className="flex flex-col gap-1 rounded-m bg-surface-2 p-3">
              <dt className="etiquette">{titre}</dt>
              <dd className="chiffres text-l font-semibold">{valeur}</dd>
            </div>
          ))}
        </dl>
        {nonTraites.length > 0 && (
          <Alert variante="attention" className="flex-col">
            <p className="font-semibold">
              {nonTraites.length} projet{nonTraites.length > 1 ? 's' : ''} non traité
              {nonTraites.length > 1 ? 's' : ''}
            </p>
            <p>La clôture reste possible ; ils figureront comme non traités.</p>
            <ul className="flex flex-col gap-1.5">
              {nonTraites.map((p) => (
                <li key={p.code} className="flex items-center gap-2">
                  <PlaqueCode code={p.code} /> {p.nom}
                </li>
              ))}
            </ul>
          </Alert>
        )}
        {erreur && <Alert variante="erreur">{erreur}</Alert>}
      </div>
    </Panneau>
  );
}

/** Présents, absents, excusés. */
export function PanneauPresences({
  ouvert,
  onFermer,
  reunion,
  modifiable,
}: {
  ouvert: boolean;
  onFermer: () => void;
  reunion: ReunionDetail;
  modifiable: boolean;
}) {
  const { presence } = useParticipants(reunion.numero);
  const compte = (p: string) => reunion.participants.filter((x) => x.presence === p).length;
  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre="Participants"
      description={PRESENCES.map(
        (p) => `${compte(p)} ${LIBELLES_PRESENCE[p].toLowerCase()}${compte(p) > 1 ? 's' : ''}`,
      ).join(' · ')}
    >
      <ul className="flex flex-col divide-y divide-bordure">
        {reunion.participants.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-s">{nomComplet(u)}</span>
            {modifiable ? (
              <div
                role="radiogroup"
                aria-label={`Présence de ${nomComplet(u)}`}
                className="flex gap-1"
              >
                {PRESENCES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={u.presence === p}
                    disabled={presence.isPending}
                    onClick={() => presence.mutate({ utilisateurId: u.id, presence: p })}
                    className={cn(
                      'min-h-9 rounded-full px-3 text-xs font-medium',
                      u.presence === p
                        ? 'bg-texte text-fond'
                        : 'bg-surface-2 text-texte-doux hover:text-texte',
                    )}
                  >
                    {LIBELLES_PRESENCE[p]}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-xs text-texte-doux">{LIBELLES_PRESENCE[u.presence]}</span>
            )}
          </li>
        ))}
      </ul>
      {presence.isError && <Alert variante="erreur">{messageErreur(presence.error)}</Alert>}
    </Panneau>
  );
}
