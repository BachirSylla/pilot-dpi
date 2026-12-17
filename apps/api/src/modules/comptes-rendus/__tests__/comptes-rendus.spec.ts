import {
  type ActionDetail,
  ContenuCompteRenduSchema,
  type ProjetEnSeance,
  type SeanceReunion,
} from '@pilot-dpi/contrats';
import { describe, expect, it } from 'vitest';
import { construireContenu } from '../comptes-rendus.construction.js';
import { estDetaille, rendreCompteRendu } from '../comptes-rendus.gabarit.js';

const awa = { id: 'u-awa', prenom: 'Awa', nom: 'Diallo' };
const moussa = { id: 'u-moussa', prenom: 'Moussa', nom: 'Sarr' };

function action(surcharge: Partial<ActionDetail>): ActionDetail {
  return {
    id: 'a',
    libelle: 'Action',
    statut: 'A_FAIRE',
    echeance: '2026-12-20',
    responsable: awa,
    description: null,
    commentaire: null,
    dateRealisation: null,
    projet: { code: 'P001', nom: 'SIGNA Banque' },
    reunionOrigine: null,
    decisionId: null,
    enRetard: false,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...surcharge,
  };
}

function projet(surcharge: Partial<ProjetEnSeance>): ProjetEnSeance {
  return {
    code: 'P001',
    nom: 'SIGNA Banque',
    client: 'BHS',
    responsables: [
      { ...moussa, principal: false },
      { ...awa, principal: true },
    ],
    etat: { statut: 'EN_COURS', meteo: 'VERT', avancement: 98, dateFinPrevue: '2027-03-15' },
    avant: { statut: 'EN_COURS', meteo: 'VERT', avancement: 80, dateFinPrevue: '2027-03-15' },
    nouveau: false,
    ecartAvancement: 18,
    glissementJours: 0,
    recul: false,
    meteoDegradee: false,
    faitMarquant: 'Recette terminée',
    ordre: 1,
    pointsAbordes: 'Mise en production le 20',
    blocagesEvoques: null,
    traite: true,
    risquesOuverts: [],
    blocagesOuverts: [],
    actionsOuvertes: [],
    ...surcharge,
  };
}

const seance: SeanceReunion = {
  reunion: {
    id: 'r24',
    numero: 24,
    titre: 'Réunion de coordination DPI',
    date: '2026-12-17T10:00:00.000Z',
    lieu: 'Salle Dakar',
    statut: 'CLOTUREE',
    animateur: { id: 'u-mariama', prenom: 'Mariama', nom: 'Diouf' },
    ouverteAt: '2026-12-17T10:02:00.000Z',
    clotureeAt: '2026-12-17T11:30:00.000Z',
    nbProjets: 3,
    nbTraites: 2,
    nbDecisions: 2,
    nbActions: 2,
    ordreDuJour: null,
    secretaire: null,
    reunionPrecedente: { numero: 23, date: '2026-12-03T10:00:00.000Z' },
    participants: [
      { ...awa, presence: 'PRESENT' },
      { id: 'u-aminata', prenom: 'Aminata', nom: 'Ba', presence: 'PRESENT' },
      { ...moussa, presence: 'EXCUSE' },
      { id: 'u-khady', prenom: 'Khady', nom: 'Ndiaye', presence: 'ABSENT' },
    ],
  },
  projets: [
    projet({}),
    projet({
      code: 'P002',
      nom: 'Portail Emploi',
      etat: { statut: 'EN_COURS', meteo: 'ROUGE', avancement: 60, dateFinPrevue: '2027-02-01' },
      avant: { statut: 'EN_COURS', meteo: 'ORANGE', avancement: 60, dateFinPrevue: '2027-01-15' },
      glissementJours: 17,
      traite: false,
      pointsAbordes: null,
    }),
    projet({
      code: 'P003',
      nom: 'Orbis <Entreprise>',
      etat: { statut: 'NON_DEMARRE', meteo: null, avancement: 0, dateFinPrevue: null },
      avant: null,
      nouveau: true,
    }),
  ],
  actionsPrecedentes: {
    reunion: { numero: 23, date: '2026-12-03T10:00:00.000Z' },
    bilan: { faites: 1, enCours: 0, aFaire: 2, enRetard: 1, annulees: 0 },
    ouvertes: [],
  },
  blocagesTransverses: [
    {
      id: 'b1',
      libelle: 'Accès VPN client',
      categorie: 'TECHNIQUE',
      dateOuverture: '2026-12-01',
      projets: [
        { code: 'P001', nom: 'SIGNA Banque' },
        { code: 'P002', nom: 'Portail Emploi' },
      ],
    },
  ],
  pointsDivers: [
    { id: 'pd', ordre: 1, sujet: 'Congés de fin d’année', contenu: 'Planning à envoyer' },
  ],
  decisions: [
    {
      id: 'd1',
      libelle: 'Mise en production validée',
      description: null,
      projet: { code: 'P001', nom: 'SIGNA Banque' },
      createdAt: '2026-12-17T10:20:00.000Z',
    },
    {
      id: 'd2',
      libelle: 'Réunion décalée au mardi',
      description: null,
      projet: null,
      createdAt: '2026-12-17T11:20:00.000Z',
    },
  ],
  actions: [
    action({ id: 'n2', libelle: 'Préparer la bascule', echeance: '2026-12-22' }),
    action({
      id: 'n1',
      libelle: 'Prévenir la banque',
      echeance: '2026-12-19',
      responsable: moussa,
    }),
  ],
};

