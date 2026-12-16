import { nomComplet } from '@pilot-dpi/contrats';
import { CircleAlert, FolderKanban } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '../../../components/ui/card.tsx';
import { useMoi } from '../../auth/api.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { useProjets } from '../../projets/api.ts';

/** Tableau de bord provisoire : le tableau complet (F6) arrive à l'étape 5. */
export default function Accueil() {
  const { data: moi } = useMoi();
  const coordinateur = usePeut('administrer');
  const tous = useProjets({ taille: 1 });
  const aCompleter = useProjets({ aCompleter: 'true', taille: 1 });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Bonjour{moi ? `, ${nomComplet(moi)}` : ''}</h1>
        <p className="text-s text-texte-doux">Le tableau de bord complet arrive à l’étape 5.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/projets">
          <Card className="flex items-center gap-4 p-5 transition-colors hover:bg-surface-2">
            <FolderKanban className="size-6 text-accent" aria-hidden />
            <div>
              <p className="font-chiffres text-2xl font-semibold tabular-nums">
                {tous.data?.total ?? '…'}
              </p>
              <p className="text-s text-texte-doux">projets</p>
            </div>
          </Card>
        </Link>
        {coordinateur && (
          <Link to="/projets?aCompleter=true">
            <Card className="flex items-center gap-4 p-5 transition-colors hover:bg-surface-2">
              <CircleAlert className="size-6 text-meteo-orange" aria-hidden />
              <div>
                <p className="font-chiffres text-2xl font-semibold tabular-nums">
                  {aCompleter.data?.total ?? '…'}
                </p>
                <p className="text-s text-texte-doux">fiches à compléter</p>
              </div>
            </Card>
          </Link>
        )}
      </div>
    </div>
  );
}
