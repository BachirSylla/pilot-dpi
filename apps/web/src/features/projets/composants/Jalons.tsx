import {
  type JalonDetail,
  LIBELLES_STATUT_JALON,
  type ProjetDetail,
  STATUTS_JALON,
  type StatutJalon,
} from '@pilot-dpi/contrats';
import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { SectionCarte } from '../../../components/SectionCarte.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Label } from '../../../components/ui/label.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { dateDuJourIso, formaterDate } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useSuivi } from '../api.ts';

const enRetard = (j: JalonDetail, aujourdHui: string) =>
  (j.statut === 'A_VENIR' || j.statut === 'EN_COURS') && j.dateFinPrevue < aujourdHui;

/**
 * Frise des jalons (docs/design, fiche projet) : point plein = atteint, cercle rouge =
 * en retard, cercle vide = à venir. Trait plein entre deux jalons atteints.
 * Horizontale sur grand écran, verticale sur téléphone.
 */
function Frise({ jalons }: { jalons: JalonDetail[] }) {
  const aujourdHui = dateDuJourIso();
  return (
    <ol className="grid gap-5 md:auto-cols-fr md:grid-flow-col md:gap-0">
      {jalons.map((j, i) => {
        const retard = enRetard(j, aujourdHui);
        const atteint = j.statut === 'ATTEINT';
        const dernier = i === jalons.length - 1;
        return (
          <li key={j.id} className="relative flex gap-3 md:flex-col md:gap-2 md:pr-6">
            <span className="relative flex items-center md:h-4">
              <span
                aria-hidden
                className={cn(
                  'z-10 size-4 shrink-0 rounded-full',
                  atteint && 'bg-texte',
                  retard && 'trait-fort border-meteo-rouge bg-surface',
                  !atteint && !retard && 'trait-fort border-texte-faible bg-surface',
                  j.statut === 'ANNULE' && 'opacity-50',
                )}
              />
              {!dernier && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-4 hidden w-full md:block',
                    atteint
                      ? 'border-t-2 border-texte'
                      : 'border-t-2 border-dashed border-bordure-forte',
                  )}
                />
              )}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className={cn('text-s font-semibold', j.statut === 'ANNULE' && 'line-through')}>
                {j.libelle}
              </span>
              <span
                className={cn(
                  'chiffres text-xs',
                  retard ? 'font-semibold text-meteo-rouge-texte' : 'text-texte-doux',
                )}
              >
                {atteint
                  ? `atteint · ${formaterDate(j.dateFinReelle ?? j.dateFinPrevue)}`
                  : retard
                    ? `en retard · prévu ${formaterDate(j.dateFinPrevue)}`
                    : `${LIBELLES_STATUT_JALON[j.statut].toLowerCase()} · ${formaterDate(j.dateFinPrevue)}`}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Jalons du projet : frise simple, statut modifiable par qui peut mettre à jour. */
export function Jalons({ projet, modifiable }: { projet: ProjetDetail; modifiable: boolean }) {
  const suivi = useSuivi(projet.code);
  const [ajout, setAjout] = useState(false);
  const [gestion, setGestion] = useState(false);
  const [libelle, setLibelle] = useState('');
  const [fin, setFin] = useState('');
  const aujourdHui = dateDuJourIso();
  const erreur = suivi.creerJalon.error ?? suivi.modifierJalon.error ?? suivi.supprimerJalon.error;

  const ajouter = (e: FormEvent) => {
    e.preventDefault();
    suivi.creerJalon.mutate(
      { libelle, dateFinPrevue: fin, statut: 'A_VENIR' },
      {
        onSuccess: () => {
          setLibelle('');
          setFin('');
          setAjout(false);
        },
      },
    );
  };

  return (
    <SectionCarte
      titre="Jalons"
      vide="Aucun jalon."
      nombre={projet.jalons.length}
      action={
        modifiable && (
          <div className="flex gap-1">
            {projet.jalons.length > 0 && (
              <Button
                variante="discret"
                taille="petite"
                aria-pressed={gestion}
                onClick={() => setGestion((g) => !g)}
              >
                {gestion ? 'Terminer' : 'Modifier'}
              </Button>
            )}
            {!ajout && (
              <Button variante="discret" taille="petite" onClick={() => setAjout(true)}>
                <Plus aria-hidden /> Jalon
              </Button>
            )}
          </div>
        )
      }
    >
      {erreur && <Alert variante="erreur">{messageErreur(erreur)}</Alert>}
      {projet.jalons.length > 0 && !gestion && <Frise jalons={projet.jalons} />}
      {projet.jalons.length > 0 && gestion && (
        <ol className="flex flex-col divide-y divide-bordure">
          {projet.jalons.map((j) => {
            const retard = enRetard(j, aujourdHui);
            return (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex min-w-0 flex-col">
                  <span className={j.statut === 'ANNULE' ? 'text-s line-through' : 'text-s'}>
                    {j.libelle}
                  </span>
                  <span className="text-xs text-texte-doux">
                    {j.statut === 'ATTEINT' && j.dateFinReelle
                      ? `Atteint le ${formaterDate(j.dateFinReelle)}`
                      : `Prévu le ${formaterDate(j.dateFinPrevue)}`}
                    {retard && <span className="text-meteo-rouge-texte"> · en retard</span>}
                  </span>
                </div>
                {modifiable && (
                  <div className="flex items-center gap-1">
                    <Select
                      aria-label={`Statut du jalon ${j.libelle}`}
                      className="h-8 text-xs"
                      value={j.statut}
                      onChange={(e) =>
                        suivi.modifierJalon.mutate({
                          id: j.id,
                          statut: e.target.value as StatutJalon,
                        })
                      }
                    >
                      {STATUTS_JALON.map((s) => (
                        <option key={s} value={s}>
                          {LIBELLES_STATUT_JALON[s]}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variante="fantome"
                      taille="icone"
                      aria-label={`Supprimer le jalon ${j.libelle}`}
                      onClick={() => suivi.supprimerJalon.mutate(j.id)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {ajout && (
        <form onSubmit={ajouter} className="flex flex-col gap-2 rounded-m bg-surface-2 p-3">
          <Label htmlFor="jalon-libelle">Nouveau jalon</Label>
          <Input
            id="jalon-libelle"
            required
            placeholder="Ex. : recette utilisateur"
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
          />
          <Label htmlFor="jalon-fin">Fin prévue</Label>
          <Input
            id="jalon-fin"
            type="date"
            required
            value={fin}
            onChange={(e) => setFin(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variante="discret" taille="petite" onClick={() => setAjout(false)}>
              Annuler
            </Button>
            <Button type="submit" taille="petite" disabled={!libelle.trim() || !fin}>
              Ajouter
            </Button>
          </div>
        </form>
      )}
    </SectionCarte>
  );
}
