import { cn } from '../../lib/utils.ts';

/**
 * Logo PILOT DPI : carré bleu nuit et courbe montante orange ODS (la seule place de
 * l'orange de marque). `surFondSombre` : sur la barre de navigation.
 */
export function Logo({
  surFondSombre = false,
  className,
}: {
  surFondSombre?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-7 shrink-0', className)}>
      <rect
        width="24"
        height="24"
        rx="6"
        className={surFondSombre ? 'fill-navigation-actif' : 'fill-navigation'}
      />
      <path
        d="M5 16.5 L9.5 11.5 L13 14 L19 7.5"
        className="fill-transparent stroke-marque-logo"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 7.5 H19 V11"
        className="fill-transparent stroke-marque-logo"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
