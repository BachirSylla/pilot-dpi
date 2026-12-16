import {
  type CompteRenduDetail,
  type ContenuCompteRendu,
  LIBELLES_STATUT_COMPTE_RENDU,
  nomComplet,
} from '@pilot-dpi/contrats';
import { ArrowLeft, Download, Eye, PencilLine, Plus, Send, Trash2 } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Champ } from '../../../components/Champ.tsx';
import { EtatErreur, EtatVide, SqueletteListe } from '../../../components/Etats.tsx';
import { PlaqueCode } from '../../../components/signature/index.ts';
import { Alert } from '../../../components/ui/alert.tsx';
import { Badge } from '../../../components/ui/badge.tsx';
import { Button, variantesBouton } from '../../../components/ui/button.tsx';
import { Input } from '../../../components/ui/input.tsx';
import { Panneau } from '../../../components/ui/panneau.tsx';
import { Textarea } from '../../../components/ui/textarea.tsx';
import { ErreurApi, messageErreur } from '../../../lib/api.ts';
import { formaterDate, formaterDateHeure } from '../../../lib/formats.ts';
import { cn } from '../../../lib/utils.ts';
import { usePeut } from '../../auth/usePeut.ts';
import {
  urlPdf,
  useApercuCompteRendu,
  useCompteRendu,
  useCorrigerCompteRendu,
  useDiffuserCompteRendu,
} from '../api.ts';

/**
 * Compte rendu d'une réunion (F4, écran 6) : relire l'aperçu (le même gabarit que le
 * PDF), corriger le texte, puis l'envoyer aux participants. Les autres rôles lisent la
 * version diffusée et téléchargent le PDF.
 */
export default function CompteRendu() {
  const numero = Number(useParams().numero);
  const gestionnaire = usePeut('gererComptesRendus');
  const compteRendu = useCompteRendu(numero);
  const [mode, setMode] = useState<'relire' | 'corriger'>('relire');
  const [envoi, setEnvoi] = useState(false);
  const cr = compteRendu.data;

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/reunions"
        className="inline-flex w-fit items-center gap-1.5 text-s text-texte-doux hover:text-texte"
      >
        <ArrowLeft className="size-4" aria-hidden /> Réunions
      </Link>

      {compteRendu.isPending && <SqueletteListe lignes={6} />}
      {compteRendu.isError &&
        (compteRendu.error instanceof ErreurApi && compteRendu.error.statut === 404 ? (
          <EtatVide titre="Compte rendu pas encore disponible">
            {compteRendu.error.message}
          </EtatVide>
        ) : (
          <EtatErreur erreur={compteRendu.error} reessayer={() => void compteRendu.refetch()} />
        ))}

      {cr && (
        <>
          <EnTete cr={cr} />
          <div className="flex flex-wrap items-center gap-2">
            {gestionnaire && (
              <div
                role="group"
                aria-label="Mode"
                className="flex rounded-m border border-bordure-forte bg-surface p-0.5"
              >
                {(
                  [
                    ['relire', 'Relire', Eye],
                    ['corriger', 'Corriger', PencilLine],
                  ] as const
                ).map(([valeur, libelle, Icone]) => (
                  <button
                    key={valeur}
                    type="button"
                    aria-pressed={mode === valeur}
                    onClick={() => setMode(valeur)}
                    className={cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-s px-3 text-xs font-semibold',
                      mode === valeur
                        ? 'bg-accent-doux text-accent'
                        : 'text-texte-doux hover:text-texte',
                    )}
                  >
                    <Icone className="size-4" aria-hidden /> {libelle}
                  </button>
                ))}
              </div>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <a
                href={urlPdf(numero)}
                download
                className={variantesBouton({ variante: 'secondaire', taille: 'petite' })}
              >
                <Download aria-hidden /> PDF
              </a>
              {gestionnaire && <BoutonEnvoyer cr={cr} onClick={() => setEnvoi(true)} />}
            </div>
          </div>

          {mode === 'corriger' && gestionnaire ? (
            <Correction cr={cr} onTermine={() => setMode('relire')} />
          ) : (
            <Apercu numero={numero} version={`${cr.version}-${cr.statut}`} />
          )}

          {gestionnaire && <PanneauEnvoi cr={cr} ouvert={envoi} onFermer={() => setEnvoi(false)} />}
        </>
      )}
    </div>
  );
}

