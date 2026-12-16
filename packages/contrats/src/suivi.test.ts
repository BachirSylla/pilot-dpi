import { describe, expect, it } from 'vitest';
import { CreerBlocageSchema } from './blocages.js';
import { peutMettreAJourProjet } from './droits.js';
import { CHAMPS_HISTORIQUE, CHAMPS_HISTORIQUE_BUDGET } from './historique.js';
import { MajFicheSchema, ResponsablesProjetSchema, suggererFinDeProjet } from './projets.js';
import { CreerJalonSchema, ModifierJalonSchema } from './suivi.js';

const ID_R = '0d5d146e-101d-40d6-8a91-ba55f1ece6fc';
const ID_AUTRE = '134bf1b4-04db-4354-a5e6-50943bf66529';

describe('droits de mise à jour d’un projet', () => {
  it('le coordinateur met à jour tous les projets', () => {
    expect(peutMettreAJourProjet({ id: ID_AUTRE, role: 'COORDINATEUR' }, [ID_R])).toBe(true);
  });
  it('un responsable ne met à jour que les siens (principal ou co-responsable)', () => {
    expect(peutMettreAJourProjet({ id: ID_R, role: 'RESPONSABLE' }, [ID_AUTRE, ID_R])).toBe(true);
    expect(peutMettreAJourProjet({ id: ID_R, role: 'RESPONSABLE' }, [ID_AUTRE])).toBe(false);
  });
  it('un membre ne met jamais à jour un projet, même s’il y est rattaché', () => {
    expect(peutMettreAJourProjet({ id: ID_R, role: 'MEMBRE' }, [ID_R])).toBe(false);
  });
});

describe('MajFicheSchema', () => {
  const base = {
    statut: 'EN_COURS',
    meteo: 'VERT',
    avancement: 80,
    faitMarquant: '  ',
    dateDebut: null,
    dateFinPrevue: '2027-03-15',
  };
  it('un fait marquant vide devient null (champ effacé)', () => {
    expect(MajFicheSchema.parse(base).faitMarquant).toBeNull();
  });
  it('RG-02 : refuse un avancement décimal ou hors bornes', () => {
    expect(MajFicheSchema.safeParse({ ...base, avancement: 80.5 }).success).toBe(false);
    expect(MajFicheSchema.safeParse({ ...base, avancement: 101 }).success).toBe(false);
  });
  it('accepte une action à créer (RG-07)', () => {
    const r = MajFicheSchema.parse({
      ...base,
      meteo: 'ROUGE',
      nouvelleAction: {
        libelle: 'Relancer le client',
        responsableId: ID_R,
        echeance: '2027-01-10',
      },
    });
    expect(r.nouvelleAction?.libelle).toBe('Relancer le client');
  });
});

describe('RG-09 : suggestion de fin de projet', () => {
  it('suggère « Terminé » ou « En maintenance » à 100 % en cours', () => {
    expect(suggererFinDeProjet({ statut: 'EN_COURS', avancement: 100 })).toBe(true);
    expect(suggererFinDeProjet({ statut: 'EN_COURS', avancement: 99 })).toBe(false);
    expect(suggererFinDeProjet({ statut: 'EN_MAINTENANCE', avancement: 100 })).toBe(false);
  });
});

describe('RG-04 : responsables', () => {
  it('le principal ne peut pas être aussi co-responsable', () => {
    const r = ResponsablesProjetSchema.safeParse({
      responsablePrincipalId: ID_R,
      coResponsableIds: [ID_R],
    });
    expect(r.success).toBe(false);
  });
});

describe('jalons', () => {
  it('RG-03 : la fin prévue ne précède pas le début', () => {
    expect(
      CreerJalonSchema.safeParse({
        libelle: 'Recette',
        dateDebut: '2027-02-01',
        dateFinPrevue: '2027-01-15',
      }).success,
    ).toBe(false);
    expect(ModifierJalonSchema.safeParse({ statut: 'ATTEINT' }).success).toBe(true);
  });
});

describe('blocages', () => {
  it('normalise les codes projet', () => {
    expect(CreerBlocageSchema.parse({ libelle: 'Serveurs', projets: ['p002'] }).projets).toEqual([
      'P002',
    ]);
  });
});

describe('historique', () => {
  it('les champs de budget sont bien déclarés (pour être masqués hors coordinateur)', () => {
    for (const champ of CHAMPS_HISTORIQUE_BUDGET) {
      expect(CHAMPS_HISTORIQUE.projets[champ]?.type).toBe('montant');
    }
  });
});
