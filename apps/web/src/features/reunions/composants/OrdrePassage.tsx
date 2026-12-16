import type { ProjetEnSeance } from '@pilot-dpi/contrats';
import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import { PictoMeteo } from '../../../components/signature/index.ts';
import { Button } from '../../../components/ui/button.tsx';
import { cn } from '../../../lib/utils.ts';

/**
 * Liste des projets dans l'ordre de passage (RG-22) : nouveaux, rouges, oranges, puis
 * les autres. Le projet en cours est encadré ; les projets traités sont cochés et atténués.
 */
export function OrdrePassage({
  projets,
  traites,
  courant,
  modifiable,
  onChoisir,
  onDeplacer,
}: {
  projets: ProjetEnSeance[];
  traites: (code: string) => boolean;
  courant: string | null;
  modifiable: boolean;
  onChoisir: (code: string) => void;
  onDeplacer: (code: string, sens: -1 | 1) => void;
}) {
  return (
    <nav aria-labelledby="titre-ordre" className="flex flex-col gap-1">
      <h2 id="titre-ordre" className="etiquette mb-1.5 text-xs">
        Ordre de passage
      </h2>
      <ol className="flex flex-col gap-1">
        {projets.map((p, i) => {
          const actif = p.code === courant;
          const traite = traites(p.code);
          return (
            <li key={p.code} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChoisir(p.code)}
                aria-current={actif ? 'step' : undefined}
                className={cn(
                  'flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-m px-2.5 text-left',
                  actif ? 'trait-fort border-accent bg-accent-doux' : 'hover:bg-surface',
                  traite && !actif && 'text-texte-faible',
                )}
              >
                {p.nouveau ? (
                  <span className="chiffres rounded-s bg-nouveau-fond px-1.5 py-0.5 text-legende font-semibold tracking-capitales text-nouveau">
                    NOUV.
                  </span>
                ) : traite ? (
                  <Check className="size-3.5 shrink-0 text-texte-faible" aria-label="Traité" />
                ) : (
                  <PictoMeteo meteo={p.etat.meteo} />
                )}
                <span className={cn('chiffres text-xs', !traite && 'text-texte-doux')}>
                  {p.code}
                </span>
                <span className={cn('truncate text-s', actif && 'font-semibold')}>{p.nom}</span>
                {p.recul && (
                  <span className="chiffres ml-auto text-xs font-semibold text-meteo-rouge-texte">
                    recul
                  </span>
                )}
              </button>
              {modifiable && actif && (
                <span className="flex flex-col">
                  <Button
                    variante="fantome"
                    taille="icone"
                    className="h-5.5 w-8"
                    aria-label={`Avancer ${p.code} dans l’ordre`}
                    disabled={i === 0}
                    onClick={() => onDeplacer(p.code, -1)}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    variante="fantome"
                    taille="icone"
                    className="h-5.5 w-8"
                    aria-label={`Reculer ${p.code} dans l’ordre`}
                    disabled={i === projets.length - 1}
                    onClick={() => onDeplacer(p.code, 1)}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
