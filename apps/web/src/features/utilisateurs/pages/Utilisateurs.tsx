import {
  LIBELLES_ROLE,
  LIBELLES_STATUT_PROJET,
  nomComplet,
  ROLES,
  type Role,
  type UtilisateurResume,
} from '@pilot-dpi/contrats';
import { KeyRound, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { EnTeteAdministration } from '../../../components/EnTeteAdministration.tsx';
import { EtatErreur, SqueletteListe } from '../../../components/Etats.tsx';
import { PlaqueCode } from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Select } from '../../../components/ui/select.tsx';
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
import { useMoi } from '../../auth/api.ts';
import { useUtilisateurs } from '../../projets/api.ts';
import { useDesactiverUtilisateur, useModifierUtilisateur, useResponsabilites } from '../api.ts';
import { NouveauCompte, ReinitialiserMotDePasse } from '../composants/PanneauxCompte.tsx';

/** Administration · Utilisateurs (docs/02-ecrans-et-parcours.md §9). */
export default function Utilisateurs() {
  const { data, isPending, isError, error, refetch } = useUtilisateurs();
  const { data: moi } = useMoi();
  const modifier = useModifierUtilisateur();
  const [aDesactiver, setADesactiver] = useState<UtilisateurResume | null>(null);
  const [aReinitialiser, setAReinitialiser] = useState<UtilisateurResume | null>(null);
  const [creation, setCreation] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <EnTeteAdministration />
      <div className="flex justify-end">
        <Button onClick={() => setCreation(true)}>
          <UserPlus aria-hidden /> Nouveau compte
        </Button>
      </div>
      {modifier.isError && <Alert variante="erreur">{messageErreur(modifier.error)}</Alert>}
      {isPending ? (
        <SqueletteListe lignes={6} />
      ) : isError ? (
        <EtatErreur erreur={error} reessayer={() => void refetch()} />
      ) : (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Dernière connexion</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((u) => {
                const soiMeme = u.id === moi?.id;
                return (
                  <TableRow key={u.id} className={u.actif ? undefined : 'text-texte-doux'}>
                    <TableCell className="font-medium">
                      {nomComplet(u)}
                      {!u.actif && <Badge className="ml-2">Désactivé</Badge>}
                    </TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      <Select
                        aria-label={`Rôle de ${nomComplet(u)}`}
                        value={u.role}
                        disabled={soiMeme || !u.actif || modifier.isPending}
                        onChange={(e) =>
                          modifier.mutate({ id: u.id, role: e.target.value as Role })
                        }
                        className="h-9 w-auto"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {LIBELLES_ROLE[r]}
                          </option>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell className="text-s text-texte-doux">
                      {u.derniereConnexion ? formaterRelatif(u.derniereConnexion) : 'Jamais'}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {u.actif && !soiMeme && (
                        <Button
                          taille="icone"
                          variante="fantome"
                          className="mr-1 align-middle"
                          aria-label={`Réinitialiser le mot de passe de ${nomComplet(u)}`}
                          title="Réinitialiser le mot de passe"
                          onClick={() => setAReinitialiser(u)}
                        >
                          <KeyRound aria-hidden />
                        </Button>
                      )}
                      {soiMeme ? null : u.actif ? (
                        <Button
                          taille="petite"
                          variante="contour"
                          onClick={() => setADesactiver(u)}
                        >
                          Désactiver
                        </Button>
                      ) : (
                        <Button
                          taille="petite"
                          variante="fantome"
                          disabled={modifier.isPending}
                          onClick={() => modifier.mutate({ id: u.id, actif: true })}
                        >
                          Réactiver
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
      {creation && <NouveauCompte ouvert onFermer={() => setCreation(false)} />}
      {aReinitialiser && (
        <ReinitialiserMotDePasse
          key={aReinitialiser.id}
          utilisateur={aReinitialiser}
          onFermer={() => setAReinitialiser(null)}
        />
      )}
      <Panneau
        ouvert={!!aDesactiver}
        onFermer={() => setADesactiver(null)}
        titre={aDesactiver ? `Désactiver ${nomComplet(aDesactiver)}` : 'Désactiver'}
        description="Le compte ne pourra plus se connecter. Réaffectez d’abord ce qu’il porte."
      >
        {aDesactiver && (
          <FormulaireDesactivation
            key={aDesactiver.id}
            utilisateur={aDesactiver}
            candidats={(data ?? []).filter((u) => u.actif && u.id !== aDesactiver.id)}
            onFermer={() => setADesactiver(null)}
          />
        )}
      </Panneau>
    </div>
  );
}

/**
 * RG-15 : avant de désactiver, montrer les projets (principal ou co) et les actions
 * ouvertes de la personne, et proposer un remplaçant pour chacun. Ce qui n'est pas
 * réaffecté reste à son nom ; un projet en cours dont elle était principal passe en
 * « responsable à désigner ».
 */
function FormulaireDesactivation({
  utilisateur,
  candidats,
  onFermer,
}: {
  utilisateur: UtilisateurResume;
  candidats: UtilisateurResume[];
  onFermer: () => void;
}) {
  const { data, isPending, isError, error } = useResponsabilites(utilisateur.id);
  const desactiver = useDesactiverUtilisateur();
  const [remplacants, setRemplacants] = useState<Record<string, string>>({});
  const [reaffectations, setReaffectations] = useState<Record<string, string>>({});

  if (isPending) return <SqueletteListe lignes={3} />;
  if (isError) return <Alert variante="erreur">{messageErreur(error)}</Alert>;

  // Une action d'un projet suit par défaut le remplaçant choisi pour ce projet
  const responsableAction = (id: string, code: string | undefined) =>
    reaffectations[id] ?? (code ? remplacants[code] : undefined) ?? '';
  const principalSansRemplacant = data.projets.filter(
    (p) => p.principal && p.statut !== 'TERMINE' && !remplacants[p.code],
  );
  const membres = candidats.filter(
    (c) => c.role === 'MEMBRE' && Object.values(remplacants).includes(c.id),
  );

  const confirmer = () =>
    desactiver.mutate(
      {
        id: utilisateur.id,
        projets: Object.entries(remplacants)
          .filter(([, id]) => id)
          .map(([code, remplacantId]) => ({ code, remplacantId })),
        actions: data.actions
          .map((a) => ({ id: a.id, responsableId: responsableAction(a.id, a.projet?.code) }))
          .filter((a) => a.responsableId),
      },
      { onSuccess: onFermer },
    );

  const choix = (valeur: string, changer: (v: string) => void, libelle: string, vide: string) => (
    <Select
      aria-label={libelle}
      value={valeur}
      onChange={(e) => changer(e.target.value)}
      className="h-9 w-full sm:w-56"
    >
      <option value="">{vide}</option>
      {candidats.map((c) => (
        <option key={c.id} value={c.id}>
          {nomComplet(c)}
          {c.role === 'MEMBRE' ? ' (membre)' : ''}
        </option>
      ))}
    </Select>
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <h3 className="etiquette">Projets · {data.projets.length}</h3>
        {data.projets.length === 0 && (
          <p className="text-s text-texte-doux">Responsable d’aucun projet.</p>
        )}
        {data.projets.map((p) => (
          <div key={p.code} className="flex flex-wrap items-center gap-2 py-1">
            <PlaqueCode code={p.code} />
            <span className="min-w-40 flex-1 text-s">
              {p.nom}
              <span className="block text-xs text-texte-doux">
                {p.principal ? 'Principal' : 'Co-responsable'} · {LIBELLES_STATUT_PROJET[p.statut]}
              </span>
            </span>
            {choix(
              remplacants[p.code] ?? '',
              (v) => setRemplacants((r) => ({ ...r, [p.code]: v })),
              `Remplaçant sur ${p.code}`,
              p.principal ? 'Responsable à désigner' : 'Retirer seulement',
            )}
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="etiquette">Actions ouvertes · {data.actions.length}</h3>
        {data.actions.length === 0 && (
          <p className="text-s text-texte-doux">Aucune action ouverte.</p>
        )}
        {data.actions.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-2 py-1">
            <span className="min-w-40 flex-1 text-s">
              {a.libelle}
              <span className="block text-xs text-texte-doux">
                {a.projet ? `${a.projet.code} · ` : ''}échéance {formaterDateCourte(a.echeance)}
              </span>
            </span>
            {choix(
              responsableAction(a.id, a.projet?.code),
              (v) => setReaffectations((r) => ({ ...r, [a.id]: v })),
              `Nouveau responsable de « ${a.libelle} »`,
              'Laisser à son nom',
            )}
          </div>
        ))}
      </section>

      {membres.length > 0 && (
        <Alert variante="attention">
          {membres.map((m) => nomComplet(m)).join(', ')}{' '}
          {membres.length > 1 ? 'deviendront responsables' : 'deviendra responsable'}.
        </Alert>
      )}
      {principalSansRemplacant.length > 0 && (
        <Alert variante="info">
          Sans remplaçant, {principalSansRemplacant.map((p) => p.code).join(', ')} apparaîtra en «
          responsable à désigner ».
        </Alert>
      )}
      {desactiver.isError && <Alert variante="erreur">{messageErreur(desactiver.error)}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variante="contour" onClick={onFermer}>
          Annuler
        </Button>
        <Button onClick={confirmer} disabled={desactiver.isPending}>
          Désactiver le compte
        </Button>
      </div>
    </div>
  );
}
