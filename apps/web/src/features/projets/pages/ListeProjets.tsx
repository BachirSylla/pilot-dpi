import {
  LIBELLES_METEO,
  LIBELLES_STATUT_PROJET,
  METEOS,
  nomComplet,
  type ProjetResume,
  STATUTS_PROJET,
  type TriProjets,
} from '@pilot-dpi/contrats';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import {
  BarreAvancement,
  ChangementMeteo,
  Delta,
  PictoMeteo,
  PlaqueCode,
} from '../../../components/signature/index.ts';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button, variantesBouton } from '../../../components/ui/button.tsx';
import { Card } from '../../../components/ui/card.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Select } from '../../../components/ui/select.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table.tsx';
import { formaterDate, formaterMontant, formaterRelatif } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { usePeut } from '../../auth/usePeut.ts';
import { urlExport, useClients, useProjets, useUtilisateurs } from '../api.ts';
import { NouveauProjet } from '../composants/NouveauProjet.tsx';
import { BadgeStatut, IndicateurFiche } from '../composants/Badges.tsx';
import { ecartJours } from '../mouvement.ts';

const TAILLE_PAGE = 50;

function Puce({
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

/** En-tête de colonne triable : un clic trie, un second inverse le sens. */
function EnteteTri({
  colonne,
  tri,
  onTrier,
  children,
}: {
  colonne: TriProjets;
  tri: string;
  onTrier: (tri: string) => void;
  children: string;
}) {
  const [champ, sens] = tri.split(':');
  const actif = champ === colonne;
  const Icone = !actif ? ArrowUpDown : sens === 'asc' ? ArrowUp : ArrowDown;
  return (
    <TableHead aria-sort={actif ? (sens === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        className="inline-flex items-center gap-1 tracking-capitales uppercase hover:text-texte"
        onClick={() => onTrier(`${colonne}:${actif && sens === 'asc' ? 'desc' : 'asc'}`)}
      >
        {children}
        <Icone className="size-3" aria-hidden />
      </button>
    </TableHead>
  );
}

/** Fin prévue repoussée (+31 j) ou avancée depuis la dernière réunion. */
function GlissementFin({ projet }: { projet: ProjetResume }) {
  const ecart = ecartJours(projet.depuisDerniereReunion?.dateFinPrevue, projet.dateFinPrevue);
  return ecart ? <Delta valeur={ecart} unite="jours" className="ml-2" /> : null;
}

/** Liste des projets (F1). Les filtres vivent dans l'URL, pour partager un lien. */
export default function ListeProjets() {
  const [params, setParams] = useSearchParams();
  const voirBudget = usePeut('voirBudget');
  const importer = usePeut('importerProjets');
  const creer = usePeut('creerProjet');
  const [creation, setCreation] = useState(false);
  const naviguer = useNavigate();
  const { data: utilisateurs } = useUtilisateurs();
  const { data: clients } = useClients();

  const lire = (cle: string) => params.get(cle) ?? undefined;
  const liste = (cle: string) => (params.get(cle) ?? '').split(',').filter(Boolean);
  const tri = params.get('tri') ?? 'code:asc';
  const page = Number(params.get('page') ?? 1);

  const [recherche, setRecherche] = useState(lire('recherche') ?? '');
  const projets = useProjets({
    recherche: lire('recherche'),
    statut: lire('statut'),
    meteo: lire('meteo'),
    responsableId: lire('responsableId'),
    clientId: lire('clientId'),
    aCompleter: lire('aCompleter'),
    tri,
    page,
    taille: TAILLE_PAGE,
  });

  const modifier = (changements: Record<string, string | undefined>) => {
    const suivants = new URLSearchParams(params);
    for (const [cle, valeur] of Object.entries(changements)) {
      if (valeur) suivants.set(cle, valeur);
      else suivants.delete(cle);
    }
    if (!('page' in changements)) suivants.delete('page');
    setParams(suivants, { replace: true });
  };

  // Recherche avec anti-rebond
  useEffect(() => {
    const minuteur = setTimeout(() => {
      if ((params.get('recherche') ?? '') !== recherche.trim()) {
        modifier({ recherche: recherche.trim() || undefined });
      }
    }, 300);
    return () => clearTimeout(minuteur);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la saisie déclenche la recherche
  }, [recherche]);

  const basculer = (cle: string, valeur: string) => {
    const actuelles = liste(cle);
    const suivantes = actuelles.includes(valeur)
      ? actuelles.filter((v) => v !== valeur)
      : [...actuelles, valeur];
    modifier({ [cle]: suivantes.join(',') || undefined });
  };

  const filtresActifs = [
    'recherche',
    'statut',
    'meteo',
    'responsableId',
    'clientId',
    'aCompleter',
  ].some((c) => params.has(c));

  const resultat = projets.data;
  const responsablesTexte = (p: ProjetResume) =>
    p.responsables.length ? p.responsables.map(nomComplet).join(', ') : '—';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl">Projets</h1>
          {resultat && (
            <p className="text-s text-texte-doux">
              {resultat.total} projet{resultat.total > 1 ? 's' : ''}
              {filtresActifs ? ' correspondant aux filtres' : ''}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Export Excel (F10) : les filtres de la liste, au format du fichier actuel */}
          <a
            href={urlExport(params)}
            download
            className={variantesBouton({ variante: 'contour' })}
            title="Liste filtrée, au format du fichier « Récapitulatif des projets »"
          >
            <Download aria-hidden /> Exporter
          </a>
          {importer && (
            <Link to="/administration" className={variantesBouton({ variante: 'contour' })}>
              <Upload aria-hidden /> Importer
            </Link>
          )}
          {creer && (
            <Button onClick={() => setCreation(true)}>
              <Plus aria-hidden /> Nouveau projet
            </Button>
          )}
        </div>
      </div>

      {/* Filtres */}
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute top-3.5 left-3 size-4 text-texte-doux" aria-hidden />
            <Input
              type="search"
              placeholder="Chercher par nom ou par code"
              aria-label="Chercher un projet"
              className="pl-9"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
          </div>
          <Select
            aria-label="Filtrer par responsable"
            value={lire('responsableId') ?? ''}
            onChange={(e) => modifier({ responsableId: e.target.value || undefined })}
          >
            <option value="">Tous les responsables</option>
            {utilisateurs
              ?.filter((u) => u.actif)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {nomComplet(u)}
                </option>
              ))}
          </Select>
          <Select
            aria-label="Filtrer par client"
            value={lire('clientId') ?? ''}
            onChange={(e) => modifier({ clientId: e.target.value || undefined })}
          >
            <option value="">Tous les clients</option>
            {clients?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Select>
        </div>
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filtres rapides"
        >
          {STATUTS_PROJET.map((s) => (
            <Puce key={s} actif={liste('statut').includes(s)} onClick={() => basculer('statut', s)}>
              {LIBELLES_STATUT_PROJET[s]}
            </Puce>
          ))}
          <span className="mx-1 h-5 w-px bg-bordure" aria-hidden />
          {METEOS.map((m) => (
            <Puce key={m} actif={liste('meteo').includes(m)} onClick={() => basculer('meteo', m)}>
              <PictoMeteo meteo={m} decoratif />
              {LIBELLES_METEO[m]}
            </Puce>
          ))}
          <span className="mx-1 h-5 w-px bg-bordure" aria-hidden />
          <Puce
            actif={params.get('aCompleter') === 'true'}
            onClick={() =>
              modifier({ aCompleter: params.get('aCompleter') === 'true' ? undefined : 'true' })
            }
          >
            Fiches à compléter
          </Puce>
          {filtresActifs && (
            <Button
              variante="discret"
              taille="petite"
              onClick={() => {
                setRecherche('');
                setParams(params.has('tri') ? { tri } : {}, { replace: true });
              }}
            >
              <X aria-hidden /> Effacer les filtres
            </Button>
          )}
        </div>
      </Card>

      {projets.isPending ? (
        <SqueletteListe />
      ) : projets.isError ? (
        <EtatErreur erreur={projets.error} reessayer={() => void projets.refetch()} />
      ) : resultat && resultat.total === 0 ? (
        <EtatVide
          titre={
            filtresActifs ? 'Aucun projet ne correspond aux filtres' : 'Aucun projet pour le moment'
          }
        >
          {!filtresActifs && importer && (
            <Link to="/administration" className={variantesBouton({ variante: 'lien' })}>
              Importer le fichier Excel des projets
            </Link>
          )}
        </EtatVide>
      ) : (
        resultat && (
          <>
            {/* Tableau (ordinateur) */}
            <Card className="hidden md:block">
              <Table>
                <TableHeader>
                  <tr>
                    <EnteteTri colonne="code" tri={tri} onTrier={(t) => modifier({ tri: t })}>
                      Code
                    </EnteteTri>
                    <EnteteTri colonne="nom" tri={tri} onTrier={(t) => modifier({ tri: t })}>
                      Projet
                    </EnteteTri>
                    <TableHead>Responsable(s)</TableHead>
                    <TableHead>Statut</TableHead>
                    <EnteteTri colonne="meteo" tri={tri} onTrier={(t) => modifier({ tri: t })}>
                      Météo
                    </EnteteTri>
                    <EnteteTri colonne="avancement" tri={tri} onTrier={(t) => modifier({ tri: t })}>
                      Avancement
                    </EnteteTri>
                    <EnteteTri
                      colonne="dateFinPrevue"
                      tri={tri}
                      onTrier={(t) => modifier({ tri: t })}
                    >
                      Fin prévue
                    </EnteteTri>
                    <EnteteTri
                      colonne="derniereMiseAJour"
                      tri={tri}
                      onTrier={(t) => modifier({ tri: t })}
                    >
                      Mise à jour
                    </EnteteTri>
                    <TableHead>Fiche</TableHead>
                    {voirBudget && <TableHead className="text-right">Budget prévu</TableHead>}
                  </tr>
                </TableHeader>
                <TableBody>
                  {resultat.elements.map((p) => (
                    <TableRow
                      key={p.id}
                      className="cursor-pointer"
                      onClick={() => naviguer(`/projets/${p.code}`)}
                    >
                      <TableCell>
                        <PlaqueCode code={p.code} />
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`/projets/${p.code}`}
                          className="inline-block min-w-44 font-semibold hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {p.nom}
                        </Link>
                        {p.nouveau && (
                          <Badge variante="nouveau" className="ml-2">
                            Nouveau
                          </Badge>
                        )}
                        {p.client && <p className="text-xs text-texte-doux">{p.client.nom}</p>}
                      </TableCell>
                      <TableCell className="text-s">{responsablesTexte(p)}</TableCell>
                      <TableCell>
                        <BadgeStatut statut={p.statut} />
                      </TableCell>
                      <TableCell>
                        <ChangementMeteo
                          avant={p.depuisDerniereReunion?.meteo ?? null}
                          apres={p.meteo}
                        />
                      </TableCell>
                      <TableCell>
                        <BarreAvancement
                          disposition="ligne"
                          valeur={p.avancement}
                          ancienne={p.depuisDerniereReunion?.avancement ?? null}
                        />
                      </TableCell>
                      <TableCell className="chiffres text-xs whitespace-nowrap">
                        {formaterDate(p.dateFinPrevue)}
                        <GlissementFin projet={p} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-texte-doux">
                        {formaterRelatif(p.derniereMiseAJour)}
                      </TableCell>
                      <TableCell>
                        <IndicateurFiche anomalies={p.anomalies} ficheAJour={p.ficheAJour} />
                      </TableCell>
                      {voirBudget && (
                        <TableCell className="text-right whitespace-nowrap">
                          {formaterMontant(p.budgetPrevu)}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>

            {/* Cartes (mobile) */}
            <ul className="flex flex-col gap-2 md:hidden">
              {resultat.elements.map((p) => (
                <li key={p.id}>
                  <Link to={`/projets/${p.code}`}>
                    <Card className="flex flex-col gap-3 p-4">
                      <div className="flex items-start gap-2">
                        <PictoMeteo meteo={p.meteo} className="mt-1" />
                        <PlaqueCode code={p.code} />
                        <p className="min-w-0 flex-1 font-semibold">
                          {p.nom}
                          {p.nouveau && (
                            <Badge variante="nouveau" className="ml-2">
                              Nouveau
                            </Badge>
                          )}
                        </p>
                      </div>
                      <BarreAvancement
                        disposition="ligne"
                        valeur={p.avancement}
                        ancienne={p.depuisDerniereReunion?.avancement ?? null}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs text-texte-doux">
                        <BadgeStatut statut={p.statut} />
                        <span>{responsablesTexte(p)}</span>
                        <IndicateurFiche anomalies={p.anomalies} ficheAJour={p.ficheAJour} />
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>

            {resultat.total > TAILLE_PAGE && (
              <nav aria-label="Pagination" className="flex items-center justify-end gap-2 text-s">
                <span className="text-texte-doux">
                  {(page - 1) * TAILLE_PAGE + 1}–{Math.min(page * TAILLE_PAGE, resultat.total)} sur{' '}
                  {resultat.total}
                </span>
                <Button
                  variante="contour"
                  taille="icone"
                  aria-label="Page précédente"
                  disabled={page <= 1}
                  onClick={() => modifier({ page: String(page - 1) })}
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  variante="contour"
                  taille="icone"
                  aria-label="Page suivante"
                  disabled={page * TAILLE_PAGE >= resultat.total}
                  onClick={() => modifier({ page: String(page + 1) })}
                >
                  <ChevronRight aria-hidden />
                </Button>
              </nav>
            )}
          </>
        )
      )}
      {creation && <NouveauProjet ouvert onFermer={() => setCreation(false)} />}
    </div>
  );
}