function EnTete({ cr }: { cr: CompteRenduDetail }) {
  const { reunion } = cr.contenu;
  return (
    <div className="flex flex-col gap-2">
      <span className="etiquette">Compte rendu</span>
      <h1 className="text-2xl">Réunion n° {reunion.numero}</h1>
      <p className="text-m text-texte-doux">
        {formaterDateHeure(reunion.date)}
        {reunion.lieu && ` · ${reunion.lieu}`} · animée par {reunion.animateur}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-s">
        <EtatCompteRendu cr={cr} />
      </div>
    </div>
  );
}

function EtatCompteRendu({ cr }: { cr: CompteRenduDetail }) {
  if (cr.statut === 'BROUILLON') {
    return (
      <>
        <Badge variante="orange">{LIBELLES_STATUT_COMPTE_RENDU.BROUILLON}</Badge>
        <span className="text-texte-doux">
          Généré à la clôture, le {formaterDate(cr.genereAt)}. Relisez-le, puis envoyez-le.
        </span>
      </>
    );
  }
  return (
    <>
      <Badge variante="vert">{LIBELLES_STATUT_COMPTE_RENDU[cr.statut]}</Badge>
      <span className="text-texte-doux">
        {cr.modifieDepuisDiffusion ? (
          <>
            <b className="text-meteo-orange-texte">Version {cr.version} pas encore envoyée</b> ·
            dernière diffusion le {formaterDate(cr.diffuseAt)}
          </>
        ) : (
          <>
            Version {cr.version} envoyée le {formaterDate(cr.diffuseAt)}
            {cr.diffusePar && ` par ${nomComplet(cr.diffusePar)}`}
          </>
        )}
      </span>
    </>
  );
}

function BoutonEnvoyer({ cr, onClick }: { cr: CompteRenduDetail; onClick: () => void }) {
  const aEnvoyer = cr.statut === 'BROUILLON' || cr.modifieDepuisDiffusion;
  if (!aEnvoyer) return null;
  return (
    <Button taille="petite" onClick={onClick}>
      <Send aria-hidden />
      {cr.statut === 'BROUILLON' ? 'Envoyer aux participants' : `Envoyer la version ${cr.version}`}
    </Button>
  );
}

/** L'aperçu est un document isolé (sans script) : exactement ce que contiendra le PDF. */
function Apercu({ numero, version }: { numero: number; version: string }) {
  const apercu = useApercuCompteRendu(numero, version);
  const cadre = useRef<HTMLIFrameElement>(null);
  const [hauteur, setHauteur] = useState(1200);

  function ajuster() {
    const document = cadre.current?.contentDocument;
    if (document?.body) setHauteur(document.documentElement.scrollHeight);
  }

  if (apercu.isPending) return <SqueletteListe lignes={10} />;
  if (apercu.isError)
    return <EtatErreur erreur={apercu.error} reessayer={() => void apercu.refetch()} />;
  return (
    <iframe
      ref={cadre}
      title="Aperçu du compte rendu"
      srcDoc={apercu.data}
      // allow-same-origin seul : la page peut mesurer la hauteur ; aucun script ne s'exécute
      sandbox="allow-same-origin"
      onLoad={ajuster}
      style={{ height: hauteur }}
      className="w-full rounded-l border border-bordure bg-surface"
    />
  );
}

