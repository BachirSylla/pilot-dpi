import { useId, useState } from 'react';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { useFile } from '../contexte.ts';

/**
 * Zone de saisie libre enregistrée automatiquement (sans bouton « Enregistrer »).
 * La valeur de départ reprend ce qui attend encore dans la file (coupure, rechargement).
 */
export function ZoneNotes({
  chemin,
  champ,
  titre,
  valeur,
  modifiable,
  lignes = 4,
}: {
  chemin: string;
  champ: string;
  titre: string;
  valeur: string | null;
  modifiable: boolean;
  lignes?: number;
}) {
  const file = useFile();
  const id = useId();
  const [texte, setTexte] = useState(() => {
    const enAttente = file.valeurEnAttente(chemin, champ);
    return typeof enAttente === 'string' ? enAttente : (valeur ?? '');
  });

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="etiquette text-xs">
        {titre}
      </label>
      {modifiable ? (
        <Textarea
          id={id}
          rows={lignes}
          value={texte}
          onChange={(e) => {
            setTexte(e.target.value);
            file.enregistrer(chemin, { [champ]: e.target.value });
          }}
          className="resize-y rounded-l bg-fond px-4 py-3.5 text-m"
        />
      ) : (
        <p id={id} className="min-h-12 rounded-l bg-surface px-4 py-3.5 text-m whitespace-pre-wrap">
          {texte || <span className="text-texte-faible">Rien de noté.</span>}
        </p>
      )}
    </div>
  );
}
