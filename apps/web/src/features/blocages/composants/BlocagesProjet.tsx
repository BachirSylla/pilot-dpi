import {
  CATEGORIES_BLOCAGE,
  type CategorieBlocage,
  LIBELLES_CATEGORIE_BLOCAGE,
  type ProjetDetail,
} from '@pilot-dpi/contrats';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { SectionCarte } from '../../../components/SectionCarte.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Label } from '../../../components/ui/label.tsx';
import { Select } from '../../../components/ui/select.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { formaterDate } from '../../../lib/formats.ts';
import { useBlocagesMutations, useBlocagesOuverts } from '../api.ts';

/**
 * Blocages ouverts du projet : ce qui bloque maintenant. Un blocage transverse touche
 * plusieurs projets ; on peut rattacher ce projet à un blocage déjà déclaré ailleurs.
 */
export function BlocagesProjet({
  projet,
  modifiable,
}: {
  projet: ProjetDetail;
  modifiable: boolean;
}) {
  const m = useBlocagesMutations();
  const [mode, setMode] = useState<'aucun' | 'nouveau' | 'existant'>('aucun');
  const [libelle, setLibelle] = useState('');
  const [categorie, setCategorie] = useState<CategorieBlocage>('AUTRE');
  const [existant, setExistant] = useState('');
  const ouverts = useBlocagesOuverts(mode === 'existant');
  const deja = new Set(projet.blocagesOuverts.map((b) => b.id));
  const erreur =
    m.creer.error ?? m.modifier.error ?? m.lier.error ?? m.delier.error ?? m.supprimer.error;

  const fermer = () => {
    setMode('aucun');
    setLibelle('');
    setExistant('');
  };
  const creer = (e: FormEvent) => {
    e.preventDefault();
    m.creer.mutate({ libelle, categorie, projets: [projet.code] }, { onSuccess: fermer });
  };
  const lier = (e: FormEvent) => {
    e.preventDefault();
    m.lier.mutate({ id: existant, code: projet.code }, { onSuccess: fermer });
  };

  return (
    <SectionCarte
      titre="Blocages ouverts"
      vide="Aucun blocage ouvert."
      nombre={projet.blocagesOuverts.length}
      action={
        modifiable &&
        mode === 'aucun' && (
          <div className="flex gap-1">
            <Button variante="discret" taille="petite" onClick={() => setMode('existant')}>
              <Link2 aria-hidden /> Rattacher
            </Button>
            <Button variante="discret" taille="petite" onClick={() => setMode('nouveau')}>
              <Plus aria-hidden /> Blocage
            </Button>
          </div>
        )
      }
    >
      {erreur && <Alert variante="erreur">{messageErreur(erreur)}</Alert>}
      {projet.blocagesOuverts.length > 0 && (
        <ul className="flex flex-col divide-y divide-bordure">
          {projet.blocagesOuverts.map((b) => {
            const autres = b.projets.filter((p) => p.code !== projet.code);
            return (
              <li key={b.id} className="flex flex-col gap-1.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-s">{b.libelle}</span>
                  <span className="flex items-center gap-1">
                    <Badge>{LIBELLES_CATEGORIE_BLOCAGE[b.categorie]}</Badge>
                    {b.transverse && <Badge variante="accent">Transverse</Badge>}
                  </span>
                </div>
                <span className="text-xs text-texte-doux">
                  Ouvert le {formaterDate(b.dateOuverture)}
                  {autres.length > 0 && (
                    <>
                      {' · touche aussi '}
                      {autres.map((p, i) => (
                        <span key={p.code}>
                          {i > 0 && ', '}
                          <Link to={`/projets/${p.code}`} className="text-accent hover:underline">
                            {p.code}
                          </Link>
                        </span>
                      ))}
                    </>
                  )}
                </span>
                {modifiable && (
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variante="contour"
                      taille="petite"
                      onClick={() => m.modifier.mutate({ id: b.id, statut: 'RESOLU' })}
                    >
                      Résolu
                    </Button>
                    {autres.length > 0 ? (
                      <Button
                        variante="discret"
                        taille="petite"
                        onClick={() => m.delier.mutate({ id: b.id, code: projet.code })}
                      >
                        Ne concerne plus ce projet
                      </Button>
                    ) : (
                      <Button
                        variante="discret"
                        taille="icone"
                        aria-label={`Supprimer le blocage ${b.libelle}`}
                        onClick={() => m.supprimer.mutate(b.id)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {mode === 'nouveau' && (
        <form onSubmit={creer} className="flex flex-col gap-2 rounded-m bg-surface-2 p-3">
          <Label htmlFor="blocage-libelle">Ce qui bloque</Label>
          <Input
            id="blocage-libelle"
            required
            placeholder="Ex. : serveurs de déploiement indisponibles"
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
          />
          <Label htmlFor="blocage-categorie">Catégorie</Label>
          <Select
            id="blocage-categorie"
            value={categorie}
            onChange={(e) => setCategorie(e.target.value as CategorieBlocage)}
          >
            {CATEGORIES_BLOCAGE.map((c) => (
              <option key={c} value={c}>
                {LIBELLES_CATEGORIE_BLOCAGE[c]}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variante="discret" taille="petite" onClick={fermer}>
              Annuler
            </Button>
            <Button type="submit" taille="petite" disabled={!libelle.trim()}>
              Ajouter
            </Button>
          </div>
        </form>
      )}
      {mode === 'existant' && (
        <form onSubmit={lier} className="flex flex-col gap-2 rounded-m bg-surface-2 p-3">
          <Label htmlFor="blocage-existant">Blocage déjà déclaré</Label>
          <Select
            id="blocage-existant"
            value={existant}
            onChange={(e) => setExistant(e.target.value)}
          >
            <option value="">— Choisir —</option>
            {(ouverts.data ?? [])
              .filter((b) => !deja.has(b.id))
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.libelle}
                  {b.projets.length
                    ? ` (${b.projets.map((p) => p.code).join(', ')})`
                    : ' (général)'}
                </option>
              ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variante="discret" taille="petite" onClick={fermer}>
              Annuler
            </Button>
            <Button type="submit" taille="petite" disabled={!existant}>
              Rattacher
            </Button>
          </div>
        </form>
      )}
    </SectionCarte>
  );
}
