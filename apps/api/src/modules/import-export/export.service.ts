import { Injectable } from '@nestjs/common';
import {
  type FiltresProjets,
  LIBELLES_METEO,
  LIBELLES_PRIORITE,
  LIBELLES_STATUT_PROJET,
  nomComplet,
  type ProjetResume,
  type Role,
} from '@pilot-dpi/contrats';
import ExcelJS from 'exceljs';
import { c, type Jeton } from '../../commun/documents/jetons.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import { ProjetsService } from '../projets/projets.service.js';

const argb = (jeton: Jeton) => `FF${c(jeton).slice(1).toUpperCase()}`;
const POLICE = 'Arial';

/** Colonnes du fichier actuel (docs/04-regles-metier.md §6), dans le même ordre. */
const COLONNES = [
  { titre: 'N°', largeur: 6 },
  { titre: 'Projet', largeur: 34 },
  { titre: 'Responsable', largeur: 26 },
  { titre: 'Début', largeur: 12 },
  { titre: 'Fin prévue', largeur: 12 },
  { titre: 'Avancement (%)', largeur: 14 },
  { titre: 'Météo', largeur: 11 },
  { titre: 'Statut', largeur: 15 },
  { titre: 'Commentaire / fait marquant', largeur: 44 },
  { titre: 'Budget prévu (FCFA)', largeur: 18, budget: true },
  { titre: 'Consommé (FCFA)', largeur: 17, budget: true },
] as const;

const LIGNE_ENTETE = 15;

/** « 2026-12-16 » → date Excel (minuit UTC, pas de décalage à l'ouverture). */
const dateExcel = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);

/**
 * Export de la liste des projets (F10), filtres appliqués, au format de colonnes du
 * fichier « Récapitulatif des projets » : il se relit tel quel par l'import. Le budget
 * n'y figure que pour le coordinateur (RG-12).
 */
