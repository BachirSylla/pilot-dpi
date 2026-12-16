import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ApercuImport, Page, ProjetResume, ResultatImport } from '@pilot-dpi/contrats';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { RACINE_DEPOT } from '../src/config/configuration.js';
import { connecter, creerApplication, creerUtilisateur, viderBase } from './outils.js';

const FICHIER = resolve(RACINE_DEPOT, 'docs/annexes/exemple-import-fictif.xlsx');

const RESPONSABLES = [
  'Awa Diallo',
  'Moussa Sarr',
  'Fatou Ndoye',
  'Ibou Kane',
  'Aminata Ba',
  'Ousmane Fall',
  'Coumba Seck',
  'Lamine Diop',
  'Pape Mbaye',
  'Rokhaya Sow',
  'Modou Cisse',
  'Astou Faye',
  'Mame Thiam',
];

describe('Import Excel (F10)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let coordinateur: TestAgent;
  let contenu: Buffer;
  let idCoordinateur: string;

  beforeAll(async () => {
    app = await creerApplication();
    prisma = app.get(PrismaService);
    await viderBase(prisma);
    contenu = await readFile(FICHIER);
    idCoordinateur = (
      await creerUtilisateur(app, {
        prenom: 'Mariama',
        nom: 'Diouf',
        email: 'coordinateur@pilot-dpi.test',
        role: 'COORDINATEUR',
      })
    ).id;
    for (const nomComplet of RESPONSABLES) {
      const [prenom, nom] = nomComplet.split(' ') as [string, string];
      await creerUtilisateur(app, {
        prenom,
        nom,
        email: `${prenom}.${nom}@pilot-dpi.test`.toLowerCase(),
        role: 'RESPONSABLE',
      });
    }
    coordinateur = await connecter(app, 'coordinateur@pilot-dpi.test');
  });

  afterAll(async () => {
    await app.close();
  });

  const apercu = async () =>
    (
      await coordinateur
        .post('/api/v1/import/projets/apercu')
        .attach('fichier', contenu, 'exemple-import-fictif.xlsx')
        .expect(200)
    ).body as ApercuImport;

  it('est réservé au coordinateur', async () => {
    const responsable = await connecter(app, 'awa.diallo@pilot-dpi.test');
    await responsable
      .post('/api/v1/import/projets/apercu')
      .attach('fichier', contenu, 'exemple-import-fictif.xlsx')
      .expect(403);
  });

  it('refuse un fichier qui n’est pas un .xlsx', async () => {
    const reponse = await coordinateur
      .post('/api/v1/import/projets/apercu')
      .attach('fichier', Buffer.from('a;b'), 'projets.csv')
      .expect(400);
    expect(reponse.body.message).toMatch(/xlsx/);
  });

  it('commence par un aperçu, sans rien écrire', async () => {
    const resultat = await apercu();
    expect(resultat.resume).toMatchObject({
      lignesLues: 27,
      projetsACreer: 27,
      responsablesInconnus: 2,
    });
    expect(resultat.responsablesInconnus.map((r) => r.texte).sort()).toEqual([
      'Babacar NIANG',
      'Ndeye GAYE',
    ]);
    expect(await prisma.projet.count()).toBe(0);
  });

  it('confirme : crée les 27 projets P001 à P027 en une transaction, avec les choix du coordinateur', async () => {
    const { responsablesInconnus } = await apercu();
    const gaye = responsablesInconnus.find((r) => r.texte === 'Ndeye GAYE')!;
    const niang = responsablesInconnus.find((r) => r.texte === 'Babacar NIANG')!;
    const idAwa = (
      await prisma.utilisateur.findUniqueOrThrow({ where: { email: 'awa.diallo@pilot-dpi.test' } })
    ).id;
    const decisions = {
      responsables: {
        [gaye.cle]: {
          type: 'CREER',
          prenom: 'Ndeye',
          nom: 'Gaye',
          email: 'ndeye.gaye@pilot-dpi.test',
        },
        [niang.cle]: { type: 'ASSOCIER', utilisateurId: idAwa },
      },
    };

    const reponse = await coordinateur
      .post('/api/v1/import/projets/confirmer')
      .field('decisions', JSON.stringify(decisions))
      .attach('fichier', contenu, 'exemple-import-fictif.xlsx')
      .expect(201);
    const resultat = reponse.body as ResultatImport;

    expect(resultat).toMatchObject({
      projetsCrees: 27,
      premierCode: 'P001',
      dernierCode: 'P027',
      fichesACompleter: 27,
    });
    expect(resultat.utilisateursCrees).toHaveLength(1);
    expect(resultat.utilisateursCrees[0]).toMatchObject({ email: 'ndeye.gaye@pilot-dpi.test' });

    const liste = (await coordinateur.get('/api/v1/projets?taille=100').expect(200))
      .body as Page<ProjetResume>;
    expect(liste.total).toBe(27);
    const parNom = (nom: string) => liste.elements.find((p) => p.nom === nom)!;
    expect(parNom('SIGNA BANQUE-A')).toMatchObject({
      code: 'P001',
      avancement: 98,
      meteo: 'ROUGE',
    });
    expect(parNom('SIGNA BANQUE-A').anomalies).toContain('RESPONSABLE_A_DESIGNER');
    expect(parNom('SIGNA SAAS')).toMatchObject({ statut: 'TERMINE', avancement: 100 });
    expect(parNom('E-Facturation').responsables[0]).toMatchObject({
      prenom: 'Ndeye',
      principal: true,
    });
    expect(parNom('Chambre H').responsables[0]).toMatchObject({ prenom: 'Awa' });
    expect(parNom('OutilBloc').responsables.map((r) => [r.prenom, r.principal])).toEqual([
      ['Mame', true],
      ['Lamine', false],
    ]);
    expect(parNom('Orbis Link').anomalies).toContain('TERMINE_OU_MAINTENANCE_A_VERIFIER');
  });

  it("l'historique garde le coordinateur comme auteur de l'import", async () => {
    const creations = await prisma.historique.count({
      where: { entite: 'projets', operation: 'CREATION', auteurId: idCoordinateur },
    });
    expect(creations).toBe(27);
  });

  it('RG-11 : la séquence des codes est recalée après l’import', async () => {
    const [{ code }] = await prisma.$queryRaw<
      [{ code: string }]
    >`SELECT prochain_code_projet() AS code`;
    expect(code).toBe('P028');
  });

  it('un second import marque les 27 projets « déjà présents » et les ignore', async () => {
    const resultat = await apercu();
    expect(resultat.resume).toMatchObject({ projetsACreer: 0, lignesIgnorees: 27 });
    expect(resultat.lignes.every((l) => l.anomalies[0]?.code === 'DEJA_PRESENT')).toBe(true);
  });
});
