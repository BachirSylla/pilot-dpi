import type { Role } from '@pilot-dpi/contrats';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { EtatErreur, SqueletteListe } from '../../components/Etats.tsx';
import { useMoi } from './api.ts';

/** Exige une session ; redirige vers la connexion ou le changement de mot de passe. */
export function RouteProtegee({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { data: moi, isPending, isError, error, refetch } = useMoi();
  const { pathname } = useLocation();

  if (isPending) return <SqueletteListe lignes={3} />;
  if (isError) return <EtatErreur erreur={error} reessayer={() => void refetch()} />;
  if (!moi) return <Navigate to="/connexion" state={{ depuis: pathname }} replace />;
  if (moi.doitChangerMotDePasse && pathname !== '/changer-mot-de-passe') {
    return <Navigate to="/changer-mot-de-passe" replace />;
  }
  if (roles && !roles.includes(moi.role)) return <Navigate to="/" replace />;
  return children;
}
