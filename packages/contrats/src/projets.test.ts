import { describe, expect, it } from 'vitest';
import {
  anomaliesFiche,
  CreerProjetSchema,
  FiltresProjetsSchema,
  verifierReglesProjet,
  type FichePourRegles,
} from './projets.js';

const ficheValide: FichePourRegles = {
  statut: 'EN_COURS',
  meteo: 'VERT',
  avancement: 40,
  dateDebut: '2026-01-01',
  dateFinPrevue: '2026-06-30',
  faitMarquant: null,
  nbActionsOuvertes: 0,
};

const regles = (f: Partial<FichePourRegles>) =>
  verifierReglesProjet({ ...ficheValide, ...f }).map((v) => v.regle);

describe('verifierReglesProjet', () => {
  it('accepte une fiche cohérente', () => {
    expect(regles({})).toEqual([]);
  });

  it('RG-01 : un projet terminé est à 100 %', () => {
    expect(regles({ statut: 'TERMINE', avancement: 65 })).toContain('RG-01');
    expect(regles({ statut: 'TERMINE', avancement: 100 })).toEqual([]);
  });

  it('RG-02 : avancement entier entre 0 et 100', () => {
    expect(regles({ avancement: 101 })).toContain('RG-02');
    expect(regles({ avancement: 12.5 })).toContain('RG-02');
  });

  it('RG-03 : la fin prévue ne précède pas le début', () => {
    expect(regles({ dateFinPrevue: '2025-12-31' })).toContain('RG-03');
  });

  it('RG-06 : météo obligatoire en cours ou en maintenance', () => {
    expect(regles({ meteo: null })).toContain('RG-06');
    expect(regles({ meteo: null, statut: 'EN_MAINTENANCE' })).toContain('RG-06');
    expect(regles({ meteo: null, statut: 'SUSPENDU' })).toEqual([]);
  });

  it('RG-07 : orange ou rouge exigent un fait marquant et une action ouverte', () => {
    expect(regles({ meteo: 'ROUGE' })).toEqual(['RG-07', 'RG-07']);
    expect(
      regles({ meteo: 'ORANGE', faitMarquant: 'Serveur en attente', nbActionsOuvertes: 1 }),
    ).toEqual([]);
  });
});

describe('anomaliesFiche', () => {
  it('liste ce qui reste à compléter après un import', () => {
    expect(
      anomaliesFiche({
        statut: 'EN_COURS',
        meteo: null,
        avancement: 100,
        dateDebut: null,
        dateFinPrevue: null,
        clientId: null,
        aUnResponsablePrincipal: false,
        principalActif: false,
      }),
    ).toEqual([
      'RESPONSABLE_A_DESIGNER',
      'DATES_A_RENSEIGNER',
      'CLIENT_A_RENSEIGNER',
      'METEO_A_RENSEIGNER',
      'TERMINE_OU_MAINTENANCE_A_VERIFIER',
    ]);
  });
});

describe('RG-15 : responsable désactivé', () => {
  const fiche = {
    meteo: 'VERT' as const,
    avancement: 50,
    dateDebut: '2026-01-05',
    dateFinPrevue: '2027-01-05',
    clientId: 'c',
    aUnResponsablePrincipal: true,
  };
  it('un projet en cours dont le principal est désactivé : responsable à désigner', () => {
    expect(anomaliesFiche({ ...fiche, statut: 'EN_COURS', principalActif: false })).toEqual([
      'RESPONSABLE_A_DESIGNER',
    ]);
    expect(anomaliesFiche({ ...fiche, statut: 'EN_COURS', principalActif: true })).toEqual([]);
  });
  it('un projet terminé garde son ancien responsable sans anomalie', () => {
    expect(
      anomaliesFiche({ ...fiche, statut: 'TERMINE', avancement: 100, principalActif: false }),
    ).toEqual([]);
  });
});

describe('CreerProjetSchema', () => {
  it('RG-05 : nom, responsable principal et dates sont obligatoires', () => {
    const resultat = CreerProjetSchema.safeParse({ nom: 'Portail' });
    expect(resultat.success).toBe(false);
    const champs = resultat.error?.issues.map((i) => i.path[0]);
    expect(champs).toEqual(
      expect.arrayContaining(['dateDebut', 'dateFinPrevue', 'responsablePrincipalId']),
    );
  });
});

describe('FiltresProjetsSchema', () => {
  it('lit les filtres multiples et le tri depuis l’URL', () => {
    const filtres = FiltresProjetsSchema.parse({
      statut: 'EN_COURS,SUSPENDU',
      tri: 'avancement:desc',
    });
    expect(filtres.statut).toEqual(['EN_COURS', 'SUSPENDU']);
    expect(filtres.tri).toBe('avancement:desc');
    expect(filtres.page).toBe(1);
  });

  it('refuse un tri inconnu', () => {
    expect(FiltresProjetsSchema.safeParse({ tri: 'budget:asc' }).success).toBe(false);
  });
});