const actionsReunionPrecedente = [
  action({ id: 'p1', libelle: 'Faite', statut: 'FAITE' }),
  action({ id: 'p2', libelle: 'En retard', enRetard: true, echeance: '2026-12-10' }),
  action({ id: 'p3', libelle: 'Reportée', statut: 'EN_COURS', echeance: '2026-12-30' }),
  action({ id: 'p4', libelle: 'Annulée', statut: 'ANNULEE' }),
];

const contenu = construireContenu({
  seance,
  actionsReunionPrecedente,
  prochaine: {
    id: 'r25',
    numero: 25,
    titre: 'Réunion de coordination DPI',
    date: '2026-12-31T10:00:00.000Z',
    lieu: null,
    statut: 'PLANIFIEE',
    animateur: { id: 'u-mariama', prenom: 'Mariama', nom: 'Diouf' },
    ouverteAt: null,
    clotureeAt: null,
    nbProjets: 0,
    nbTraites: 0,
    nbDecisions: 0,
    nbActions: 0,
  },
});

describe('Contenu du compte rendu (F4)', () => {
  it('respecte le schéma partagé', () => {
    expect(ContenuCompteRenduSchema.safeParse(contenu).success).toBe(true);
  });

  it('en-tête : animateur, présents (ordre alphabétique), absents et excusés', () => {
    expect(contenu.reunion).toMatchObject({ numero: 24, animateur: 'Mariama DIOUF' });
    expect(contenu.presences).toEqual({
      presents: ['Aminata BA', 'Awa DIALLO'],
      absents: ['Khady NDIAYE'],
      excuses: ['Moussa SARR'],
    });
  });

  it('synthèse : météos, statuts, nouveaux et passés au rouge', () => {
    expect(contenu.synthese.parMeteo).toEqual({ VERT: 1, ORANGE: 0, ROUGE: 1, SANS: 1 });
    expect(contenu.synthese.parStatut).toMatchObject({ EN_COURS: 2, NON_DEMARRE: 1, TERMINE: 0 });
    expect(contenu.synthese.nouveaux.map((p) => p.code)).toEqual(['P003']);
    expect(contenu.synthese.passesAuRouge.map((p) => p.code)).toEqual(['P002']);
  });

  it('suivi des actions de la réunion précédente : faites, en retard, reportées', () => {
    const libelles = (l: { libelle: string }[]) => l.map((a) => a.libelle);
    expect(contenu.actionsPrecedentes.reunionNumero).toBe(23);
    expect(libelles(contenu.actionsPrecedentes.faites)).toEqual(['Faite']);
    expect(libelles(contenu.actionsPrecedentes.enRetard)).toEqual(['En retard']);
    expect(libelles(contenu.actionsPrecedentes.reportees)).toEqual(['Reportée']);
  });

  it('par projet : principal en tête, delta, décisions et actions du projet', () => {
    const [p1, p2] = contenu.projets;
    expect(p1).toMatchObject({
      responsables: 'Awa DIALLO, Moussa SARR',
      avancement: 98,
      avancementAvant: 80,
      decisions: ['Mise en production validée'],
    });
    expect(p1!.actions.map((a) => a.libelle)).toEqual([
      'Prévenir la banque',
      'Préparer la bascule',
    ]);
    expect(p2).toMatchObject({ traite: false, meteoAvant: 'ORANGE', glissementJours: 17 });
  });

  it('blocages transverses, points divers, décisions générales, récapitulatif et prochaine réunion', () => {
    expect(contenu.blocagesTransverses).toEqual([
      { libelle: 'Accès VPN client', projets: ['P001', 'P002'] },
    ]);
    expect(contenu.decisionsGenerales).toEqual(['Réunion décalée au mardi']);
    expect(contenu.nouvellesActions.map((a) => a.echeance)).toEqual(['2026-12-19', '2026-12-22']);
    expect(contenu.prochaineReunion).toMatchObject({ numero: 25 });
  });
});

