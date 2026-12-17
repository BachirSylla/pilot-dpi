import { LIBELLES_NIVEAU_ALERTE, type NiveauAlerte } from '@pilot-dpi/contrats';
import { Badge } from '../../../components/ui/badge.tsx';

/** Badge du niveau d'une alerte : critique en rouge, attention en orange (texte AA). */
export function BadgeNiveau({ niveau }: { niveau: NiveauAlerte }) {
  return (
    <Badge variante={niveau === 'CRITIQUE' ? 'rouge' : 'orange'}>
      {LIBELLES_NIVEAU_ALERTE[niveau]}
    </Badge>
  );
}
