import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** tailwind-merge doit connaître nos tailles de texte (text-s, text-m…) pour ne pas les confondre avec des couleurs. */
const fusionner = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['xs', 's', 'm', 'l', 'xl', '2xl', 'affiche'] }],
    },
  },
});

export function cn(...entrees: ClassValue[]): string {
  return fusionner(clsx(entrees));
}
