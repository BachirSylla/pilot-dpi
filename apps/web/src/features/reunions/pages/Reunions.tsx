import {
  LIBELLES_STATUT_REUNION,
  nomComplet,
  type PlanifierReunion,
  type ReunionResume,
} from '@pilot-dpi/contrats';
import { CalendarPlus, Play } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Champ } from '../../../components/Champ.tsx';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { SectionCarte } from '../../../components/SectionCarte.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table.tsx';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { dateDuJourIso, formaterDateHeure } from '../../../lib/formats.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { useUtilisateurs } from '../../projets/api.ts';
import { useOuvrirReunion, usePlanifierReunion, useReunions } from '../api.ts';

/** Réunions (docs/02-ecrans-et-parcours.md §5) : la prochaine en tête, puis les passées. */
export default function Reunions() {
  const { data, isPending, isError, error, refetch } = useReunions();
  const peutAnimer = usePeut('animerReunion');
  const [planifier, setPlanifier] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Réunions</h1>
        {peutAnimer && (
          <Button onClick={() => setPlanifier(true)}>
            <CalendarPlus aria-hidden /> Planifier une réunion
          </Button>
        )}
      </div>

      {isPending ? (
        <SqueletteListe lignes={4} />
      ) : isError ? (
        <EtatErreur erreur={error} reessayer={() => void refetch()} />
      ) : (
        <>
          {data.enCours && <CarteProchaine reunion={data.enCours} peutAnimer={peutAnimer} />}
          {data.planifiees.map((r, i) => (
            <CarteProchaine
              key={r.id}
              reunion={r}
              peutAnimer={peutAnimer && !data.enCours && i === 0}
            />
          ))}
          {!data.enCours && !data.planifiees.length && (
            <EtatVide titre="Aucune réunion planifiée">
              {peutAnimer ? 'Planifiez la prochaine réunion de coordination.' : null}
            </EtatVide>
          )}
          <SectionCarte
            titre="Réunions passées"
            nombre={data.passees.length}
            vide="Aucune réunion passée."
          >
            {data.passees.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>N°</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Projets traités</TableHead>
                    <TableHead>Décisions</TableHead>
                    <TableHead>Actions</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.passees.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="chiffres font-semibold">{r.numero}</TableCell>
                      <TableCell>{formaterDateHeure(r.date)}</TableCell>
                      <TableCell className="chiffres">
                        {r.statut === 'ANNULEE' ? (
                          <Badge>{LIBELLES_STATUT_REUNION.ANNULEE}</Badge>
                        ) : (
                          `${r.nbTraites} / ${r.nbProjets}`
                        )}
                      </TableCell>
                      <TableCell className="chiffres">{r.nbDecisions}</TableCell>
                      <TableCell className="chiffres">{r.nbActions}</TableCell>
                      <TableCell className="text-right">
                        {r.statut === 'CLOTUREE' && (
                          <span className="inline-flex gap-4">
                            <Link
                              to={`/reunions/${r.numero}/compte-rendu`}
                              className="font-medium text-accent hover:underline"
                            >
                              Compte rendu
                            </Link>
                            <Link
                              to={`/reunions/${r.numero}/seance`}
                              className="font-medium text-accent hover:underline"
                            >
                              Revoir la séance
                            </Link>
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCarte>
        </>
      )}

      {peutAnimer && <PanneauPlanifier ouvert={planifier} onFermer={() => setPlanifier(false)} />}
    </div>
  );
}

function CarteProchaine({
  reunion: r,
  peutAnimer,
}: {
  reunion: ReunionResume;
  peutAnimer: boolean;
}) {
  const ouvrir = useOuvrirReunion();
  const naviguer = useNavigate();
  const enCours = r.statut === 'EN_COURS';
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
      <div className="flex flex-col gap-1.5">
        <span className="etiquette">{enCours ? 'Réunion en cours' : 'Prochaine réunion'}</span>
        <span className="font-titre text-xl font-semibold">
          Réunion n° {r.numero} · {formaterDateHeure(r.date)}
        </span>
        <span className="text-s text-texte-doux">
          {[r.lieu, `animée par ${nomComplet(r.animateur)}`].filter(Boolean).join(' · ')}
          {enCours && ` · ${r.nbTraites} / ${r.nbProjets} projets traités`}
        </span>
        {ouvrir.isError && (
          <p className="text-s text-meteo-rouge-texte">{messageErreur(ouvrir.error)}</p>
        )}
      </div>
      {enCours ? (
        <Button onClick={() => void naviguer(`/reunions/${r.numero}/seance`)}>
          {peutAnimer ? 'Reprendre la séance' : 'Suivre la séance'}
        </Button>
      ) : (
        peutAnimer && (
          <Button
            disabled={ouvrir.isPending}
            onClick={() =>
              ouvrir.mutate(r.numero, {
                onSuccess: () => void naviguer(`/reunions/${r.numero}/seance`),
              })
            }
          >
            <Play aria-hidden /> Ouvrir la séance
          </Button>
        )
      )}
    </Card>
  );
}

function PanneauPlanifier({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const planifier = usePlanifierReunion();
  const { data: utilisateurs = [] } = useUtilisateurs();
  const actifs = utilisateurs.filter((u) => u.actif);
  const [jour, setJour] = useState(dateDuJourIso(14));
  const [heure, setHeure] = useState('10:00');
  const [lieu, setLieu] = useState('Salle de réunion DPI');
  const [ordreDuJour, setOrdreDuJour] = useState('');
  const [exclus, setExclus] = useState<Set<string>>(new Set());
  const erreurs = erreursParChamp(planifier.error);

  function soumettre(e: FormEvent) {
    e.preventDefault();
    const donnees: PlanifierReunion = {
      titre: 'Réunion de coordination DPI',
      // Heure de Dakar (UTC+0, sans heure d'été)
      date: `${jour}T${heure}:00.000Z`,
      lieu,
      ordreDuJour,
      participants: actifs.filter((u) => !exclus.has(u.id)).map((u) => u.id),
    };
    planifier.mutate(donnees, { onSuccess: onFermer });
  }

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={onFermer}
      titre="Planifier une réunion"
      pied={
        <>
          <Button variante="secondaire" onClick={onFermer}>
            Annuler
          </Button>
          <Button
            type="submit"
            form="form-planifier"
            disabled={planifier.isPending || exclus.size >= actifs.length}
          >
            Planifier
          </Button>
        </>
      }
    >
      <form id="form-planifier" onSubmit={soumettre} className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <Champ id="reunion-date" libelle="Date" erreur={erreurs.date}>
            <Input
              id="reunion-date"
              type="date"
              min={dateDuJourIso()}
              value={jour}
              onChange={(e) => setJour(e.target.value)}
              required
            />
          </Champ>
          <Champ id="reunion-heure" libelle="Heure">
            <Input
              id="reunion-heure"
              type="time"
              value={heure}
              onChange={(e) => setHeure(e.target.value)}
              required
            />
          </Champ>
        </div>
        <Champ id="reunion-lieu" libelle="Lieu">
          <Input id="reunion-lieu" value={lieu} onChange={(e) => setLieu(e.target.value)} />
        </Champ>
        <Champ id="reunion-odj" libelle="Ordre du jour" aide="Facultatif">
          <Textarea
            id="reunion-odj"
            value={ordreDuJour}
            onChange={(e) => setOrdreDuJour(e.target.value)}
          />
        </Champ>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 flex w-full items-center justify-between gap-3 text-s font-semibold">
            <span>Participants · {actifs.length - exclus.size} invités</span>
            <Button
              type="button"
              variante="discret"
              taille="petite"
              onClick={() =>
                setExclus(exclus.size === 0 ? new Set(actifs.map((u) => u.id)) : new Set())
              }
            >
              {exclus.size === 0 ? 'Tout décocher' : 'Tout cocher'}
            </Button>
          </legend>
          {actifs.map((u) => (
            <label key={u.id} className="flex min-h-9 items-center gap-2.5 text-s">
              <input
                type="checkbox"
                checked={!exclus.has(u.id)}
                onChange={(e) => {
                  const suivant = new Set(exclus);
                  if (e.target.checked) suivant.delete(u.id);
                  else suivant.add(u.id);
                  setExclus(suivant);
                }}
                className="size-4 accent-accent"
              />
              {nomComplet(u)}
            </label>
          ))}
        </fieldset>
        {planifier.isError && <Alert variante="erreur">{messageErreur(planifier.error)}</Alert>}
      </form>
    </Panneau>
  );
}
