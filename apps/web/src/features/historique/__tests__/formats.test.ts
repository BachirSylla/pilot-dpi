import type { EvenementHistorique } from '@pilot-dpi/contrats';
import { decrireChangement, formaterValeur, titreEvenement } from '../formats.ts';

const evenement = (surcharge: Partial<EvenementHistorique>): EvenementHistorique => ({
  id: '1',
  date: '2026-12-16T10:00:00.000Z',
  auteur: null,
  entite: 'projets',
  operation: 'MODIFICATION',
  objet: null,
  validation: false,
  changements: [],
  ...surcharge,
});

describe('libellés de l’historique', () => {
  it('formate chaque type de valeur', () => {
    expect(formaterValeur('pourcentage', '98')).toBe('98\u00a0%');
    expect(formaterValeur('date', '2027-03-15')).toBe('15 mars 2027');
    expect(formaterValeur('meteo', 'ROUGE')).toBe('Rouge');
    expect(formaterValeur('statutJalon', 'ATTEINT')).toBe('Atteint');
    expect(formaterValeur('montant', '25000000')).toMatch(
      /^25[\u00a0\u202f]000[\u00a0\u202f]000\u00a0FCFA$/,
    );
    expect(formaterValeur('texte', null)).toBe('vide');
  });

  it('décrit un changement avec avant et après', () => {
    expect(
      decrireChangement({
        champ: 'avancement',
        libelle: 'Avancement',
        type: 'pourcentage',
        avant: '80',
        apres: '98',
      }),
    ).toBe('Avancement : 80\u00a0% → 98\u00a0%');
  });

  it('titre les événements de façon lisible', () => {
    expect(titreEvenement(evenement({ validation: true }))).toBe('Fiche validée : rien de nouveau');
    expect(
      titreEvenement(evenement({ entite: 'jalons', operation: 'CREATION', objet: 'Recette' })),
    ).toBe('Jalon ajouté : Recette');
    expect(
      titreEvenement(
        evenement({
          entite: 'projet_responsables',
          operation: 'SUPPRESSION',
          objet: 'Awa DIALLO (principal)',
        }),
      ),
    ).toBe('Responsable retiré : Awa DIALLO (principal)');
    expect(
      titreEvenement(evenement({ entite: 'actions', operation: 'CREATION', objet: 'Relancer' })),
    ).toBe('Action ajoutée : Relancer');
  });
});
