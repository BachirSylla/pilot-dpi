import { NavLink } from 'react-router';
import { cn } from '../lib/utils.ts';

const ONGLETS = [
  { vers: '/administration/utilisateurs', libelle: 'Utilisateurs' },
  { vers: '/administration/clients', libelle: 'Clients' },
  { vers: '/administration/parametres', libelle: 'Paramètres' },
  { vers: '/administration', libelle: 'Import Excel' },
  { vers: '/administration/notifications', libelle: 'Notifications' },
] as const;

/** Titre et onglets de l'administration (docs/02-ecrans-et-parcours.md §9). */
export function EnTeteAdministration() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-2xl">Administration</h1>
      <nav aria-label="Administration" className="flex flex-wrap gap-1 border-b border-bordure">
        {ONGLETS.map((o) => (
          <NavLink
            key={o.vers}
            to={o.vers}
            end
            className={({ isActive }) =>
              cn(
                '-mb-px border-b-2 px-3 py-2 text-s font-medium whitespace-nowrap',
                isActive
                  ? 'border-accent text-texte'
                  : 'border-transparent text-texte-doux hover:text-texte',
              )
            }
          >
            {o.libelle}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
