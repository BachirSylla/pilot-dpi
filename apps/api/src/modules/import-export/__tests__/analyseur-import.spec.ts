import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ApercuImport, LigneImport } from '@pilot-dpi/contrats';
import { RACINE_DEPOT } from '../../../config/configuration.js';
import { analyserImport, lireAvancement, lireDate } from '../analyseur-import.js';
import { type FichierBrut, lireFichierProjets } from '../lecteur-excel.js';

const FICHIER_FICTIF = resolve(RACINE_DEPOT, 'docs/annexes/exemple-import-fictif.xlsx');

/** Utilisateurs connus : volontairement sans Ndeye GAYE ni Babacar NIANG. */
const UTILISATEURS = [
  ['Awa', 'Diallo'],
  ['Moussa', 'Sarr'],
  ['Fatou', 'Ndoye'],
  ['Ibou', 'Kane'],
  ['Aminata', 'Ba'],
  ['Ousmane', 'Fall'],
  ['Coumba', 'Seck'],
  ['Lamine', 'Diop'],
  ['Pape', 'Mbaye'],
  ['Rokhaya', 'Sow'],
  ['Modou', 'Cisse'],
  ['Astou', 'Faye'],
  ['Mame', 'Thiam'],
].map(([prenom, nom], i) => ({ id: `u${i}`, prenom: prenom!, nom: nom! }));

const codes = (l: LigneImport) => l.anomalies.map((a) => a.code);

