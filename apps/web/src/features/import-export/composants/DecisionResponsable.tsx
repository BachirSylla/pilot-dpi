import {
  type DecisionResponsable as Decision,
  nomComplet,
  type ResponsableInconnu,
} from '@pilot-dpi/contrats';
import { Input } from '../../../components/ui/input.tsx';
import { Label } from '../../../components/ui/label.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { useUtilisateurs } from '../../projets/api.ts';

export type ChoixResponsable =
  | { type: 'IGNORER' }
  | { type: 'ASSOCIER'; utilisateurId: string }
  | { type: 'CREER'; prenom: string; nom: string; email: string };

/** Ce que le coordinateur décide pour un responsable inconnu du fichier. */
export function DecisionResponsable({
  inconnu,
  choix,
  onChange,
}: {
  inconnu: ResponsableInconnu;
  choix: ChoixResponsable;
  onChange: (choix: ChoixResponsable) => void;
}) {
  const { data: utilisateurs } = useUtilisateurs();
  const id = `decision-${inconnu.cle.replace(/\W/g, '-')}`;

  return (
    <fieldset className="flex flex-col gap-3 rounded-m border border-bordure p-3">
      <legend className="px-1 text-s font-medium">
        « {inconnu.texte} »{' '}
        <span className="font-normal text-texte-doux">
          · ligne{inconnu.lignes.length > 1 ? 's' : ''} {inconnu.lignes.join(', ')}
        </span>
      </legend>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-type`}>Que faire ?</Label>
          <Select
            id={`${id}-type`}
            value={choix.type}
            onChange={(e) => {
              const type = e.target.value as Decision['type'];
              if (type === 'IGNORER') onChange({ type });
              if (type === 'ASSOCIER') onChange({ type, utilisateurId: '' });
              if (type === 'CREER') {
                onChange({
                  type,
                  prenom: inconnu.prenomPropose,
                  nom: inconnu.nomPropose,
                  email: '',
                });
              }
            }}
          >
            <option value="IGNORER">Laisser sans responsable</option>
            <option value="ASSOCIER">Associer à un utilisateur existant</option>
            <option value="CREER">Créer son compte</option>
          </Select>
        </div>
        {choix.type === 'ASSOCIER' && (
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-utilisateur`}>Utilisateur</Label>
            <Select
              id={`${id}-utilisateur`}
              value={choix.utilisateurId}
              onChange={(e) => onChange({ ...choix, utilisateurId: e.target.value })}
            >
              <option value="">Choisir…</option>
              {utilisateurs
                ?.filter((u) => u.actif)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {nomComplet(u)}
                  </option>
                ))}
            </Select>
          </div>
        )}
        {choix.type === 'CREER' && (
          <>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${id}-prenom`}>Prénom</Label>
              <Input
                id={`${id}-prenom`}
                value={choix.prenom}
                onChange={(e) => onChange({ ...choix, prenom: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${id}-nom`}>Nom</Label>
              <Input
                id={`${id}-nom`}
                value={choix.nom}
                onChange={(e) => onChange({ ...choix, nom: e.target.value })}
              />
            </div>
            <div className="flex min-w-64 flex-1 flex-col gap-1">
              <Label htmlFor={`${id}-email`}>Adresse e-mail</Label>
              <Input
                id={`${id}-email`}
                type="email"
                value={choix.email}
                onChange={(e) => onChange({ ...choix, email: e.target.value })}
              />
            </div>
          </>
        )}
      </div>
    </fieldset>
  );
}
