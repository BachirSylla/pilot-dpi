import { Prisma } from '../../../generated/prisma/client.js';
import { estFicheAJour, versProjetResume } from '../projets.mapper.js';

const projet = {
  id: '9d7b1f8e-0000-4000-8000-000000000001',
  code: 'P001',
  nom: 'Portail Emploi',
  description: null,
  clientId: null,
  statut: 'EN_COURS' as const,
  meteo: 'VERT' as const,
  priorite: 'MOYENNE' as const,
  avancement: 40,
  dateDebut: new Date('2026-01-05T00:00:00.000Z'),
  dateFinPrevue: new Date('2026-06-30T00:00:00.000Z'),
  dateFinReelle: null,
  chargeEstimeeJH: null,
  budgetPrevu: new Prisma.Decimal(25_000_000),
  budgetConsomme: new Prisma.Decimal(4_000_000),
  faitMarquant: null,
  derniereMiseAJour: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  client: null,
  responsables: [],
};

describe('versProjetResume', () => {
  it('RG-12 : le coordinateur reçoit le budget', () => {
    const resume = versProjetResume(projet, { role: 'COORDINATEUR', derniereCloture: null });
    expect(resume.budgetPrevu).toBe(25_000_000);
    expect(resume.budgetConsomme).toBe(4_000_000);
  });

  it.each(['RESPONSABLE', 'MEMBRE'] as const)(
    'RG-12 : le budget est retiré de la réponse pour le rôle %s',
    (role) => {
      const resume = versProjetResume(projet, { role, derniereCloture: null });
      expect(resume).not.toHaveProperty('budgetPrevu');
      expect(resume).not.toHaveProperty('budgetConsomme');
      expect(JSON.stringify(resume)).not.toContain('25000000');
    },
  );

  it('formate les dates sans heure et calcule les anomalies de la fiche', () => {
    const resume = versProjetResume(projet, { role: 'MEMBRE', derniereCloture: null });
    expect(resume.dateDebut).toBe('2026-01-05');
    expect(resume.anomalies).toEqual(['RESPONSABLE_A_DESIGNER', 'CLIENT_A_RENSEIGNER']);
  });
});

describe('estFicheAJour', () => {
  const cloture = new Date('2026-12-04T12:00:00Z');

  it('sans réunion clôturée : à jour dès que la fiche a été validée une fois', () => {
    expect(estFicheAJour(null, null)).toBe(false);
    expect(estFicheAJour(new Date('2026-01-01'), null)).toBe(true);
  });

  it('à jour seulement si validée après la clôture de la dernière réunion', () => {
    expect(estFicheAJour(new Date('2026-12-03'), cloture)).toBe(false);
    expect(estFicheAJour(new Date('2026-12-10'), cloture)).toBe(true);
  });
});