@Injectable()
export class ExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projets: ProjetsService,
  ) {}

  /** Noms du client et du responsable filtrés, pour l'en-tête du fichier. */
  private async noms(f: FiltresProjets): Promise<{ client?: string; responsable?: string }> {
    const [client, responsable] = await Promise.all([
      f.clientId ? this.prisma.client.findUnique({ where: { id: f.clientId } }) : null,
      f.responsableId
        ? this.prisma.utilisateur.findUnique({ where: { id: f.responsableId } })
        : null,
    ]);
    return {
      ...(client ? { client: client.sigle ?? client.nom } : {}),
      ...(responsable ? { responsable: nomComplet(responsable) } : {}),
    };
  }

  private async tous(filtres: FiltresProjets, role: Role): Promise<ProjetResume[]> {
    const projets: ProjetResume[] = [];
    for (let page = 1; ; page++) {
      const resultat = await this.projets.lister({ ...filtres, page, taille: 200 }, role);
      projets.push(...resultat.elements);
      if (projets.length >= resultat.total || !resultat.elements.length) return projets;
    }
  }

  async projetsXlsx(
    filtres: FiltresProjets,
    role: Role,
    maintenant: Date,
    aujourdhui: string,
  ): Promise<Buffer> {
    const projets = await this.tous(filtres, role);
    const avecBudget = role === 'COORDINATEUR';
    const colonnes = COLONNES.filter((col) => avecBudget || !('budget' in col));
    const derniere = String.fromCharCode(64 + colonnes.length);

    const classeur = new ExcelJS.Workbook();
    classeur.creator = 'PILOT DPI';
    classeur.created = maintenant;
    classeur.calcProperties.fullCalcOnLoad = true;
    const feuille = classeur.addWorksheet('Récapitulatif', {
      views: [{ state: 'frozen', ySplit: LIGNE_ENTETE, showGridLines: false }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    feuille.columns = colonnes.map((col) => ({ width: col.largeur }));
    const texte = (gras = false, taille = 10, couleur: Jeton = '--couleur-texte') => ({
      name: POLICE,
      size: taille,
      bold: gras,
      color: { argb: argb(couleur) },
    });

    // En-tête du document
    feuille.mergeCells(`A1:${derniere}1`);
    Object.assign(feuille.getCell('A1'), {
      value: 'RÉCAPITULATIF DES PROJETS',
      font: texte(true, 14),
      alignment: { vertical: 'middle' },
    });
    feuille.getRow(1).height = 30;
    feuille.getCell('A3').value = 'Date du point :';
    Object.assign(feuille.getCell('C3'), { value: dateExcel(aujourdhui), numFmt: 'dd/mm/yyyy' });
    feuille.getCell('A4').value = 'Projets exportés :';
    feuille.getCell('C4').value = filtresLisibles(filtres, await this.noms(filtres));

    // Vue d'ensemble, en formules sur le tableau (avec leur valeur, pour les lecteurs sans calcul)
    const premiere = LIGNE_ENTETE + 1;
    const fin = Math.max(premiere, LIGNE_ENTETE + projets.length);
    const plage = (colonne: string) => `${colonne}${premiere}:${colonne}${fin}`;
    const compter = (libelle: string) =>
      projets.filter((p) => p.meteo && LIBELLES_METEO[p.meteo] === libelle).length;
    const moyenne = projets.length
      ? projets.reduce((s, p) => s + p.avancement, 0) / projets.length / 100
      : 0;
    const vue: [string, ExcelJS.CellFormulaValue, string?][] = [
      ['Nombre total de projets', { formula: `COUNTA(${plage('B')})`, result: projets.length }],
      [
        'Avancement moyen du portefeuille',
        { formula: `IFERROR(AVERAGE(${plage('F')}),0)`, result: moyenne },
        '0%',
      ],
      [
        'Projets terminés',
        {
          formula: `COUNTIF(${plage('H')},"Terminé")`,
          result: projets.filter((p) => p.statut === 'TERMINE').length,
        },
      ],
      ['Projets au vert', { formula: `COUNTIF(${plage('G')},"Vert")`, result: compter('Vert') }],
      [
        'Projets à l’orange',
        { formula: `COUNTIF(${plage('G')},"Orange")`, result: compter('Orange') },
      ],
      ['Projets au rouge', { formula: `COUNTIF(${plage('G')},"Rouge")`, result: compter('Rouge') }],
    ];
    feuille.getCell('A6').value = 'VUE D’ENSEMBLE';
    feuille.getCell('A6').font = texte(true, 10, '--couleur-texte-doux');
    vue.forEach(([libelle, valeur, format], i) => {
      const ligne = 7 + i;
      feuille.getCell(`A${ligne}`).value = libelle;
      Object.assign(feuille.getCell(`C${ligne}`), {
        value: valeur,
        font: texte(true),
        alignment: { horizontal: 'left' },
        ...(format ? { numFmt: format } : {}),
      });
    });
    for (let ligne = 3; ligne <= 12; ligne++) {
      const cellule = feuille.getCell(`A${ligne}`);
      if (!cellule.font?.bold) cellule.font = texte(false, 10, '--couleur-texte-doux');
    }

    // Tableau
    feuille.getCell(`A${LIGNE_ENTETE - 1}`).value = 'TABLEAU RÉCAPITULATIF DES PROJETS';
    feuille.getCell(`A${LIGNE_ENTETE - 1}`).font = texte(true, 10, '--couleur-texte-doux');
    const entete = feuille.getRow(LIGNE_ENTETE);
    entete.values = colonnes.map((col) => col.titre);
    entete.height = 32;
    entete.eachCell((cellule) => {
      cellule.font = texte(true, 10, '--couleur-texte-inverse');
      cellule.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: argb('--couleur-navigation') },
      };
      cellule.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });

    const fondMeteo: Record<string, Jeton> = {
      Vert: '--meteo-vert-fond',
      Orange: '--meteo-orange-fond',
      Rouge: '--meteo-rouge-fond',
    };
    const texteMeteo: Record<string, Jeton> = {
      Vert: '--meteo-vert-texte',
      Orange: '--meteo-orange-texte',
      Rouge: '--meteo-rouge-texte',
    };
    projets.forEach((p, i) => {
      const meteo = p.meteo ? LIBELLES_METEO[p.meteo] : null;
      const valeurs: (string | number | Date | null)[] = [
        i + 1,
        p.nom,
        // Principal d'abord, puis les co-responsables : « A / B », comme le fichier actuel
        p.responsables.map(nomComplet).join(' / ') || null,
        dateExcel(p.dateDebut),
        dateExcel(p.dateFinPrevue),
        p.avancement / 100,
        meteo,
        LIBELLES_STATUT_PROJET[p.statut],
        p.faitMarquant,
      ];
      if (avecBudget) valeurs.push(p.budgetPrevu ?? null, p.budgetConsomme ?? null);
      const ligne = feuille.getRow(premiere + i);
      ligne.values = valeurs;
      ligne.eachCell({ includeEmpty: true }, (cellule, colonne) => {
        cellule.font = texte();
        cellule.alignment = { vertical: 'top', wrapText: colonne === 2 || colonne === 9 };
        cellule.border = { bottom: { style: 'thin', color: { argb: argb('--couleur-bordure') } } };
      });
      ligne.getCell(1).alignment = { vertical: 'top', horizontal: 'center' };
      for (const col of [4, 5]) ligne.getCell(col).numFmt = 'dd/mm/yyyy';
      Object.assign(ligne.getCell(6), {
        numFmt: '0%',
        alignment: { vertical: 'top', horizontal: 'center' },
      });
      if (meteo) {
        Object.assign(ligne.getCell(7), {
          font: texte(true, 10, texteMeteo[meteo]!),
          fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(fondMeteo[meteo]!) } },
          alignment: { vertical: 'top', horizontal: 'center' },
        });
      }
      ligne.getCell(8).alignment = { vertical: 'top', horizontal: 'center' };
      if (avecBudget) for (const col of [10, 11]) ligne.getCell(col).numFmt = '#,##0';
    });

    // Ligne « TOTAL / MOYENNE » : l'import s'arrête dessus
    const total = feuille.getRow(fin + 1);
    total.getCell(2).value = 'TOTAL / MOYENNE';
    total.getCell(6).value = { formula: `IFERROR(AVERAGE(${plage('F')}),0)`, result: moyenne };
    total.getCell(6).numFmt = '0%';
    if (avecBudget) {
      const somme = (cle: 'budgetPrevu' | 'budgetConsomme') =>
        projets.reduce((s, p) => s + (p[cle] ?? 0), 0);
      total.getCell(10).value = { formula: `SUM(${plage('J')})`, result: somme('budgetPrevu') };
      total.getCell(11).value = { formula: `SUM(${plage('K')})`, result: somme('budgetConsomme') };
      for (const col of [10, 11]) total.getCell(col).numFmt = '#,##0';
    }
    total.eachCell((cellule) => {
      cellule.font = texte(true);
      cellule.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: argb('--couleur-surface-2') },
      };
    });
    total.getCell(6).alignment = { horizontal: 'center' };

    return Buffer.from(await classeur.xlsx.writeBuffer());
  }
}

/** Les filtres de la liste, en clair, pour savoir ce que contient le fichier. */
export function filtresLisibles(
  f: FiltresProjets,
  noms: { client?: string; responsable?: string } = {},
): string {
  const morceaux: string[] = [];
  if (f.recherche) morceaux.push(`recherche « ${f.recherche} »`);
  if (f.statut?.length)
    morceaux.push(`statut ${f.statut.map((s) => LIBELLES_STATUT_PROJET[s]).join(', ')}`);
  if (f.meteo?.length) morceaux.push(`météo ${f.meteo.map((m) => LIBELLES_METEO[m]).join(', ')}`);
  if (f.priorite?.length)
    morceaux.push(`priorité ${f.priorite.map((p) => LIBELLES_PRIORITE[p]).join(', ')}`);
  if (f.clientId) morceaux.push(`client ${noms.client ?? 'inconnu'}`);
  if (f.responsableId) morceaux.push(`responsable ${noms.responsable ?? 'inconnu'}`);
  if (f.aCompleter) morceaux.push('fiches à compléter');
  return morceaux.length ? `filtrés : ${morceaux.join(' · ')}` : 'tous';
}

export const nomFichierExport = (aujourdhui: string) => `recapitulatif-projets-${aujourdhui}.xlsx`;