function PanneauEnvoi({
  cr,
  ouvert,
  onFermer,
}: {
  cr: CompteRenduDetail;
  ouvert: boolean;
  onFermer: () => void;
}) {
  const diffuser = useDiffuserCompteRendu(cr.reunion.numero);
  const [envoye, setEnvoye] = useState<number | null>(null);

  function fermer() {
    setEnvoye(null);
    diffuser.reset();
    onFermer();
  }

  return (
    <Panneau
      ouvert={ouvert}
      onFermer={fermer}
      titre={envoye === null ? 'Envoyer le compte rendu' : 'Compte rendu envoyé'}
      pied={
        envoye === null ? (
          <>
            <Button variante="secondaire" onClick={fermer}>
              Annuler
            </Button>
            <Button
              disabled={diffuser.isPending}
              onClick={() =>
                diffuser.mutate(undefined, { onSuccess: (r) => setEnvoye(r.nbDestinataires) })
              }
            >
              <Send aria-hidden />
              {diffuser.isPending ? 'Envoi…' : `Envoyer à ${cr.nbDestinataires}`}
            </Button>
          </>
        ) : (
          <Button onClick={fermer}>Fermer</Button>
        )
      }
    >
      {envoye === null ? (
        <div className="flex flex-col gap-4 text-m">
          <p>
            Le compte rendu{cr.version > 1 ? ` (version ${cr.version})` : ''} part par e-mail,{' '}
            <b>PDF joint</b>, aux <b className="chiffres">{cr.nbDestinataires}</b> participants de
            la réunion, présents ou non.
          </p>
          <p className="text-texte-doux">
            Une fois envoyé, il devient lisible par tous dans l’application. Une correction
            ultérieure créera une nouvelle version, à renvoyer.
          </p>
          {diffuser.isError && <Alert variante="erreur">{messageErreur(diffuser.error)}</Alert>}
        </div>
      ) : (
        <Alert variante="succes">
          {envoye} e-mail{envoye > 1 ? 's' : ''} en file d’envoi : ils partent dans la minute. Les
          échecs éventuels apparaissent dans Administration · Notifications.
        </Alert>
      )}
    </Panneau>
  );
}

// -----------------------------------------------------------------------------
// Correction
// -----------------------------------------------------------------------------

