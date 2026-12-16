import { type CreerActionReunion, nomComplet } from '@pilot-dpi/contrats';
import { type FormEvent, useState } from 'react';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { dateDuJourIso } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useUtilisateurs } from '../../projets/api.ts';

const CLASSES_LIGNE = 'flex flex-col gap-3 rounded-m bg-surface p-4 trait-fort border-accent';

/** « + Décision » : une ligne, Entrée pour enregistrer, Échap pour annuler. */
export function SaisieDecision({
  onEnregistrer,
  onFermer,
}: {
  onEnregistrer: (libelle: string) => Promise<unknown>;
  onFermer: () => void;
}) {
  const [libelle, setLibelle] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!libelle.trim()) return;
    setEnvoi(true);
    try {
      await onEnregistrer(libelle.trim());
      onFermer();
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void soumettre(e)}
      onKeyDown={(e) => e.key === 'Escape' && onFermer()}
      className={CLASSES_LIGNE}
      aria-label="Nouvelle décision"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="etiquette w-20 text-accent">Décision</span>
        <Input
          autoFocus
          aria-label="Décision"
          placeholder="Ce qui a été décidé…"
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          className="min-w-60 flex-1 text-m"
        />
        <Button type="submit" disabled={envoi || !libelle.trim()}>
          Enregistrer
        </Button>
        <Button variante="fantome" onClick={onFermer}>
          Annuler
        </Button>
      </div>
      {erreur && <p className="text-s text-meteo-rouge-texte">{erreur}</p>}
    </form>
  );
}

/**
 * « + Action » : libellé, responsable, échéance, avec les raccourcis « +1 sem. »,
 * « +2 sem. » et « prochaine réunion » (docs/02-ecrans-et-parcours.md §6).
 */
export function SaisieAction({
  responsableParDefaut,
  prochaineReunion,
  decisions,
  onEnregistrer,
  onFermer,
}: {
  responsableParDefaut?: string | undefined;
  /** Date (AAAA-MM-JJ) de la prochaine réunion planifiée, si elle existe */
  prochaineReunion?: string | null | undefined;
  decisions: { id: string; libelle: string }[];
  onEnregistrer: (action: Omit<CreerActionReunion, 'projet'>) => Promise<unknown>;
  onFermer: () => void;
}) {
  const { data: utilisateurs = [] } = useUtilisateurs();
  const [libelle, setLibelle] = useState('');
  const [responsableId, setResponsableId] = useState(responsableParDefaut ?? '');
  const [echeance, setEcheance] = useState(dateDuJourIso(7));
  const [decisionId, setDecisionId] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const raccourcis: [string, string][] = [
    ['+1 sem.', dateDuJourIso(7)],
    ['+2 sem.', dateDuJourIso(14)],
    ...(prochaineReunion ? ([['prochaine réunion', prochaineReunion]] as [string, string][]) : []),
  ];

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (!libelle.trim() || !responsableId) return;
    setEnvoi(true);
    try {
      await onEnregistrer({
        libelle: libelle.trim(),
        responsableId,
        echeance,
        decisionId: decisionId || null,
      });
      onFermer();
    } catch (err) {
      setErreurs(erreursParChamp(err));
      setErreur(messageErreur(err));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void soumettre(e)}
      onKeyDown={(e) => e.key === 'Escape' && onFermer()}
      className={CLASSES_LIGNE}
      aria-label="Nouvelle action"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="etiquette w-20 text-nouveau">Action</span>
        <Input
          autoFocus
          aria-label="Action"
          placeholder="Qui fait quoi…"
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          className="min-w-60 flex-1 text-m"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:pl-23">
        <Select
          aria-label="Responsable"
          value={responsableId}
          onChange={(e) => setResponsableId(e.target.value)}
          aria-invalid={!!erreurs.responsableId}
          className="w-auto min-w-48"
        >
          <option value="">Responsable…</option>
          {utilisateurs
            .filter((u) => u.actif)
            .map((u) => (
              <option key={u.id} value={u.id}>
                {nomComplet(u)}
              </option>
            ))}
        </Select>
        <Input
          type="date"
          aria-label="Échéance"
          value={echeance}
          min={dateDuJourIso()}
          onChange={(e) => setEcheance(e.target.value)}
          aria-invalid={!!erreurs.echeance}
          className="chiffres w-auto"
        />
        <div className="flex flex-wrap gap-1.5">
          {raccourcis.map(([texte, date]) => (
            <button
              key={texte}
              type="button"
              onClick={() => setEcheance(date)}
              className={cn(
                'min-h-9 rounded-full px-3 text-xs font-medium',
                echeance === date
                  ? 'bg-texte text-fond'
                  : 'bg-surface-2 text-texte-doux hover:text-texte',
              )}
            >
              {texte}
            </button>
          ))}
        </div>
        {decisions.length > 0 && (
          <Select
            aria-label="Décision liée"
            value={decisionId}
            onChange={(e) => setDecisionId(e.target.value)}
            className="w-auto max-w-72"
          >
            <option value="">Sans décision liée</option>
            {decisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.libelle}
              </option>
            ))}
          </Select>
        )}
        <div className="ml-auto flex gap-2">
          <Button type="submit" disabled={envoi || !libelle.trim() || !responsableId}>
            Enregistrer
          </Button>
          <Button variante="fantome" onClick={onFermer}>
            Annuler
          </Button>
        </div>
      </div>
      {erreur && <p className="text-s text-meteo-rouge-texte">{erreur}</p>}
    </form>
  );
}
