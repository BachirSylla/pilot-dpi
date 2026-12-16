import { useEffect, useState, useSyncExternalStore } from 'react';
import { appelApi } from '../../lib/api.ts';
import { cleFile, FileEnregistrement } from './fileEnregistrement.ts';

/**
 * File d'enregistrement de la séance n° `numero`, propre à l'utilisateur connecté,
 * rejouée au retour du réseau.
 */
export function useFileEnregistrement(numero: number, utilisateurId: string) {
  const [file] = useState(
    () =>
      new FileEnregistrement(cleFile(utilisateurId, numero), (chemin, corps) =>
        appelApi<void>(chemin, { methode: 'PATCH', corps }),
      ),
  );
  const etat = useSyncExternalStore(file.abonner, () => file.etat);

  useEffect(() => {
    window.addEventListener('online', file.reprendre);
    return () => {
      window.removeEventListener('online', file.reprendre);
      // En quittant l'écran, ce qui attend part tout de suite (et reste en file sinon)
      void file.toutEnvoyer().finally(() => file.arreter());
    };
  }, [file]);

  return { file, etat };
}
