import {
  LIBELLES_NIVEAU_RISQUE,
  NIVEAUX_RISQUE,
  type NiveauRisque,
  type ProjetDetail,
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
import { formaterDate } from '../../../lib/formats.ts';
import { useSuivi } from '../api.ts';

/** Le niveau est écrit en tête ; seul « Élevé » prend la couleur de la gravité. */
const COULEURS_NIVEAU: Record<NiveauRisque, string> = {
  FAIBLE: 'text-texte-doux',
  MOYEN: 'text-texte',
  ELEVE: 'text-meteo-rouge-texte',
};

/** Risques : ce qui pourrait arriver. Les risques clos restent consultables. */
export function Risques({ projet, modifiable }: { projet: ProjetDetail; modifiable: boolean }) {
  const suivi = useSuivi(projet.code);
  const [ajout, setAjout] = useState(false);
  const [libelle, setLibelle] = useState('');
  const [niveau, setNiveau] = useState<NiveauRisque>('MOYEN');
  const ouverts = projet.risques.filter((r) => r.statut === 'OUVERT');
  const clos = projet.risques.filter((r) => r.statut === 'CLOS');
  const erreur =
    suivi.creerRisque.error ?? suivi.modifierRisque.error ?? suivi.supprimerRisque.error;

  const ajouter = (e: FormEvent) => {
    e.preventDefault();
    suivi.creerRisque.mutate(
      { libelle, niveau },
      {
        onSuccess: () => {
          setLibelle('');
          setAjout(false);
        },
      },
    );
  };

  return (
    <SectionCarte
      titre="Risques"
      vide="Aucun risque ouvert."
      nombre={ouverts.length}
      action={
        modifiable &&
        !ajout && (
          <Button variante="discret" taille="petite" onClick={() => setAjout(true)}>
            <Plus aria-hidden /> Risque
          </Button>
        )
      }
    >
      {erreur && <Alert variante="erreur">{messageErreur(erreur)}</Alert>}
      {ouverts.length > 0 && (
        <ul className="flex flex-col divide-y divide-bordure [&>li]:py-2.5">
          {ouverts.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-s">
                  <span className={`font-semibold ${COULEURS_NIVEAU[r.niveau]}`}>
                    {LIBELLES_NIVEAU_RISQUE[r.niveau]}
                  </span>
                  {' · '}
                  {r.libelle}
                </p>
                <span className="text-xs text-texte-doux">
                  identifié le {formaterDate(r.dateIdentification)}
                </span>
              </div>
              {modifiable && (
                <div className="flex items-center gap-1">
                  <Button
                    variante="contour"
                    taille="petite"
                    onClick={() => suivi.modifierRisque.mutate({ id: r.id, statut: 'CLOS' })}
                  >
                    Clore
                  </Button>
                  <Button
                    variante="fantome"
                    taille="icone"
                    aria-label={`Supprimer le risque ${r.libelle}`}
                    onClick={() => suivi.supprimerRisque.mutate(r.id)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {ajout && (
        <form onSubmit={ajouter} className="flex flex-col gap-2 rounded-m bg-surface-2 p-3">
          <Label htmlFor="risque-libelle">Nouveau risque</Label>
          <Input
            id="risque-libelle"
            required
            placeholder="Ex. : départ du chef de projet client"
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
          />
          <Label htmlFor="risque-niveau">Niveau</Label>
          <Select
            id="risque-niveau"
            value={niveau}
            onChange={(e) => setNiveau(e.target.value as NiveauRisque)}
          >
            {NIVEAUX_RISQUE.map((n) => (
              <option key={n} value={n}>
                {LIBELLES_NIVEAU_RISQUE[n]}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variante="discret" taille="petite" onClick={() => setAjout(false)}>
              Annuler
            </Button>
            <Button type="submit" taille="petite" disabled={!libelle.trim()}>
              Ajouter
            </Button>
          </div>
        </form>
      )}
      {clos.length > 0 && (
        <details className="text-s">
          <summary className="cursor-pointer text-texte-doux">{clos.length} risque(s) clos</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {clos.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 text-texte-doux">
                <span className="line-through">{r.libelle}</span>
                {modifiable && (
                  <Button
                    variante="lien"
                    taille="petite"
                    onClick={() => suivi.modifierRisque.mutate({ id: r.id, statut: 'OUVERT' })}
                  >
                    Rouvrir
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </SectionCarte>
  );
}