describe('Gabarit HTML du compte rendu (D23)', () => {
  const html = rendreCompteRendu(contenu, {
    statut: 'BROUILLON',
    version: 1,
    pourPdf: false,
    genereLe: '2026-12-17T11:30:00.000Z',
  });

  it('suit l’ordre des sections de F4', () => {
    const titres = [
      'Participants',
      'Synthèse',
      'Suivi des actions de la réunion n° 23',
      'Projets',
      'Blocages transverses',
      'Points divers',
      'Récapitulatif des nouvelles actions',
      'Prochaine réunion',
    ];
    const positions = titres.map((t) => html.indexOf(`</span>${t}`));
    expect(positions.every((p) => p > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('présents en liste à colonnes, un nom par ligne, par ordre alphabétique', () => {
    const noms = ['Awa DIALLO', 'Pape MBAYE', 'Moussa SARR', 'Khady NDIAYE'];
    const rendu = rendreCompteRendu(
      { ...contenu, presences: { ...contenu.presences, presents: noms } },
      { statut: 'BROUILLON', version: 1, pourPdf: false, genereLe: '2026-12-17T11:30:00.000Z' },
    );
    expect(rendu).toContain(`<ul class="noms">${noms.map((n) => `<li>${n}</li>`).join('')}</ul>`);
  });

  it('échappe le texte saisi et signale le brouillon', () => {
    expect(html).toContain('Orbis &lt;Entreprise&gt;');
    expect(html).not.toContain('Orbis <Entreprise>');
    expect(html).toContain('Brouillon');
    expect(html).toContain('Projet non abordé en séance.');
  });

  it('ne charge aucune ressource externe', () => {
    const pdf = rendreCompteRendu(contenu, {
      statut: 'DIFFUSE',
      version: 2,
      pourPdf: true,
      genereLe: '2026-12-17T11:30:00.000Z',
    });
    expect(pdf).not.toMatch(/(src|href)="https?:/);
    expect(pdf).not.toMatch(/url\(https?:/);
    expect(pdf).toContain('Version 2');
  });
});

describe('Compte rendu court', () => {
  const immobile = {
    ...contenu.projets[0]!,
    code: 'P009',
    nom: 'Projet immobile',
    traite: false,
    pointsAbordes: null,
    blocagesEvoques: null,
    decisions: [],
    actions: [],
    avancement: 50,
    avancementAvant: 50,
    meteo: 'VERT' as const,
    meteoAvant: 'VERT' as const,
    glissementJours: 0,
    nouveau: false,
  };

  it('carte complète pour un projet abordé ou qui a changé, tableau compact sinon', () => {
    expect(contenu.projets.every(estDetaille)).toBe(true);
    expect(estDetaille(immobile)).toBe(false);
    expect(estDetaille({ ...immobile, avancement: 55 })).toBe(true);
    expect(estDetaille({ ...immobile, meteo: 'ORANGE' })).toBe(true);
    expect(estDetaille({ ...immobile, glissementJours: 10 })).toBe(true);
    expect(estDetaille({ ...immobile, traite: true })).toBe(true);
  });

  it('les projets sans changement tiennent dans « Autres projets »', () => {
    const html = rendreCompteRendu(
      { ...contenu, projets: [...contenu.projets, immobile] },
      { statut: 'DIFFUSE', version: 1, pourPdf: true, genereLe: '2026-12-17T11:30:00.000Z' },
    );
    expect(html).toContain('Autres projets, sans changement (1)');
    expect(html.match(/<article class="projet">/g)).toHaveLength(3);
    expect(html).toContain('Projet immobile');
    // Rien ne se perd : client, statut, fin prévue et fait marquant restent dans le tableau
    expect(html).toMatch(/Projet immobile<div[^>]*>BHS · En cours · fin prévue 15 mars 2027/);
    expect(html).toContain('Recette terminée');
  });
});
