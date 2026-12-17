import { zodResolver } from '@hookform/resolvers/zod';
import { type ClientResume, type CreerClient, CreerClientSchema } from '@pilot-dpi/contrats';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type FieldPath, useForm } from 'react-hook-form';
import { Champ } from '../../../components/Champ.tsx';
import { EnTeteAdministration } from '../../../components/EnTeteAdministration.tsx';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table.tsx';
import { erreursParChamp, messageErreur } from '../../../lib/api.ts';
import { useClients } from '../../projets/api.ts';
import { useCreerClient, useModifierClient } from '../api.ts';

/**
 * Administration · Clients (docs/02-ecrans-et-parcours.md §9) : liste, création,
 * correction. Un client n'est jamais supprimé : désactivé, il n'est plus proposé
 * pour un nouveau projet mais reste sur les projets existants.
 */
export default function Clients() {
  const { data, isPending, isError, error, refetch } = useClients();
  const modifier = useModifierClient();
  // null : fermé ; 'nouveau' : création ; un client : correction
  const [edite, setEdite] = useState<ClientResume | 'nouveau' | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <EnTeteAdministration />
      <div className="flex justify-end">
        <Button onClick={() => setEdite('nouveau')}>
          <Plus aria-hidden /> Nouveau client
        </Button>
      </div>
      {modifier.isError && <Alert variante="erreur">{messageErreur(modifier.error)}</Alert>}
      {isPending ? (
        <SqueletteListe lignes={6} />
      ) : isError ? (
        <EtatErreur erreur={error} reessayer={() => void refetch()} />
      ) : data.length === 0 ? (
        <EtatVide titre="Aucun client">Ajoutez le premier client des projets.</EtatVide>
      ) : (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>Sigle</TableHead>
                <TableHead>Secteur</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => (
                <TableRow key={c.id} className={c.actif ? undefined : 'text-texte-doux'}>
                  <TableCell className="font-medium">
                    {c.nom}
                    {!c.actif && <Badge className="ml-2">Désactivé</Badge>}
                  </TableCell>
                  <TableCell>{c.sigle || '—'}</TableCell>
                  <TableCell>{c.secteur || '—'}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button
                      taille="petite"
                      variante="fantome"
                      className="mr-2"
                      onClick={() => setEdite(c)}
                    >
                      Modifier
                    </Button>
                    <Button
                      taille="petite"
                      variante={c.actif ? 'contour' : 'fantome'}
                      disabled={modifier.isPending}
                      onClick={() => modifier.mutate({ id: c.id, actif: !c.actif })}
                    >
                      {c.actif ? 'Désactiver' : 'Réactiver'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <FormulaireClient edite={edite} onFermer={() => setEdite(null)} />
    </div>
  );
}

function FormulaireClient({
  edite,
  onFermer,
}: {
  edite: ClientResume | 'nouveau' | null;
  onFermer: () => void;
}) {
  const creer = useCreerClient();
  const modifier = useModifierClient();
  const existant = edite && edite !== 'nouveau' ? edite : null;
  const mutation = existant ? modifier : creer;
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreerClient>({ resolver: zodResolver(CreerClientSchema) });

  useEffect(() => {
    if (edite) {
      reset({
        nom: existant?.nom ?? '',
        sigle: existant?.sigle ?? '',
        secteur: existant?.secteur ?? '',
      });
      creer.reset();
      modifier.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seulement à l'ouverture
  }, [edite]);

  const surErreur = (erreur: unknown) => {
    for (const [champ, message] of Object.entries(erreursParChamp(erreur))) {
      setError(champ as FieldPath<CreerClient>, { message });
    }
  };
  const enregistrer = handleSubmit((donnees) => {
    if (existant) {
      modifier.mutate({ id: existant.id, ...donnees }, { onSuccess: onFermer, onError: surErreur });
    } else {
      creer.mutate(
        {
          nom: donnees.nom,
          sigle: donnees.sigle || undefined,
          secteur: donnees.secteur || undefined,
        },
        { onSuccess: onFermer, onError: surErreur },
      );
    }
  });

  return (
    <Panneau
      ouvert={!!edite}
      onFermer={onFermer}
      titre={existant ? `Modifier ${existant.nom}` : 'Nouveau client'}
      pied={
        <>
          <Button variante="contour" onClick={onFermer}>
            Annuler
          </Button>
          <Button type="submit" form="form-client" disabled={mutation.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="form-client" onSubmit={enregistrer} noValidate className="flex flex-col gap-4">
        {mutation.isError && <Alert variante="erreur">{messageErreur(mutation.error)}</Alert>}
        <Champ id="cl-nom" libelle="Nom" erreur={errors.nom?.message}>
          <Input id="cl-nom" aria-invalid={!!errors.nom} {...register('nom')} />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ id="cl-sigle" libelle="Sigle (facultatif)" erreur={errors.sigle?.message}>
            <Input id="cl-sigle" {...register('sigle')} />
          </Champ>
          <Champ id="cl-secteur" libelle="Secteur (facultatif)" erreur={errors.secteur?.message}>
            <Input id="cl-secteur" {...register('secteur')} />
          </Champ>
        </div>
      </form>
    </Panneau>
  );
}
