import { Injectable } from '@nestjs/common';
import type { ApercuImport, DecisionsImport, ResultatImport } from '@pilot-dpi/contrats';
import { entreeInvalide } from '../../commun/erreurs/erreurs.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { type ProjetImporte, ProjetsService } from '../projets/projets.service.js';
import {
  genererMotDePasseTemporaire,
  UtilisateursService,
} from '../utilisateurs/utilisateurs.service.js';
import { analyserImport, formaterCode } from './analyseur-import.js';
import { lireFichierProjets } from './lecteur-excel.js';

/**
 * Import du fichier « Récapitulatif des projets » (F10). Ce module ne possède aucune
 * table : il écrit par les services publics des modules projets et utilisateurs.
 */
@Injectable()
export class ImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projets: ProjetsService,
    private readonly utilisateurs: UtilisateursService,
  ) {}

  async apercu(fichier: Buffer): Promise<ApercuImport> {
    const brut = await lireFichierProjets(fichier);
    const [utilisateurs, nomsExistants, prochainNumero] = await Promise.all([
      this.utilisateurs.listerActifs(),
      this.projets.nomsNormalises(),
      this.projets.prochainNumeroCode(),
    ]);
    return analyserImport(brut, { utilisateurs, nomsExistants, prochainNumero });
  }

  /** Recalcule l'aperçu, applique les choix du coordinateur, écrit tout en une transaction. */
  async confirmer(
    auteurId: string,
    fichier: Buffer,
    decisions: DecisionsImport,
  ): Promise<ResultatImport> {
    const apercu = await this.apercu(fichier);
    const retenues = apercu.lignes.filter((l) => !l.dejaPresent);
    const actifs = new Set((await this.utilisateurs.listerActifs()).map((u) => u.id));

    for (const [cle, decision] of Object.entries(decisions.responsables)) {
      if (!apercu.responsablesInconnus.some((r) => r.cle === cle)) {
        throw entreeInvalide(`Décision pour un responsable absent de l'aperçu (${cle}).`);
      }
      if (decision.type === 'ASSOCIER' && !actifs.has(decision.utilisateurId)) {
        throw entreeInvalide('Utilisateur à associer introuvable ou désactivé.');
      }
    }
    const emails = Object.values(decisions.responsables).flatMap((d) =>
      d.type === 'CREER' ? [d.email] : [],
    );
    if (new Set(emails).size !== emails.length) {
      throw entreeInvalide('La même adresse e-mail est utilisée pour deux comptes à créer.');
    }

    return this.prisma.executerEnTantQue(auteurId, async (tx) => {
      // 1. Comptes à créer, pour les responsables inconnus
      const correspondances = new Map<string, string>();
      const utilisateursCrees: ResultatImport['utilisateursCrees'] = [];
      for (const [cle, decision] of Object.entries(decisions.responsables)) {
        if (decision.type === 'ASSOCIER') correspondances.set(cle, decision.utilisateurId);
        if (decision.type === 'CREER') {
          const motDePasseTemporaire = genererMotDePasseTemporaire();
          const cree = await this.utilisateurs.creerDansTransaction(tx, {
            prenom: decision.prenom,
            nom: decision.nom,
            email: decision.email,
            role: decision.role,
            motDePasseTemporaire,
          });
          correspondances.set(cle, cree.id);
          utilisateursCrees.push({
            email: cree.email,
            prenom: cree.prenom,
            nom: cree.nom,
            motDePasseTemporaire,
          });
        }
      }

      // 2. Projets, codes attribués dans l'ordre des lignes
      let numero = await this.projets.prochainNumeroCode(tx);
      const projets: ProjetImporte[] = retenues.map((l) => {
        const ids = [
          ...new Set(
            l.responsables.flatMap((r) => {
              const id = r.utilisateur?.id ?? correspondances.get(r.cle);
              return id ? [id] : [];
            }),
          ),
        ];
        return {
          code: formaterCode(numero++),
          nom: l.nom,
          statut: l.statut,
          meteo: l.meteo,
          avancement: l.avancement,
          dateDebut: l.dateDebut,
          dateFinPrevue: l.dateFinPrevue,
          faitMarquant: l.faitMarquant,
          budgetPrevu: l.budgetPrevu,
          budgetConsomme: l.budgetConsomme,
          // Le premier responsable retenu est principal
          responsables: ids.map((utilisateurId, i) => ({ utilisateurId, principal: i === 0 })),
        };
      });
      await this.projets.creerDepuisImport(tx, projets);

      return {
        projetsCrees: projets.length,
        premierCode: projets[0]?.code ?? null,
        dernierCode: projets.at(-1)?.code ?? null,
        lignesIgnorees: apercu.lignes.length - retenues.length,
        utilisateursCrees,
        fichesACompleter: apercu.resume.fichesACompleter,
      };
    });
  }
}
