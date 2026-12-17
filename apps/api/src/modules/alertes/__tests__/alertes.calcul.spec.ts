import { describe, expect, it } from 'vitest';
import {
  calculerAlertes,
  type DonneesAlertes,
  joursEntre,
  type Seuils,
} from '../alertes.calcul.js';

const AUJOURDHUI = '2026-12-16';
const SEUILS: Seuils = {
  rappelJoursAvantReunion: 2,
  stagnationReunions: 2,
  blocageFinPourcent: 90,
  blocageFinJours: 30,
};

type ProjetTest = DonneesAlertes['projets'][number];
const projet = (surcharge: Partial<ProjetTest> = {}): ProjetTest => ({
  id: 'p1',
  code: 'P001',
  statut: 'EN_COURS',
  meteo: 'VERT',
  avancement: 40,
  dateFinPrevue: '2027-06-30',
  ficheAJour: true,
  nbActionsOuvertes: 1,
  snapshots: [],
  ...surcharge,
});
const donnees = (surcharge: Partial<DonneesAlertes> = {}): DonneesAlertes => ({
  projets: [],
  jalons: [],
  actions: [],
  reunions: [],
  ...surcharge,
});
const types = (d: DonneesAlertes, s = SEUILS) =>
  calculerAlertes(d, s, AUJOURDHUI).map((a) => `${a.type}:${a.niveau}`);

