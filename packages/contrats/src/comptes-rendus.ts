import { z } from 'zod';
import { METEOS, STATUTS_ACTION, STATUTS_PROJET, type StatutCompteRendu } from './enums.js';

/**
 * Compte rendu (F4) : contenu JSON structuré, généré à la clôture, relu et corrigé par le
 * coordinateur, puis rendu en HTML et en PDF à partir du même gabarit (D23).
 * Les noms sont figés au moment de la génération : le compte rendu reste lisible même si
 * un utilisateur est renommé ou désactivé ensuite.
 */

const texte = (max: number) => z.string().trim().max(max);
const texteLibre = (max: number) => texte(max).nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const ProjetRefSchema = z.object({ code: z.string().min(1).max(10), nom: texte(200) });

export const LigneActionCRSchema = z.object({
  libelle: texte(500).min(1),
  responsable: texte(200),
  echeance: date,
  projet: z.string().max(10).nullable(),
  statut: z.enum(STATUTS_ACTION),
});
export type LigneActionCR = z.infer<typeof LigneActionCRSchema>;

export const ProjetCRSchema = z.object({
  code: z.string().min(1).max(10),
  nom: texte(200),
  client: texteLibre(200),
  responsables: texte(500),
  statut: z.enum(STATUTS_PROJET),
  meteo: z.enum(METEOS).nullable(),
  meteoAvant: z.enum(METEOS).nullable(),
  avancement: z.number().int().min(0).max(100),
  avancementAvant: z.number().int().min(0).max(100).nullable(),
  dateFinPrevue: date.nullable(),
  glissementJours: z.number().int().nullable(),
  nouveau: z.boolean(),
  traite: z.boolean(),
  faitMarquant: texteLibre(2000),
  pointsAbordes: texteLibre(10_000),
  blocagesEvoques: texteLibre(10_000),
  decisions: z.array(texte(1000).min(1)).max(100),
  actions: z.array(LigneActionCRSchema).max(100),
});
export type ProjetCR = z.infer<typeof ProjetCRSchema>;

export const ContenuCompteRenduSchema = z.object({
  reunion: z.object({
    numero: z.number().int().positive(),
    titre: texte(200),
    date: z.iso.datetime(),
    lieu: texteLibre(200),
    animateur: texte(200),
    secretaire: texteLibre(200),
  }),
  presences: z.object({
    presents: z.array(texte(200)),
    absents: z.array(texte(200)),
    excuses: z.array(texte(200)),
  }),
  /** Mot d'introduction libre, ajouté par le coordinateur à la relecture */
  introduction: texteLibre(5000),
  synthese: z.object({
    parMeteo: z.object({
      VERT: z.number().int().min(0),
      ORANGE: z.number().int().min(0),
      ROUGE: z.number().int().min(0),
      SANS: z.number().int().min(0),
    }),
    parStatut: z.record(z.enum(STATUTS_PROJET), z.number().int().min(0)),
    nouveaux: z.array(ProjetRefSchema),
    passesAuRouge: z.array(ProjetRefSchema),
  }),
  actionsPrecedentes: z.object({
    reunionNumero: z.number().int().positive().nullable(),
    faites: z.array(LigneActionCRSchema),
    enRetard: z.array(LigneActionCRSchema),
    /** Non soldées et pas encore en retard : elles reviennent à la réunion suivante */
    reportees: z.array(LigneActionCRSchema),
  }),
  projets: z.array(ProjetCRSchema).max(500),
  blocagesTransverses: z.array(
    z.object({ libelle: texte(500), projets: z.array(z.string().max(10)) }),
  ),
  pointsDivers: z.array(z.object({ sujet: texte(500).min(1), contenu: texteLibre(10_000) })),
  /** Décisions prises en séance sans projet rattaché */
  decisionsGenerales: z.array(texte(1000).min(1)).max(100),
  nouvellesActions: z.array(LigneActionCRSchema),
  prochaineReunion: z
    .object({ numero: z.number().int().positive(), date: z.iso.datetime(), lieu: texteLibre(200) })
    .nullable(),
});
export type ContenuCompteRendu = z.infer<typeof ContenuCompteRenduSchema>;

export const ModifierCompteRenduSchema = z.object({ contenu: ContenuCompteRenduSchema });
export type ModifierCompteRendu = z.infer<typeof ModifierCompteRenduSchema>;

export interface CompteRenduDetail {
  id: string;
  reunion: { numero: number; date: string };
  statut: StatutCompteRendu;
  version: number;
  contenu: ContenuCompteRendu;
  genereAt: string;
  diffuseAt: string | null;
  diffusePar: { id: string; prenom: string; nom: string } | null;
  /** Modifié depuis la dernière diffusion : un nouvel envoi diffusera la version suivante */
  modifieDepuisDiffusion: boolean;
  nbDestinataires: number;
}
