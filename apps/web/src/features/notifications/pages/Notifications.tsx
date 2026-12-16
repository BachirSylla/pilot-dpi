import {
  LIBELLES_STATUT_NOTIFICATION,
  LIBELLES_TYPE_NOTIFICATION,
  nomComplet,
  type NotificationResume,
  STATUTS_NOTIFICATION,
  type StatutNotification,
} from '@pilot-dpi/contrats';
import { RotateCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { EnTeteAdministration } from '../../../components/EnTeteAdministration.tsx';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { formaterDateCourte, formaterRelatif } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useFileNotifications, useReessayerNotification } from '../api.ts';

const VARIANTE: Record<StatutNotification, 'neutre' | 'vert' | 'rouge'> = {
  EN_ATTENTE: 'neutre',
  ENVOYEE: 'vert',
  ECHEC: 'rouge',
};

/**
 * Administration · Notifications (F8) : la file d'envoi, ses échecs et « Réessayer ».
 * Les échecs viennent en premier : c'est ce que le coordinateur vient chercher ici.
 */
export default function Notifications() {
  const [statut, setStatut] = useState<StatutNotification | undefined>(undefined);
  const file = useFileNotifications(statut);
  const reessayer = useReessayerNotification();
  const compteurs = file.data?.compteurs;

  return (
    <div className="flex flex-col gap-6">
      <EnTeteAdministration />
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filtrer par statut"
      >
        <Filtre actif={statut === undefined} onClick={() => setStatut(undefined)}>
          Toutes
        </Filtre>
        {(['ECHEC', 'EN_ATTENTE', 'ENVOYEE'] as const).map((s) => (
          <Filtre key={s} actif={statut === s} onClick={() => setStatut(s)}>
            {s === 'ECHEC' ? 'Échecs' : LIBELLES_STATUT_NOTIFICATION[s]}
            {compteurs && <span className="chiffres">{compteurs[s]}</span>}
          </Filtre>
        ))}
      </div>

      {compteurs && compteurs.ECHEC > 0 && statut !== 'ECHEC' && (
        <Alert variante="erreur">
          {compteurs.ECHEC} notification{compteurs.ECHEC > 1 ? 's' : ''} en échec après trois
          tentatives. Vérifiez l’adresse ou le serveur d’e-mail, puis réessayez.
        </Alert>
      )}
      {reessayer.isError && <Alert variante="erreur">{messageErreur(reessayer.error)}</Alert>}

      {file.isPending && <SqueletteListe />}
      {file.isError && <EtatErreur erreur={file.error} reessayer={() => void file.refetch()} />}
      {file.data && file.data.notifications.length === 0 && (
        <EtatVide titre="Aucune notification">
          Invitations, rappels, relances et comptes rendus apparaîtront ici.
        </EtatVide>
      )}
      {file.data && file.data.notifications.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Message</TableHead>
              <TableHead>Destinataire</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Quand</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {trier(file.data.notifications).map((n) => (
              <TableRow key={n.id}>
                <TableCell className="max-w-md">
                  <div className="flex flex-col gap-0.5">
                    <span className="etiquette">{LIBELLES_TYPE_NOTIFICATION[n.type]}</span>
                    <span className="text-s">{n.sujet}</span>
                    {n.erreur && n.statut !== 'ENVOYEE' && (
                      <span className="text-xs text-meteo-rouge-texte">{n.erreur}</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span>{nomComplet(n.destinataire)}</span>
                    <span className="text-xs text-texte-doux">{n.destinataire.email}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <Badge variante={VARIANTE[n.statut]}>
                      {LIBELLES_STATUT_NOTIFICATION[n.statut]}
                    </Badge>
                    {n.tentatives > 0 && n.statut !== 'ENVOYEE' && (
                      <span className="chiffres text-xs text-texte-doux">
                        {n.tentatives} / 3 tentatives
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-s whitespace-nowrap text-texte-doux">
                  {n.envoyeeAt
                    ? `envoyée ${formaterRelatif(n.envoyeeAt)}`
                    : n.statut === 'EN_ATTENTE'
                      ? `prévue ${formaterDateCourte(n.planifieeAt)}`
                      : `créée ${formaterRelatif(n.createdAt)}`}
                </TableCell>
                <TableCell className="text-right">
                  {n.statut === 'ECHEC' && (
                    <Button
                      variante="secondaire"
                      taille="petite"
                      disabled={reessayer.isPending}
                      onClick={() => reessayer.mutate(n.id)}
                    >
                      <RotateCw aria-hidden /> Réessayer
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

const RANG: Record<StatutNotification, number> = Object.fromEntries(
  STATUTS_NOTIFICATION.map((s) => [s, s === 'ECHEC' ? 0 : s === 'EN_ATTENTE' ? 1 : 2]),
) as Record<StatutNotification, number>;

/** Échecs d'abord, puis en attente, puis envoyées ; les plus récentes en premier. */
function trier(liste: NotificationResume[]): NotificationResume[] {
  return [...liste].sort(
    (a, b) => RANG[a.statut] - RANG[b.statut] || b.createdAt.localeCompare(a.createdAt),
  );
}

function Filtre({
  actif,
  onClick,
  children,
}: {
  actif: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
        actif ? 'bg-texte text-surface' : 'bg-surface-2 text-texte hover:bg-bordure',
      )}
    >
      {children}
    </button>
  );
}
