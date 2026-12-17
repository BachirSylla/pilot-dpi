import type { AlerteResume, Meteo } from '@pilot-dpi/contrats';
import { describe, expect, it } from 'vitest';
import { composerARegarder } from '../a-regarder.js';

const AUJOURDHUI = '2026-12-17';
const date = (jour: string) => new Date(`${jour}T10:00:00.000Z`);

const projet = (
  code: string,
  meteo: Meteo | null,
  surcharge: { avancement?: number; dateFinPrevue?: string; miseAJour?: string } = {},
) => ({
  id: `id-${code}`,
  code,
  nom: `Projet ${code}`,
  meteo,
  avancement: surcharge.avancement ?? 50,
  dateFinPrevue: surcharge.dateFinPrevue ? date(surcharge.dateFinPrevue) : null,
  derniereMiseAJour: date(surcharge.miseAJour ?? '2026-12-15'),
});

const alerte = (
  type: AlerteResume['type'],
  niveau: AlerteResume['niveau'],
  surcharge: Partial<AlerteResume> = {},
): AlerteResume => ({
  id: crypto.randomUUID(),
  type,
  niveau,
  statut: 'ACTIVE',
  message: `Message ${type}`,
  detecteeAt: '2026-12-10T08:00:00.000Z',
  critiqueAt: null,
  resolueAt: null,
  projet: null,
  action: null,
  motif: null,
  ignoreeAt: null,
  ignoreePar: null,
  ...surcharge,
});
const de = (code: string, meteo: Meteo | null = null) => ({ code, nom: `Projet ${code}`, meteo });

describe('« À regarder en premier » : ordre (RG-28, D82)', () => {
  const actifs = [
    // Groupe 3 : orange, recul (le recul le plus ancien d'abord)
    projet('P010', 'ORANGE', { miseAJour: '2026-12-16' }),
    projet('P011', 'VERT', { avancement: 40, miseAJour: '2026-12-12' }),
    // Groupe 2 : alerte critique, date dépassée la plus ancienne d'abord
    projet('P020', 'VERT', { dateFinPrevue: '2026-12-01' }),
    projet('P021', 'VERT', { dateFinPrevue: '2026-11-01' }),
    // Groupe 1 : rouges déjà rouges, puis passés au rouge depuis la dernière réunion
    projet('P030', 'ROUGE', { miseAJour: '2026-12-14' }),
    projet('P031', 'ROUGE', { miseAJour: '2026-12-16' }),
    projet('P032', 'ROUGE', { miseAJour: '2026-12-11' }),
    // Rien à signaler
    projet('P040', 'VERT'),
  ];
  const photo = new Map([
    ['id-P011', { meteo: 'VERT' as const, avancement: 60 }],
    ['id-P030', { meteo: 'ROUGE' as const, avancement: 50 }],
    ['id-P031', { meteo: 'ORANGE' as const, avancement: 50 }],
    ['id-P032', { meteo: 'VERT' as const, avancement: 50 }],
  ]);
  const alertes = [
    alerte('DATE_DEPASSEE', 'CRITIQUE', {
      projet: de('P020', 'VERT'),
      message: 'Fin prévue dépassée de 16 j, mais au vert : date ou météo à mettre à jour',
    }),
    alerte('DATE_DEPASSEE', 'CRITIQUE', { projet: de('P021', 'VERT') }),
    alerte('ACTION_EN_RETARD', 'ATTENTION', {
      projet: de('P040'),
      action: {
        id: 'a1',
        libelle: 'Peu en retard',
        responsable: 'Awa DIALLO',
        echeance: '2026-12-15',
      },
    }),
    alerte('ACTION_EN_RETARD', 'CRITIQUE', {
      projet: de('P040'),
      action: {
        id: 'a2',
        libelle: 'Très en retard',
        responsable: 'Awa DIALLO',
        echeance: '2026-12-01',
      },
    }),
  ];

  const liste = composerARegarder('COORDINATEUR', AUJOURDHUI, actifs, photo, alertes);

  it('rouges passés au rouge, autres rouges, alertes critiques, orange et reculs, actions', () => {
    expect(liste.map((e) => (e.genre === 'ACTION' ? e.titre : e.code))).toEqual([
      'P032', // passé au rouge le 11
      'P031', // passé au rouge le 16
      'P030', // déjà rouge à la dernière réunion
      'P021', // fin dépassée depuis le 1er nov.
      'P020', // fin dépassée depuis le 1er déc.
      'P011', // recul du 12
      'P010', // orange depuis le 16
      'Très en retard',
      'Peu en retard',
    ]);
  });

  it('raisons : date dépassée au vert, passage au rouge, recul', () => {
    const raisons = (code: string) => liste.find((e) => e.code === code)!.raisons;
    expect(raisons('P020')).toEqual([
      'Fin prévue dépassée de 16 j, mais au vert : date ou météo à mettre à jour',
    ]);
    expect(raisons('P032')).toEqual(['Passé au rouge']);
    expect(raisons('P030')).toEqual(['Météo rouge']);
    expect(raisons('P011')).toEqual(['Recul d’avancement : 60 % → 40 %']);
    expect(raisons('P010')).toEqual(['Météo orange']);
  });
});