function Correction({ cr, onTermine }: { cr: CompteRenduDetail; onTermine: () => void }) {
  const [contenu, setContenu] = useState<ContenuCompteRendu>(cr.contenu);
  const corriger = useCorrigerCompteRendu(cr.reunion.numero);
  const modifie = JSON.stringify(contenu) !== JSON.stringify(cr.contenu);

  const changerProjet = (
    code: string,
    changement: Partial<ContenuCompteRendu['projets'][number]>,
  ) =>
    setContenu((c) => ({
      ...c,
      projets: c.projets.map((p) => (p.code === code ? { ...p, ...changement } : p)),
    }));
  const vide = (v: string) => (v.trim() === '' ? null : v);

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        corriger.mutate(nettoyer(contenu), { onSuccess: onTermine });
      }}
    >
      {cr.statut !== 'BROUILLON' && (
        <Alert variante="attention">
          Ce compte rendu a déjà été envoyé : enregistrer crée la version {cr.version + 1}, que vous
          pourrez ensuite renvoyer.
        </Alert>
      )}

      <Bloc titre="Introduction" aide="Un mot d’accueil ou de contexte, en tête du compte rendu.">
        <Textarea
          aria-label="Introduction"
          rows={3}
          value={contenu.introduction ?? ''}
          onChange={(e) => setContenu({ ...contenu, introduction: vide(e.target.value) })}
        />
      </Bloc>

      <Bloc
        titre="Projets"
        aide="Les actions se corrigent dans « Mes actions » : elles vivent après la réunion."
      >
        <div className="flex flex-col gap-4">
          {contenu.projets.map((p) => (
            <fieldset
              key={p.code}
              className="flex flex-col gap-3 rounded-l border border-bordure p-4"
            >
              <legend className="flex items-center gap-2 px-1 font-semibold">
                <PlaqueCode code={p.code} /> {p.nom}
              </legend>
              {(
                [
                  ['faitMarquant', 'Fait marquant', 2],
                  ['pointsAbordes', 'Points abordés', 3],
                  ['blocagesEvoques', 'Blocages évoqués', 2],
                ] as const
              ).map(([champ, libelle, lignes]) => (
                <Champ key={champ} id={`${p.code}-${champ}`} libelle={libelle}>
                  <Textarea
                    id={`${p.code}-${champ}`}
                    rows={lignes}
                    value={p[champ] ?? ''}
                    onChange={(e) => changerProjet(p.code, { [champ]: vide(e.target.value) })}
                  />
                </Champ>
              ))}
              <ListeTextes
                libelle="Décisions"
                prefixe={`${p.code}-decision`}
                valeurs={p.decisions}
                onChange={(decisions) => changerProjet(p.code, { decisions })}
              />
            </fieldset>
          ))}
        </div>
      </Bloc>

      <Bloc titre="Points divers">
        <div className="flex flex-col gap-3">
          {contenu.pointsDivers.map((pd, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-l border border-bordure p-4">
              <Champ id={`divers-${i}-sujet`} libelle="Sujet">
                <Input
                  id={`divers-${i}-sujet`}
                  value={pd.sujet}
                  onChange={(e) =>
                    setContenu({
                      ...contenu,
                      pointsDivers: contenu.pointsDivers.map((x, j) =>
                        j === i ? { ...x, sujet: e.target.value } : x,
                      ),
                    })
                  }
                />
              </Champ>
              <Champ id={`divers-${i}-contenu`} libelle="Contenu">
                <Textarea
                  id={`divers-${i}-contenu`}
                  rows={2}
                  value={pd.contenu ?? ''}
                  onChange={(e) =>
                    setContenu({
                      ...contenu,
                      pointsDivers: contenu.pointsDivers.map((x, j) =>
                        j === i ? { ...x, contenu: vide(e.target.value) } : x,
                      ),
                    })
                  }
                />
              </Champ>
            </div>
          ))}
          {contenu.pointsDivers.length === 0 && (
            <p className="text-s text-texte-doux">Aucun point divers.</p>
          )}
          <ListeTextes
            libelle="Décisions générales"
            prefixe="decision-generale"
            valeurs={contenu.decisionsGenerales}
            onChange={(decisionsGenerales) => setContenu({ ...contenu, decisionsGenerales })}
          />
        </div>
      </Bloc>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-2 border-t border-bordure bg-fond/95 px-1 py-3 backdrop-blur">
        {corriger.isError && (
          <Alert variante="erreur" className="mr-auto py-2">
            {messageErreur(corriger.error)}
          </Alert>
        )}
        <Button type="button" variante="secondaire" onClick={onTermine}>
          Annuler
        </Button>
        <Button type="submit" disabled={!modifie || corriger.isPending}>
          {corriger.isPending
            ? 'Enregistrement…'
            : cr.statut === 'BROUILLON'
              ? 'Enregistrer les corrections'
              : `Enregistrer la version ${cr.version + 1}`}
        </Button>
      </div>
    </form>
  );
}

/** Les lignes de décision laissées vides ne sont pas enregistrées. */
function nettoyer(contenu: ContenuCompteRendu): ContenuCompteRendu {
  const lignes = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);
  return {
    ...contenu,
    projets: contenu.projets.map((p) => ({ ...p, decisions: lignes(p.decisions) })),
    decisionsGenerales: lignes(contenu.decisionsGenerales),
  };
}

function Bloc({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-l">{titre}</h2>
        {aide && <p className="text-s text-texte-doux">{aide}</p>}
      </div>
      {children}
    </section>
  );
}

/** Liste de lignes (décisions) : modifier, retirer, ajouter. */
function ListeTextes({
  libelle,
  prefixe,
  valeurs,
  onChange,
}: {
  libelle: string;
  prefixe: string;
  valeurs: string[];
  onChange: (valeurs: string[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="etiquette">{libelle}</span>
      {valeurs.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            aria-label={`${libelle} ${i + 1}`}
            id={`${prefixe}-${i}`}
            value={v}
            onChange={(e) => onChange(valeurs.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <Button
            type="button"
            variante="fantome"
            taille="icone"
            aria-label={`Retirer « ${v} »`}
            onClick={() => onChange(valeurs.filter((_, j) => j !== i))}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variante="discret"
        taille="petite"
        className="w-fit"
        onClick={() => onChange([...valeurs, ''])}
      >
        <Plus aria-hidden /> Ajouter
      </Button>
    </div>
  );
}
