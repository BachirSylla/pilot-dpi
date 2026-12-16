import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ApercuImport } from '@pilot-dpi/contrats';
import ExcelJS from 'exceljs';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

const binaire = (agent: TestAgent, url: string) =>
  agent
    .get(url)
    .buffer(true)
    .parse((res, fin) => {
      const morceaux: Buffer[] = [];
      res.on('data', (m: Buffer) => morceaux.push(m));
      res.on('end', () => fin(null, Buffer.concat(morceaux)));
    })
    .expect(200);

async function lireClasseur(contenu: Buffer) {
  const classeur = new ExcelJS.Workbook();
  await classeur.xlsx.load(contenu as unknown as ArrayBuffer);
  const feuille = classeur.getWorksheet('Récapitulatif')!;
  const ligne = (n: number) => (feuille.getRow(n).values as unknown[]).slice(1);
  return { feuille, ligne };
}

/** Export Excel (F10) : format de colonnes actuel, filtres, budget (RG-12), relu par l'import. */
describe('Export Excel des projets', () => {
  let app: NestExpressApplication;
  let coordinateur: TestAgent;
  let awa: TestAgent;

  beforeAll(async () => {
    app = await creerApplication();
    await viderBase(app.get(PrismaService));
    await creerUtilisateur(app, {
      prenom: 'Mariama',
      nom: 'Diouf',
      email: 'coordinateur@pilot-dpi.test',
      role: 'COORDINATEUR',
    });
    const awaId = (
      await creerUtilisateur(app, {
        prenom: 'Awa',
        nom: 'Diallo',
        email: 'awa.diallo@pilot-dpi.test',
        role: 'RESPONSABLE',
      })
    ).id;
    const moussaId = (
      await creerUtilisateur(app, {
        prenom: 'Moussa',
        nom: 'Sarr',
        email: 'moussa.sarr@pilot-dpi.test',
        role: 'RESPONSABLE',
      })
    ).id;
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
    awa = await connecter(app, 'awa.diallo@pilot-dpi.test');
    await coordinateur
      .post('/api/v1/projets')
      .send({
        nom: 'SIGNA Banque',
        dateDebut: '2026-01-05',
        dateFinPrevue: '2027-03-15',
        responsablePrincipalId: awaId,
        statut: 'EN_COURS',
        meteo: 'VERT',
        avancement: 98,
        faitMarquant: 'Recette terminée',
        budgetPrevu: 25_000_000,
        budgetConsomme: 12_500_000,
      })
      .expect(201);
    const p2 = await coordinateur
      .post('/api/v1/projets')
      .send({
        nom: 'Portail Emploi',
        dateDebut: '2026-02-01',
        dateFinPrevue: '2027-06-30',
        responsablePrincipalId: moussaId,
        statut: 'EN_COURS',
        meteo: 'VERT',
        avancement: 40,
      })
      .expect(201);
    await coordinateur
      .put(`/api/v1/projets/${p2.body.code}/responsables`)
      .send({ responsablePrincipalId: moussaId, coResponsableIds: [awaId] })
      .expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('les colonnes du fichier actuel, une ligne par projet, puis TOTAL / MOYENNE', async () => {
    const reponse = await binaire(coordinateur, '/api/v1/export/projets');
    expect(reponse.headers['content-disposition']).toMatch(
      /recapitulatif-projets-\d{4}-\d{2}-\d{2}\.xlsx/,
    );
    const { ligne } = await lireClasseur(reponse.body as Buffer);
    expect(ligne(15)).toEqual([
      'N°',
      'Projet',
      'Responsable',
      'Début',
      'Fin prévue',
      'Avancement (%)',
      'Météo',
      'Statut',
      'Commentaire / fait marquant',
      'Budget prévu (FCFA)',
      'Consommé (FCFA)',
    ]);
    const [n, nom, responsable, debut, fin, avancement, meteo, statut, fait, budget, consomme] =
      ligne(16);
    expect([n, nom, responsable, avancement, meteo, statut, fait, budget, consomme]).toEqual([
      1,
      'SIGNA Banque',
      'Awa DIALLO',
      0.98,
      'Vert',
      'En cours',
      'Recette terminée',
      25_000_000,
      12_500_000,
    ]);
    expect((debut as Date).toISOString().slice(0, 10)).toBe('2026-01-05');
    expect((fin as Date).toISOString().slice(0, 10)).toBe('2027-03-15');
    expect(ligne(17)[2]).toBe('Moussa SARR / Awa DIALLO');
    expect(ligne(18)[1]).toBe('TOTAL / MOYENNE');
  });

  it('les filtres de la liste s’appliquent et sont rappelés en tête', async () => {
    const reponse = await binaire(coordinateur, '/api/v1/export/projets?recherche=emploi');
    const { ligne, feuille } = await lireClasseur(reponse.body as Buffer);
    expect(ligne(16)[1]).toBe('Portail Emploi');
    expect(ligne(17)[1]).toBe('TOTAL / MOYENNE');
    expect(feuille.getCell('C4').value).toBe('filtrés : recherche « emploi »');
  });

  it('RG-12 : sans les colonnes de budget pour un responsable', async () => {
    const reponse = await binaire(awa, '/api/v1/export/projets');
    const { ligne } = await lireClasseur(reponse.body as Buffer);
    expect(ligne(15)).toHaveLength(9);
    expect(ligne(15)).not.toContain('Budget prévu (FCFA)');
  });

  it('le fichier exporté se relit par l’import : mêmes projets, reconnus comme déjà présents', async () => {
    const reponse = await binaire(coordinateur, '/api/v1/export/projets');
    const apercu = (
      await coordinateur
        .post('/api/v1/import/projets/apercu')
        .attach('fichier', reponse.body as Buffer, 'recapitulatif.xlsx')
        .expect(200)
    ).body as ApercuImport;
    expect(apercu.ligneEntete).toBe(15);
    expect(apercu.lignes.map((l) => [l.nom, l.dejaPresent, l.avancement])).toEqual([
      ['SIGNA Banque', true, 98],
      ['Portail Emploi', true, 40],
    ]);
    expect(apercu.lignes[1]!.responsables.map((r) => r.texte)).toEqual([
      'Moussa SARR',
      'Awa DIALLO',
    ]);
    expect(apercu.lignes[0]).toMatchObject({
      budgetPrevu: 25_000_000,
      faitMarquant: 'Recette terminée',
    });
  });
});
