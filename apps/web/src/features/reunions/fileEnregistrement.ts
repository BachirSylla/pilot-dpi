import { ErreurApi, messageErreur } from '../../lib/api.ts';

/**
 * Enregistrement automatique de la saisie en séance, avec une file locale en cas de
 * coupure réseau (F3, docs/05-architecture.md) :
 * - chaque modification est regroupée par ressource (`chemin`) et envoyée après un
 *   anti-rebond de 800 ms, en PATCH idempotent (rejouable sans risque) ;
 * - la file est gardée dans le stockage local : un rechargement ou une coupure ne
 *   fait rien perdre ; elle est rejouée au retour du réseau ;
 * - une erreur de l'API (réunion clôturée, droits) retire l'envoi et la signale.
 */

export type Champs = Record<string, unknown>;
export type Envoyer = (chemin: string, corps: Champs) => Promise<void>;

export interface EtatFile {
  enAttente: number;
  envoiEnCours: boolean;
  horsLigne: boolean;
  /** Horodatage (ms) du dernier envoi réussi */
  derniereReussite: number | null;
  erreur: string | null;
}

export const DELAI_ANTI_REBOND = 800;

/**
 * Les files sont rangées par utilisateur (`pilot-dpi.seance.<utilisateur>.<numéro>`) :
 * une file n'est jamais rejouée par un autre compte que celui qui a saisi les notes.
 */
const PREFIXE_STOCKAGE = 'pilot-dpi.seance.';
export const cleFile = (utilisateurId: string, numero: number): string =>
  `${PREFIXE_STOCKAGE}${utilisateurId}.${numero}`;

const stockageParDefaut = (): Storage | null =>
  typeof localStorage === 'undefined' ? null : localStorage;

function clesFiles(stockage: Storage | null, utilisateurId?: string): string[] {
  if (!stockage) return [];
  const prefixe = utilisateurId ? `${PREFIXE_STOCKAGE}${utilisateurId}.` : PREFIXE_STOCKAGE;
  const cles: string[] = [];
  for (let i = 0; i < stockage.length; i++) {
    const cle = stockage.key(i);
    if (cle?.startsWith(prefixe)) cles.push(cle);
  }
  return cles;
}

/** Nombre de notes (une par projet ou point divers) pas encore envoyées par cet utilisateur. */
export function compterNotesEnAttente(
  utilisateurId: string,
  stockage: Storage | null = stockageParDefaut(),
): number {
  return clesFiles(stockage, utilisateurId).reduce((total, cle) => {
    try {
      return total + Object.keys(JSON.parse(stockage?.getItem(cle) ?? '{}') as object).length;
    } catch {
      return total;
    }
  }, 0);
}

/** Tente d'envoyer les files de cet utilisateur ; renvoie le nombre de notes restées en attente. */
export async function envoyerNotesEnAttente(
  utilisateurId: string,
  envoyer: Envoyer,
  stockage: Storage | null = stockageParDefaut(),
): Promise<number> {
  for (const cle of clesFiles(stockage, utilisateurId)) {
    const file = new FileEnregistrement(cle, envoyer, stockage, false);
    await file.toutEnvoyer();
    file.arreter();
  }
  return compterNotesEnAttente(utilisateurId, stockage);
}

/**
 * À la déconnexion : supprime les files de cet utilisateur, et celles de l'ancien format
 * sans utilisateur, que plus personne ne doit rejouer.
 */
export function viderNotesEnAttente(
  utilisateurId: string,
  stockage: Storage | null = stockageParDefaut(),
): void {
  const anciennes = clesFiles(stockage).filter((c) =>
    /^\d+$/.test(c.slice(PREFIXE_STOCKAGE.length)),
  );
  for (const cle of [...clesFiles(stockage, utilisateurId), ...anciennes]) {
    stockage?.removeItem(cle);
  }
}
const DELAI_NOUVEL_ESSAI = 5_000;

export class FileEnregistrement {
  private entrees = new Map<string, Champs>();
  private minuteurs = new Map<string, ReturnType<typeof setTimeout>>();
  private nouvelEssai: ReturnType<typeof setTimeout> | null = null;
  private enVol = 0;
  private ecouteurs = new Set<() => void>();
  private etatCourant: EtatFile;

