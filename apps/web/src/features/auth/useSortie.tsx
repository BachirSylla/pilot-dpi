import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert } from '../../components/ui/alert.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Panneau } from '../../components/ui/panneau.tsx';
import { appelApi } from '../../lib/api.ts';
import { envoyerNotesEnAttente, viderNotesEnAttente } from '../reunions/fileEnregistrement.ts';
import { useDeconnexion, useMoi } from './api.ts';

/**
 * Déconnexion qui protège les notes de réunion restées hors ligne : on tente d'abord
 * de les envoyer ; s'il en reste, on prévient (« 3 notes ne sont pas encore
 * enregistrées »). Une fois déconnecté, la file est vidée : un autre compte ouvert
 * sur ce poste ne l'enverra jamais.
 */
export function useSortie() {
  const { data: moi } = useMoi();
  const deconnexion = useDeconnexion();
  const naviguer = useNavigate();
  const [enAttente, setEnAttente] = useState(0);
  const [verification, setVerification] = useState(false);

  const sortir = () => {
    if (moi) viderNotesEnAttente(moi.id);
    setEnAttente(0);
    deconnexion.mutate(undefined, { onSettled: () => void naviguer('/connexion') });
  };

  const demander = async () => {
    if (!moi) return sortir();
    setVerification(true);
    const restantes = await envoyerNotesEnAttente(moi.id, (chemin, corps) =>
      appelApi<void>(chemin, { methode: 'PATCH', corps }),
    ).finally(() => setVerification(false));
    if (restantes) setEnAttente(restantes);
    else sortir();
  };

  const dialogue = (
    <Panneau
      ouvert={enAttente > 0}
      onFermer={() => setEnAttente(0)}
      titre="Notes de réunion non enregistrées"
      pied={
        <>
          <Button variante="contour" onClick={() => setEnAttente(0)}>
            Rester connecté
          </Button>
          <Button onClick={sortir} disabled={deconnexion.isPending}>
            Se déconnecter quand même
          </Button>
        </>
      }
    >
      <Alert variante="attention">
        {enAttente > 1
          ? `${enAttente} notes ne sont pas encore enregistrées.`
          : '1 note n’est pas encore enregistrée.'}
      </Alert>
      <p className="mt-4 text-s text-texte-doux">
        Le serveur ne répond pas. Restez connecté et réessayez quand le réseau revient : en vous
        déconnectant maintenant, ces notes seront perdues.
      </p>
    </Panneau>
  );

  return { demander: () => void demander(), verification, dialogue };
}