describe('Calcul des alertes (docs/04-regles-metier.md §4)', () => {
  it('un projet en ordre ne déclenche rien', () => {
    expect(types(donnees({ projets: [projet()] }))).toEqual([]);
  });

  it('FICHE_NON_A_JOUR : réunion dans 2 jours au plus, fiche pas à jour, projet non terminé', () => {
    const reunion = { id: 'r5', numero: 5, jour: '2026-12-18' };
    const p = projet({ ficheAJour: false });
    expect(types(donnees({ projets: [p], reunions: [reunion] }))).toEqual([
      'FICHE_NON_A_JOUR:ATTENTION',
    ]);
    const [alerte] = calculerAlertes(
      donnees({ projets: [p], reunions: [reunion] }),
      SEUILS,
      AUJOURDHUI,
    );
    expect(alerte!.cle).toBe('FICHE_NON_A_JOUR:p1:r5');
    expect(alerte!.message).toContain('réunion n° 5');
    // Trop loin, fiche à jour, projet terminé : rien
    expect(
      types(donnees({ projets: [p], reunions: [{ ...reunion, jour: '2026-12-19' }] })),
    ).toEqual([]);
    expect(types(donnees({ projets: [projet()], reunions: [reunion] }))).toEqual([]);
    expect(
      types(
        donnees({
          projets: [projet({ ficheAJour: false, statut: 'TERMINE', avancement: 100 })],
          reunions: [reunion],
        }),
      ),
    ).toEqual([]);
  });

  it('PROJET_STAGNANT : avancement identique sur les 2 dernières photos et aujourd’hui', () => {
    const photos = [
      { avancement: 40, jour: '2026-12-03' },
      { avancement: 40, jour: '2026-11-19' },
    ];
    expect(types(donnees({ projets: [projet({ snapshots: photos })] }))).toEqual([
      'PROJET_STAGNANT:ATTENTION',
    ]);
    // Une seule photo, un avancement qui bouge, un projet non EN_COURS : rien
    expect(types(donnees({ projets: [projet({ snapshots: photos.slice(0, 1) })] }))).toEqual([]);
    expect(types(donnees({ projets: [projet({ avancement: 45, snapshots: photos })] }))).toEqual(
      [],
    );
    expect(
      types(donnees({ projets: [projet({ statut: 'EN_MAINTENANCE', snapshots: photos })] })),
    ).toEqual([]);
  });

  it('BLOQUE_EN_FIN : au-dessus de 90 % depuis plus de 30 jours (premier snapshot de la série)', () => {
    const p = projet({
      avancement: 98,
      snapshots: [
        { avancement: 98, jour: '2026-12-03' },
        { avancement: 95, jour: '2026-11-05' },
        { avancement: 80, jour: '2026-10-22' },
      ],
    });
    const [alerte] = calculerAlertes(donnees({ projets: [p] }), SEUILS, AUJOURDHUI);
    expect(alerte).toMatchObject({ type: 'BLOQUE_EN_FIN', niveau: 'ATTENTION' });
    expect(alerte!.message).toContain('5 nov. 2026');
    // Série trop courte (16 jours), ou projet à 100 %
    expect(
      types(
        donnees({
          projets: [
            projet({ avancement: 98, snapshots: [{ avancement: 98, jour: '2026-11-30' }] }),
          ],
        }),
      ),
    ).toEqual([]);
    expect(types(donnees({ projets: [{ ...p, avancement: 100 }] }))).toEqual([]);
  });

  it('DATE_DEPASSEE : critique, sauf projet terminé ou suspendu', () => {
    const p = projet({ dateFinPrevue: '2026-12-15' });
    expect(types(donnees({ projets: [p] }))).toEqual(['DATE_DEPASSEE:CRITIQUE']);
    expect(types(donnees({ projets: [projet({ dateFinPrevue: AUJOURDHUI })] }))).toEqual([]);
    expect(types(donnees({ projets: [{ ...p, statut: 'SUSPENDU' }] }))).toEqual([]);
  });

  it('DATE_DEPASSEE au vert : le message demande de corriger la date ou la météo', () => {
    const messages = (meteo: 'VERT' | 'ORANGE') =>
      calculerAlertes(
        donnees({ projets: [projet({ meteo, dateFinPrevue: '2026-12-10' })] }),
        SEUILS,
        AUJOURDHUI,
      ).map((a) => a.message);
    expect(messages('VERT')).toEqual([
      `Fin prévue dépassée de ${joursEntre('2026-12-10', AUJOURDHUI)} j, mais au vert : date ou météo à mettre à jour`,
    ]);
    expect(messages('ORANGE')).toEqual(['Fin prévue le 10 déc. 2026, dépassée']);
  });

  it('JALON_EN_RETARD : jalon à venir ou en cours dont la date est passée', () => {
    const jalon = {
      id: 'j1',
      projetId: 'p1',
      libelle: 'Recette',
      dateFinPrevue: '2026-12-10',
      statut: 'EN_COURS' as const,
    };
    const [alerte] = calculerAlertes(
      donnees({ projets: [projet()], jalons: [jalon] }),
      SEUILS,
      AUJOURDHUI,
    );
    expect(alerte).toMatchObject({
      type: 'JALON_EN_RETARD',
      cle: 'JALON_EN_RETARD:j1',
      projetId: 'p1',
    });
    expect(types(donnees({ jalons: [{ ...jalon, statut: 'ATTEINT' }] }))).toEqual([]);
  });

  it('METEO_SANS_ACTION : rouge → critique, orange → attention', () => {
    expect(types(donnees({ projets: [projet({ meteo: 'ROUGE', nbActionsOuvertes: 0 })] }))).toEqual(
      ['METEO_SANS_ACTION:CRITIQUE'],
    );
    expect(
      types(donnees({ projets: [projet({ meteo: 'ORANGE', nbActionsOuvertes: 0 })] })),
    ).toEqual(['METEO_SANS_ACTION:ATTENTION']);
    expect(types(donnees({ projets: [projet({ meteo: 'ROUGE' })] }))).toEqual([]);
  });

  it('ACTION_EN_RETARD : attention, puis critique au-delà de 7 jours de retard', () => {
    const action = { id: 'a1', projetId: 'p1', statut: 'A_FAIRE' as const, echeance: '2026-12-09' };
    expect(types(donnees({ actions: [action] }))).toEqual(['ACTION_EN_RETARD:ATTENTION']);
    expect(types(donnees({ actions: [{ ...action, echeance: '2026-12-08' }] }))).toEqual([
      'ACTION_EN_RETARD:CRITIQUE',
    ]);
    expect(types(donnees({ actions: [{ ...action, echeance: AUJOURDHUI }] }))).toEqual([]);
    expect(types(donnees({ actions: [{ ...action, statut: 'FAITE' }] }))).toEqual([]);
  });

  it('joursEntre', () => {
    expect(joursEntre('2026-12-09', '2026-12-16')).toBe(7);
    expect(joursEntre('2026-12-16', '2026-12-16')).toBe(0);
  });
});
