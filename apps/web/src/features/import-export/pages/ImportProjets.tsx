import {
  type ApercuImport,
  type DecisionsImport,
  DecisionsImportSchema,
  LIBELLES_METEO,
  LIBELLES_STATUT_PROJET,
  type ResultatImport,
} from '@pilot-dpi/contrats';
import { CircleCheck, FileSpreadsheet, Info, Upload } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PlaqueCode } from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button, variantesBouton } from '../../../components/ui/button.tsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Label } from '../../../components/ui/label.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table.tsx';
import { messageErreur } from '../../../lib/api.ts';
import { formaterPourcent } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { useApercuImport, useConfirmerImport } from '../api.ts';
import { AnomaliesLigne } from '../composants/AnomaliesLigne.tsx';
import { type ChoixResponsable, DecisionResponsable } from '../composants/DecisionResponsable.tsx';

/** Import du fichier Excel (F10) : téléversement, aperçu, puis confirmation. */
export default function ImportProjets() {
  const [fichier, setFichier] = useState<File | null>(null);
  const [choix, setChoix] = useState<Record<string, ChoixResponsable>>({});
  const apercu = useApercuImport();
  const confirmer = useConfirmerImport();

  const analyser = (e: FormEvent) => {
    e.preventDefault();
    if (!fichier) return;
    confirmer.reset();
    setChoix({});
    apercu.mutate(fichier);
  };

  const decisions = useMemo(
    () => DecisionsImportSchema.safeParse({ responsables: choix }),
    [choix],
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl">Administration</h1>
        <p className="text-s text-texte-doux">
          Import du fichier Excel « Récapitulatif des projets ». Utilisateurs, clients et paramètres
          s’administreront ici dans une prochaine étape.
        </p>
      </div>

      {confirmer.data ? (
        <Resultat resultat={confirmer.data} />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Importer les projets</CardTitle>
              <CardDescription>
                Rien n’est enregistré avant votre confirmation : vous verrez d’abord un aperçu des
                projets et des corrections.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={analyser} className="flex flex-wrap items-end gap-3">
                <div className="flex min-w-64 flex-1 flex-col gap-1.5">
                  <Label htmlFor="fichier">Fichier Excel (.xlsx)</Label>
                  <Input
                    id="fichier"
                    type="file"
                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    onChange={(e) => {
                      setFichier(e.target.files?.[0] ?? null);
                      apercu.reset();
                    }}
                  />
                </div>
                <Button type="submit" disabled={!fichier || apercu.isPending}>
                  <FileSpreadsheet aria-hidden />
                  {apercu.isPending ? 'Analyse…' : 'Analyser le fichier'}
                </Button>
              </form>
              {apercu.isError && (
                <Alert variante="erreur" className="mt-3">
                  {messageErreur(apercu.error)}
                </Alert>
              )}
            </CardContent>
          </Card>

          {apercu.data && fichier && (
            <Apercu
              apercu={apercu.data}
              choix={choix}
              setChoix={setChoix}
              erreurDecisions={
                decisions.success
                  ? null
                  : 'Complétez les choix des responsables (utilisateur ou adresse e-mail).'
              }
              enCours={confirmer.isPending}
              erreur={confirmer.isError ? messageErreur(confirmer.error) : null}
              onConfirmer={() =>
                decisions.success &&
                confirmer.mutate({ fichier, decisions: decisions.data as DecisionsImport })
              }
            />
          )}
        </>
      )}
    </div>
  );
}

function Chiffre({
  valeur,
  libelle,
  attention,
}: {
  valeur: number;
  libelle: string;
  attention?: boolean;
}) {
  return (
    <div className="flex flex-col rounded-m bg-surface-2 p-3">
      <span
        className={cn(
          'chiffres text-xl font-semibold',
          attention && valeur > 0 && 'text-meteo-orange-texte',
        )}
      >
        {valeur}
      </span>
      <span className="text-xs text-texte-doux">{libelle}</span>
    </div>
  );
}

