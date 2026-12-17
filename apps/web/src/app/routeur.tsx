import { lazy } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { RouteProtegee } from '../features/auth/RouteProtegee.tsx';
import { Layout } from './Layout.tsx';

// Chaque page est chargée à la demande, pour un premier chargement léger
const Connexion = lazy(() => import('../features/auth/pages/Connexion.tsx'));
const ChangerMotDePasse = lazy(() => import('../features/auth/pages/ChangerMotDePasse.tsx'));
const Accueil = lazy(() => import('../features/accueil/pages/Accueil.tsx'));
const ListeProjets = lazy(() => import('../features/projets/pages/ListeProjets.tsx'));
const FicheProjet = lazy(() => import('../features/projets/pages/FicheProjet.tsx'));
const ImportProjets = lazy(() => import('../features/import-export/pages/ImportProjets.tsx'));
const Reunions = lazy(() => import('../features/reunions/pages/Reunions.tsx'));
const EcranReunion = lazy(() => import('../features/reunions/pages/EcranReunion.tsx'));
const Utilisateurs = lazy(() => import('../features/utilisateurs/pages/Utilisateurs.tsx'));
const MesActions = lazy(() => import('../features/actions/pages/MesActions.tsx'));
const CompteRendu = lazy(() => import('../features/comptes-rendus/pages/CompteRendu.tsx'));
const Notifications = lazy(() => import('../features/notifications/pages/Notifications.tsx'));
const Clients = lazy(() => import('../features/clients/pages/Clients.tsx'));
const Parametres = lazy(() => import('../features/parametres/pages/Parametres.tsx'));
const Alertes = lazy(() => import('../features/alertes/pages/Alertes.tsx'));

export const routes: RouteObject[] = [
  { path: '/connexion', element: <Connexion /> },
  {
    path: '/changer-mot-de-passe',
    element: (
      <RouteProtegee>
        <ChangerMotDePasse />
      </RouteProtegee>
    ),
  },
  {
    // Écran de réunion : plein écran, sans la navigation, toujours sombre
    path: '/reunions/:numero/seance',
    element: (
      <RouteProtegee>
        <EcranReunion />
      </RouteProtegee>
    ),
  },
  {
    element: (
      <RouteProtegee>
        <Layout />
      </RouteProtegee>
    ),
    children: [
      { index: true, element: <Accueil /> },
      { path: 'projets', element: <ListeProjets /> },
      { path: 'projets/:code', element: <FicheProjet /> },
      { path: 'reunions', element: <Reunions /> },
      { path: 'reunions/:numero/compte-rendu', element: <CompteRendu /> },
      { path: 'mes-actions', element: <MesActions /> },
      { path: 'alertes', element: <Alertes /> },
      { path: 'mot-de-passe', element: <ChangerMotDePasse /> },
      {
        path: 'administration/utilisateurs',
        element: (
          <RouteProtegee roles={['COORDINATEUR']}>
            <Utilisateurs />
          </RouteProtegee>
        ),
      },
      {
        path: 'administration/notifications',
        element: (
          <RouteProtegee roles={['COORDINATEUR']}>
            <Notifications />
          </RouteProtegee>
        ),
      },
      {
        path: 'administration/clients',
        element: (
          <RouteProtegee roles={['COORDINATEUR']}>
            <Clients />
          </RouteProtegee>
        ),
      },
      {
        path: 'administration/parametres',
        element: (
          <RouteProtegee roles={['COORDINATEUR']}>
            <Parametres />
          </RouteProtegee>
        ),
      },
      {
        path: 'administration',
        element: (
          <RouteProtegee roles={['COORDINATEUR']}>
            <ImportProjets />
          </RouteProtegee>
        ),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export const creerRouteur = () => createBrowserRouter(routes);
