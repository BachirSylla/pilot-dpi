import type { CleParametre, ParametreResume } from '@pilot-dpi/contrats';
import { useState } from 'react';
import { EnTeteAdministration } from '../../../components/EnTeteAdministration.tsx';
import { EtatErreur, SqueletteListe } from '../../../components/Etats.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Label } from '../../../components/ui/label.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { useModifierParametre, useParametres } from '../api.ts';

/** Libellé court et unité de chaque paramètre ; l'explication vient de la base. */
const PRESENTATION: Record<CleParametre, { libelle: string; unite: string }> = {
  RAPPEL_JOURS_AVANT_REUNION: {
    libelle: 'Rappel de mise à jour des fiches',
    unite: 'jours avant la réunion',
  },
  RELANCE_ACTION_JOURS_AVANT: { libelle: 'Rappel d’une action', unite: 'jours avant l’échéance' },
  SEUIL_STAGNATION_REUNIONS: { libelle: 'Projet stagnant', unite: 'réunions sans progrès' },
  SEUIL_BLOCAGE_FIN_POURCENT: {
    libelle: 'Blocage en fin de projet : seuil',
    unite: '% d’avancement',
  },
  SEUIL_BLOCAGE_FIN_JOURS: {
    libelle: 'Blocage en fin de projet : durée',
    unite: 'jours au-dessus du seuil',
  },
};

const GROUPES: { titre: string; description: string; cles: CleParametre[] }[] = [
  {
    titre: 'Rappels par e-mail',
    description: 'Envoyés chaque matin à 8 h (heure de Dakar).',
    cles: ['RAPPEL_JOURS_AVANT_REUNION', 'RELANCE_ACTION_JOURS_AVANT'],
  },
  {
    titre: 'Seuils d’alerte',
    description: 'Pris en compte au prochain calcul des alertes, au plus tard dans l’heure.',
    cles: ['SEUIL_STAGNATION_REUNIONS', 'SEUIL_BLOCAGE_FIN_POURCENT', 'SEUIL_BLOCAGE_FIN_JOURS'],
  },
];

/** Administration · Paramètres (docs/02-ecrans-et-parcours.md §9) : délais et seuils. */
export default function Parametres() {
  const { data, isPending, isError, error, refetch } = useParametres();

  return (
    <div className="flex flex-col gap-4">
      <EnTeteAdministration />
      {isPending ? (
        <SqueletteListe lignes={5} />
      ) : isError ? (
        <EtatErreur erreur={error} reessayer={() => void refetch()} />
      ) : (
        GROUPES.map((g) => (
          <Card key={g.titre} className="flex flex-col gap-3 p-5">
            <div>
              <h2 className="text-l">{g.titre}</h2>
              <p className="text-s text-texte-doux">{g.description}</p>
            </div>
            <div className="flex flex-col divide-y divide-bordure">
              {g.cles.map((cle) => {
                const parametre = data.find((p) => p.cle === cle);
                return parametre ? (
                  <LigneParametre key={cle} parametre={parametre} cle={cle} />
                ) : null;
              })}
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

function LigneParametre({ parametre, cle }: { parametre: ParametreResume; cle: CleParametre }) {
  const modifier = useModifierParametre();
  const [valeur, setValeur] = useState(parametre.valeur);
  const [enregistre, setEnregistre] = useState(false);
  const id = `parametre-${cle}`;
  const nombre = Number(valeur);
  const valide = valeur !== '' && Number.isInteger(nombre) && nombre >= 0 && nombre <= 1000;
  const change = valeur !== parametre.valeur;

  const enregistrer = () =>
    modifier.mutate(
      { cle, valeur: nombre },
      {
        onSuccess: () => setEnregistre(true),
      },
    );

  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id}>{PRESENTATION[cle].libelle}</Label>
        {parametre.description && (
          <span className="text-xs text-texte-doux">{parametre.description}</span>
        )}
        {modifier.isError && <Alert variante="erreur">{messageErreur(modifier.error)}</Alert>}
      </div>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={1000}
          step={1}
          className="w-24"
          aria-invalid={!valide}
          value={valeur}
          onChange={(e) => {
            setValeur(e.target.value);
            setEnregistre(false);
          }}
        />
        <span className="w-44 text-s text-texte-doux">{PRESENTATION[cle].unite}</span>
        <Button
          taille="petite"
          variante={change ? 'principal' : 'contour'}
          disabled={!change || !valide || modifier.isPending}
          onClick={enregistrer}
        >
          {enregistre && !change ? 'Enregistré' : 'Enregistrer'}
        </Button>
      </div>
    </div>
  );
}