  constructor(
    private readonly cleStockage: string,
    private readonly envoyer: Envoyer,
    private readonly stockage: Storage | null = stockageParDefaut(),
    repriseAutomatique = true,
  ) {
    try {
      const sauvegarde = this.stockage?.getItem(cleStockage);
      if (sauvegarde)
        this.entrees = new Map(Object.entries(JSON.parse(sauvegarde) as Record<string, Champs>));
    } catch {
      this.entrees = new Map();
    }
    this.etatCourant = {
      enAttente: this.entrees.size,
      envoiEnCours: false,
      horsLigne: false,
      derniereReussite: null,
      erreur: null,
    };
    // Une saisie restée en file (rechargement, coupure) repart tout de suite
    if (this.entrees.size && repriseAutomatique) this.planifierNouvelEssai(0);
  }

  get etat(): EtatFile {
    return this.etatCourant;
  }

  abonner = (ecouteur: () => void): (() => void) => {
    this.ecouteurs.add(ecouteur);
    return () => this.ecouteurs.delete(ecouteur);
  };

  /** Valeur pas encore envoyée d'un champ (pour la reprendre après un rechargement). */
  valeurEnAttente(chemin: string, champ: string): unknown {
    return this.entrees.get(chemin)?.[champ];
  }

  /** Enregistre des champs ; `delai` 0 pour un envoi immédiat (case « traité »). */
  enregistrer(chemin: string, champs: Champs, delai = DELAI_ANTI_REBOND): void {
    this.entrees.set(chemin, { ...this.entrees.get(chemin), ...champs });
    this.persister();
    const minuteur = this.minuteurs.get(chemin);
    if (minuteur) clearTimeout(minuteur);
    this.minuteurs.set(
      chemin,
      setTimeout(() => {
        this.minuteurs.delete(chemin);
        void this.envoyerUn(chemin);
      }, delai),
    );
    this.mettreAJour({ erreur: null });
  }

  /** Envoie tout de suite tout ce qui attend. Vrai si plus rien n'est en attente. */
  async toutEnvoyer(): Promise<boolean> {
    for (const minuteur of this.minuteurs.values()) clearTimeout(minuteur);
    this.minuteurs.clear();
    await Promise.all([...this.entrees.keys()].map((chemin) => this.envoyerUn(chemin)));
    return this.entrees.size === 0;
  }

  /** Au retour du réseau (événement `online`). */
  reprendre = (): void => {
    void this.toutEnvoyer();
  };

  arreter(): void {
    for (const minuteur of this.minuteurs.values()) clearTimeout(minuteur);
    this.minuteurs.clear();
    if (this.nouvelEssai) clearTimeout(this.nouvelEssai);
    this.nouvelEssai = null;
  }

  private async envoyerUn(chemin: string): Promise<void> {
    const corps = this.entrees.get(chemin);
    if (!corps) return;
    this.entrees.delete(chemin);
    this.enVol++;
    this.mettreAJour({});
    try {
      await this.envoyer(chemin, corps);
      this.mettreAJour({ horsLigne: false, derniereReussite: Date.now() });
    } catch (erreur) {
      if (erreur instanceof ErreurApi) {
        // Refus de l'API : rejouer ne servirait à rien
        this.mettreAJour({ erreur: messageErreur(erreur) });
      } else {
        // Réseau : on remet en file, sans écraser ce qui a été saisi depuis
        this.entrees.set(chemin, { ...corps, ...this.entrees.get(chemin) });
        this.mettreAJour({ horsLigne: true });
        this.planifierNouvelEssai(DELAI_NOUVEL_ESSAI);
      }
    } finally {
      this.enVol--;
      this.persister();
      this.mettreAJour({});
    }
  }

  private planifierNouvelEssai(delai: number): void {
    if (this.nouvelEssai) return;
    this.nouvelEssai = setTimeout(() => {
      this.nouvelEssai = null;
      void this.toutEnvoyer();
    }, delai);
  }

  private persister(): void {
    try {
      if (this.entrees.size) {
        this.stockage?.setItem(this.cleStockage, JSON.stringify(Object.fromEntries(this.entrees)));
      } else {
        this.stockage?.removeItem(this.cleStockage);
      }
    } catch {
      // Stockage plein ou interdit : la file reste en mémoire
    }
  }

  private mettreAJour(changement: Partial<EtatFile>): void {
    this.etatCourant = {
      ...this.etatCourant,
      ...changement,
      enAttente: this.entrees.size,
      envoiEnCours: this.enVol > 0,
    };
    this.ecouteurs.forEach((e) => e());
  }
}
