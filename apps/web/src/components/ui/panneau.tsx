import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { cn } from '../../lib/utils.ts';
import { Button } from './button.tsx';

/**
 * Panneau modal (élément natif `<dialog>` : focus piégé, Échap, accessible, sans
 * dépendance). Latéral à droite sur grand écran, plein écran sur mobile, avec un pied
 * fixe pour garder les boutons sous le pouce.
 */
export function Panneau({
  ouvert,
  onFermer,
  titre,
  description,
  children,
  pied,
  className,
}: {
  ouvert: boolean;
  onFermer: () => void;
  titre: string;
  description?: ReactNode;
  children: ReactNode;
  pied?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  useEffect(() => {
    const dialogue = ref.current;
    if (!dialogue) return;
    if (ouvert && !dialogue.open) {
      // jsdom (tests) ne connaît pas showModal
      if (typeof dialogue.showModal === 'function') dialogue.showModal();
      else dialogue.setAttribute('open', '');
    }
    if (!ouvert && dialogue.open) {
      if (typeof dialogue.close === 'function') dialogue.close();
      else dialogue.removeAttribute('open');
    }
  }, [ouvert]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitre}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      className={cn(
        'fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-surface p-0 text-texte backdrop:bg-texte/40',
        'md:left-auto md:w-full md:max-w-lg md:border-l md:border-bordure md:shadow-2',
        className,
      )}
    >
      {ouvert && (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-bordure p-4">
            <div className="flex flex-col gap-1">
              <h2 id={idTitre} className="text-l font-semibold">
                {titre}
              </h2>
              {description && <div className="text-s text-texte-doux">{description}</div>}
            </div>
            <Button variante="discret" taille="icone" onClick={onFermer} aria-label="Fermer">
              <X aria-hidden />
            </Button>
          </header>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
          {pied && (
            <footer className="flex flex-col-reverse gap-2 border-t border-bordure bg-surface p-4 sm:flex-row sm:justify-end">
              {pied}
            </footer>
          )}
        </div>
      )}
    </dialog>
  );
}
