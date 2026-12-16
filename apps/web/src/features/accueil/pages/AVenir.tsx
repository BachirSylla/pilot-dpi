import { EtatVide } from '../../../components/Etats.tsx';

/** Écran prévu dans une étape suivante de la feuille de route. */
export default function AVenir({ titre, etape }: { titre: string; etape: string }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{titre}</h1>
      <EtatVide titre="Bientôt disponible">Cet écran arrive à l’étape {etape}.</EtatVide>
    </div>
  );
}