function Apercu({
  apercu,
  choix,
  setChoix,
  erreurDecisions,
  enCours,
  erreur,
  onConfirmer,
}: {
  apercu: ApercuImport;
  choix: Record<string, ChoixResponsable>;
  setChoix: (c: Record<string, ChoixResponsable>) => void;
  erreurDecisions: string | null;
  enCours: boolean;
  erreur: string | null;
  onConfirmer: () => void;
}) {
  const { resume } = apercu;
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Aperçu</CardTitle>
          <CardDescription>
            Feuille « {apercu.feuille} », en-tête trouvé ligne {apercu.ligneEntete}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Chiffre valeur={resume.lignesLues} libelle="lignes lues" />
            <Chiffre valeur={resume.projetsACreer} libelle="projets à créer" />
            <Chiffre valeur={resume.lignesIgnorees} libelle="lignes ignorées" attention />
            <Chiffre valeur={resume.responsablesReconnus} libelle="responsables reconnus" />
            <Chiffre
              valeur={resume.responsablesInconnus}
              libelle="responsables à rattacher"
              attention
            />
            <Chiffre valeur={resume.fichesACompleter} libelle="fiches à compléter" attention />
          </div>
          {apercu.anomaliesGenerales.length > 0 && (
            <Alert variante="info">
              <Info aria-hidden />
              <ul className="flex flex-col gap-1">
                {apercu.anomaliesGenerales.map((a) => (
                  <li key={a.code}>{a.message}</li>
                ))}
              </ul>
            </Alert>
          )}
        </CardContent>
      </Card>

      {apercu.responsablesInconnus.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Responsables à rattacher</CardTitle>
            <CardDescription>
              Ces noms ne correspondent à aucun utilisateur. Associez-les à un compte existant,
              créez leur compte, ou laissez les projets sans responsable pour l’instant.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {apercu.responsablesInconnus.map((inconnu) => (
              <DecisionResponsable
                key={inconnu.cle}
                inconnu={inconnu}
                choix={choix[inconnu.cle] ?? { type: 'IGNORER' }}
                onChange={(c) => setChoix({ ...choix, [inconnu.cle]: c })}
              />
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <tr>
              <TableHead>Ligne</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Projet</TableHead>
              <TableHead>Responsable(s)</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Météo</TableHead>
              <TableHead>Avancement</TableHead>
              <TableHead>Anomalies</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {apercu.lignes.map((l) => (
              <TableRow key={l.ligne} className={cn(l.dejaPresent && 'opacity-60')}>
                <TableCell className="text-texte-doux">{l.ligne}</TableCell>
                <TableCell>{l.codePropose ? <PlaqueCode code={l.codePropose} /> : '—'}</TableCell>
                <TableCell className="font-medium">{l.nom}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {l.responsables.length === 0 && <span className="text-texte-doux">—</span>}
                    {l.responsables.map((r) => (
                      <Badge
                        key={r.cle}
                        variante={r.utilisateur ? 'neutre' : 'accent'}
                        title={r.utilisateur ? 'Reconnu' : 'À rattacher'}
                      >
                        {r.texte}
                        {r.principal && l.responsables.length > 1 ? ' (principal)' : ''}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {LIBELLES_STATUT_PROJET[l.statut]}
                </TableCell>
                <TableCell>{l.meteo ? LIBELLES_METEO[l.meteo] : '—'}</TableCell>
                <TableCell className="chiffres">{formaterPourcent(l.avancement)}</TableCell>
                <TableCell className="min-w-72">
                  <AnomaliesLigne anomalies={l.anomalies} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <div className="sticky bottom-16 flex flex-wrap items-center justify-end gap-3 rounded-l border border-bordure bg-surface p-3 md:bottom-4">
        {(erreur ?? erreurDecisions) && (
          <p role="alert" className="text-s text-meteo-rouge-texte">
            {erreur ?? erreurDecisions}
          </p>
        )}
        <Button
          onClick={onConfirmer}
          disabled={enCours || !!erreurDecisions || resume.projetsACreer === 0}
        >
          <Upload aria-hidden />
          {enCours
            ? 'Import en cours…'
            : `Importer ${resume.projetsACreer} projet${resume.projetsACreer > 1 ? 's' : ''}`}
        </Button>
      </div>
    </>
  );
}

function Resultat({ resultat }: { resultat: ResultatImport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CircleCheck className="size-5 text-meteo-vert-texte" aria-hidden />
          {resultat.projetsCrees} projet{resultat.projetsCrees > 1 ? 's' : ''} importé
          {resultat.projetsCrees > 1 ? 's' : ''}
        </CardTitle>
        <CardDescription>
          {resultat.premierCode && `Codes ${resultat.premierCode} à ${resultat.dernierCode}. `}
          {resultat.lignesIgnorees > 0 && `${resultat.lignesIgnorees} ligne(s) ignorée(s). `}
          {resultat.fichesACompleter} fiche{resultat.fichesACompleter > 1 ? 's' : ''} à compléter.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {resultat.utilisateursCrees.length > 0 && (
          <Alert variante="attention">
            <Info aria-hidden />
            <div className="flex flex-col gap-2">
              <p className="font-medium">
                Comptes créés : transmettez ces mots de passe temporaires (ils ne seront plus
                affichés).
              </p>
              <ul className="flex flex-col gap-1">
                {resultat.utilisateursCrees.map((u) => (
                  <li key={u.email}>
                    {u.prenom} {u.nom.toUpperCase()} · {u.email} ·{' '}
                    <code className="rounded-s bg-surface px-1 chiffres">
                      {u.motDePasseTemporaire}
                    </code>
                  </li>
                ))}
              </ul>
            </div>
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Link to="/projets?aCompleter=true" className={variantesBouton()}>
            Voir les fiches à compléter
          </Link>
          <Link to="/projets" className={variantesBouton({ variante: 'contour' })}>
            Tous les projets
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