describe('Import du fichier « Récapitulatif des projets » (exemple fictif)', () => {
  let brut: FichierBrut;
  let apercu: ApercuImport;
  const ligne = (nom: string) => apercu.lignes.find((l) => l.nom === nom)!;

  beforeAll(async () => {
    brut = await lireFichierProjets(await readFile(FICHIER_FICTIF));
    apercu = analyserImport(brut, {
      utilisateurs: UTILISATEURS,
      nomsExistants: new Set(),
      prochainNumero: 1,
    });
  });

  it("trouve l'en-tête par son contenu et lit les 27 projets jusqu'à la première ligne vide", () => {
    expect(brut.feuille).toBe('Récapitulatif');
    expect(brut.ligneEntete).toBe(15);
    expect(apercu.lignes).toHaveLength(27);
    expect(apercu.resume.projetsACreer).toBe(27);
  });

  it('ignore les numéros en double et attribue P001… dans l’ordre des lignes', () => {
    expect(apercu.anomaliesGenerales.map((a) => a.code)).toContain('NUMEROS_EN_DOUBLE');
    expect(apercu.lignes[0]!.codePropose).toBe('P001');
    expect(apercu.lignes[26]!.codePropose).toBe('P027');
  });

  it('nettoie les espaces doubles et en fin de nom', () => {
    const l = apercu.lignes[0]!;
    expect(l.nomOriginal).toBe('SIGNA  BANQUE-A');
    expect(l.nom).toBe('SIGNA BANQUE-A');
    expect(codes(l)).toContain('NOM_NETTOYE');
    expect(apercu.lignes[3]!.nom).toBe('SIGNA SAAS');
  });

  it('signale un responsable vide', () => {
    expect(ligne('SIGNA BANQUE-A').responsables).toEqual([]);
    expect(codes(ligne('SIGNA BANQUE-A'))).toContain('RESPONSABLE_A_DESIGNER');
  });

  it('découpe les co-responsables sur « / » : le premier est principal', () => {
    const outilTest = ligne('OutilTest').responsables;
    expect(outilTest.map((r) => [r.texte, r.principal])).toEqual([
      ['Lamine DIOP', true],
      ['Mame THIAM', false],
    ]);
    expect(ligne('OutilBloc').responsables[0]!.texte).toBe('Mame THIAM');
    expect(codes(ligne('OutilTest'))).toContain('CO_RESPONSABLES');
  });

  it('rapproche les noms sans tenir compte de la casse ni des accents, et liste les inconnus', () => {
    expect(ligne('SIGNA ENERGIE-B').responsables[0]!.utilisateur?.id).toBe('u0');
    expect(apercu.responsablesInconnus.map((r) => r.texte).sort()).toEqual([
      'Babacar NIANG',
      'Ndeye GAYE',
    ]);
    expect(apercu.responsablesInconnus.find((r) => r.texte === 'Ndeye GAYE')).toMatchObject({
      prenomPropose: 'Ndeye',
      nomPropose: 'GAYE',
    });
    expect(codes(ligne('E-Facturation'))).toContain('RESPONSABLE_INCONNU');
  });

  it('convertit les avancements 0.98 / 1 en pourcentages entiers', () => {
    expect(ligne('SIGNA BANQUE-A').avancement).toBe(98);
    expect(ligne('PORTAIL-D').avancement).toBe(100);
    expect(ligne('Commerce G').avancement).toBe(20);
  });

  it('met 0 % et signale un avancement vide', () => {
    expect(ligne('SIGNA AGENCE-C').avancement).toBe(0);
    expect(codes(ligne('SIGNA AGENCE-C'))).toContain('AVANCEMENT_A_RENSEIGNER');
  });

  it('RG-01 : « Terminé » sans 100 % est forcé à 100 % et signalé', () => {
    expect(ligne('SIGNA SAAS')).toMatchObject({ statut: 'TERMINE', avancement: 100 });
    expect(codes(ligne('SIGNA SAAS'))).toContain('TERMINE_FORCE_A_100');
    expect(codes(ligne('SIGNA SAAS'))).not.toContain('AVANCEMENT_A_RENSEIGNER');
  });

  it('signale 100 % « En cours » : terminé ou en maintenance ?', () => {
    expect(ligne('Orbis Link')).toMatchObject({ statut: 'EN_COURS', avancement: 100 });
    expect(codes(ligne('Orbis Link'))).toContain('TERMINE_OU_MAINTENANCE_A_VERIFIER');
  });

  it('reconnaît les statuts sans tenir compte de la casse ni des accents', () => {
    expect(ligne('Gestion Refonte').statut).toBe('NON_DEMARRE');
    expect(ligne('Archivage X').statut).toBe('SUSPENDU');
  });

  it('RG-06 : signale la météo manquante d’un projet actif seulement', () => {
    expect(codes(ligne('Portail Registre'))).toContain('METEO_A_RENSEIGNER');
    expect(codes(ligne('Archivage X'))).not.toContain('METEO_A_RENSEIGNER');
    expect(ligne('SIGNA BANQUE-A').meteo).toBe('ROUGE');
  });

  it('accepte les dates vides et signale les dates et le client à renseigner', () => {
    expect(ligne('Survol')).toMatchObject({ dateDebut: null, dateFinPrevue: null });
    expect(codes(ligne('Survol'))).toEqual(
      expect.arrayContaining(['DATES_A_RENSEIGNER', 'CLIENT_A_RENSEIGNER']),
    );
    expect(apercu.resume.fichesACompleter).toBe(27);
  });

  it("ignore l'exemple du modèle dans l'onglet « Échéances »", () => {
    expect(brut.ongletsSecondaires).toEqual([
      { nom: 'Projets en alerte', lignes: 0 },
      { nom: 'Échéances', lignes: 0 },
    ]);
    expect(apercu.anomaliesGenerales.map((a) => a.code)).not.toContain('ONGLET_NON_IMPORTE');
  });

  it('marque « déjà présent » un projet dont le nom normalisé existe en base', () => {
    const second = analyserImport(brut, {
      utilisateurs: UTILISATEURS,
      nomsExistants: new Set(['signa banque-a']),
      prochainNumero: 28,
    });
    expect(second.lignes[0]).toMatchObject({ dejaPresent: true, codePropose: null });
    expect(second.lignes[1]!.codePropose).toBe('P028');
    expect(second.resume.lignesIgnorees).toBe(1);
  });
});

describe('Lecture des cellules', () => {
  it.each([
    [0.98, '0%', 98],
    [1, '0%', 100],
    [98, 'General', 98],
    [0.5, 'General', 50],
    ['98%', null, 98],
    ['0,45', null, 45],
    ['45 %', null, 45],
  ])('avancement %s (%s) → %s', (valeur, format, attendu) => {
    expect(lireAvancement({ valeur, format })).toBe(attendu);
  });

  it('distingue un avancement vide (null) d’un avancement illisible (undefined)', () => {
    expect(lireAvancement({ valeur: null, format: '0%' })).toBeNull();
    expect(lireAvancement({ valeur: 'bientôt', format: null })).toBeUndefined();
    expect(lireAvancement({ valeur: 250, format: null })).toBeUndefined();
  });

  it('lit les dates Excel et les dates JJ/MM/AAAA', () => {
    expect(lireDate({ valeur: new Date('2026-11-15T00:00:00.000Z'), format: 'D/M/YYYY' })).toBe(
      '2026-11-15',
    );
    expect(lireDate({ valeur: '5/3/2027', format: null })).toBe('2027-03-05');
    expect(lireDate({ valeur: '31/02/2027', format: null })).toBeUndefined();
  });
});
