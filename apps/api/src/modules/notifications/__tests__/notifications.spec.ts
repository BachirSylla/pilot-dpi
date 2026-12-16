import { describe, expect, it } from 'vitest';
import { versTexte } from '../canaux.js';
import { gabaritCompteRendu, gabaritRappel, gabaritRelance } from '../gabarits.js';
import { decalerJour, motifRelance } from '../planification.service.js';

describe('Relances d’actions (§5)', () => {
  // 2026-12-14 est un lundi
  it('la veille de l’échéance (RELANCE_ACTION_JOURS_AVANT = 1)', () => {
    expect(motifRelance('2026-12-17', '2026-12-16', 1)).toBe('BIENTOT');
    expect(motifRelance('2026-12-18', '2026-12-16', 2)).toBe('BIENTOT');
  });

  it('le lendemain de l’échéance si l’action n’est pas faite', () => {
    expect(motifRelance('2026-12-15', '2026-12-16', 1)).toBe('ECHUE');
  });

  it('puis chaque lundi tant qu’elle est en retard', () => {
    expect(motifRelance('2026-12-01', '2026-12-14', 1)).toBe('EN_RETARD');
    expect(motifRelance('2026-12-01', '2026-12-16', 1)).toBeNull();
  });

  it('rien les autres jours', () => {
    expect(motifRelance('2026-12-30', '2026-12-16', 1)).toBeNull();
    expect(motifRelance('2026-12-16', '2026-12-16', 1)).toBeNull();
  });

  it('décale un jour au-delà des mois', () => {
    expect(decalerJour('2026-12-31', 1)).toBe('2027-01-01');
    expect(decalerJour('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('Gabarits des e-mails', () => {
  const reunion = {
    numero: 24,
    titre: 'Réunion de coordination DPI',
    date: '2026-12-18T10:00:00.000Z',
    lieu: 'Salle Dakar',
    ordreDuJour: null,
  };

  it('rappel : un seul e-mail listant tous les projets, fiches à mettre à jour d’abord', () => {
    const { sujet, contenu } = gabaritRappel({
      prenom: 'Awa',
      reunion,
      projets: [
        { code: 'P001', nom: 'SIGNA Banque', ficheAJour: true },
        { code: 'P003', nom: 'Orbis', ficheAJour: false },
      ],
      lien: 'http://localhost:5173/projets',
    });
    expect(sujet).toBe('1 fiche à mettre à jour avant la réunion du 18 déc. 2026');
    expect(contenu.indexOf('P003')).toBeLessThan(contenu.indexOf('P001'));
    expect(contenu).toContain('href="http://localhost:5173/projets"');
  });

  it('relance : le retard passe dans le sujet', () => {
    const { sujet } = gabaritRelance({
      prenom: 'Awa',
      actions: [
        { libelle: 'A', echeance: '2026-12-15', projet: 'P001', motif: 'ECHUE' },
        { libelle: 'B', echeance: '2026-12-17', projet: null, motif: 'BIENTOT' },
      ],
      lien: 'http://localhost:5173/mes-actions',
    });
    expect(sujet).toBe('1 action en retard');
  });

  it('compte rendu corrigé : la version est annoncée', () => {
    const { sujet } = gabaritCompteRendu({
      prenom: 'Awa',
      numero: 24,
      date: reunion.date,
      version: 2,
      nomFichier: 'compte-rendu-reunion-24-v2.pdf',
      lien: 'http://localhost:5173/reunions/24/compte-rendu',
    });
    expect(sujet).toBe('Compte rendu de la réunion n° 24 · version 2 du 18 déc. 2026');
  });

  it('les noms saisis sont échappés et la version texte reste lisible', () => {
    const { contenu } = gabaritRappel({
      prenom: '<b>Awa</b>',
      reunion,
      projets: [{ code: 'P001', nom: 'R&D', ficheAJour: false }],
      lien: 'http://localhost:5173/projets',
    });
    expect(contenu).toContain('&lt;b&gt;Awa&lt;/b&gt;');
    const texte = versTexte(contenu);
    expect(texte).toContain('Bonjour <b>Awa</b>');
    expect(texte).toContain('R&D');
    expect(texte).toContain('Mettre à jour mes fiches : http://localhost:5173/projets');
  });
});
