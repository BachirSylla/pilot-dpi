import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaService } from '../src/commun/prisma/prisma.service.js';
import { creerApplication, creerUtilisateur, viderBase } from './outils.js';

/** La migration contraintes_et_historique est bien appliquée et active. */
describe('Base de données', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await creerApplication();
    prisma = app.get(PrismaService);
    await viderBase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('contient le trigger d’historique, les fonctions métier, la vue delta et les index partiels', async () => {
    const fonctions = await prisma.$queryRaw<{ proname: string }[]>`
      SELECT proname FROM pg_proc WHERE proname IN
        ('fn_historiser', 'cloturer_reunion', 'prochain_code_projet', 'recaler_code_projet')
      ORDER BY proname`;
    expect(fonctions.map((f) => f.proname)).toEqual([
      'cloturer_reunion',
      'fn_historiser',
      'prochain_code_projet',
      'recaler_code_projet',
    ]);
    const triggers = await prisma.$queryRaw<{ tgname: string }[]>`
      SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgname LIKE 'trg_historique_%'`;
    expect(triggers).toHaveLength(6);
    const vues = await prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_views WHERE viewname = 'v_delta_projets'`;
    expect(vues).toHaveLength(1);
    const index = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes WHERE indexname LIKE 'ux_%' ORDER BY indexname`;
    expect(index.map((i) => i.indexname)).toEqual([
      'ux_alertes_cle_active',
      'ux_projet_responsables_un_principal',
    ]);
    expect(await prisma.parametre.count()).toBe(5);
  });

  it('attribue les codes projet par prochain_code_projet()', async () => {
    const [{ code }] = await prisma.$queryRaw<
      [{ code: string }]
    >`SELECT prochain_code_projet() AS code`;
    expect(code).toBe('P001');
  });

  it('le trigger historise une écriture faite par executerEnTantQue, avec son auteur', async () => {
    await viderBase(prisma);
    const auteur = await creerUtilisateur(app, {
      prenom: 'Awa',
      nom: 'Diallo',
      email: 'awa.diallo@pilot-dpi.test',
      role: 'COORDINATEUR',
    });
    const projet = await prisma.executerEnTantQue(auteur.id, (tx) =>
      tx.projet.create({ data: { code: 'P001', nom: 'Portail' } }),
    );
    await prisma.executerEnTantQue(auteur.id, (tx) =>
      tx.projet.update({ where: { id: projet.id }, data: { avancement: 40 } }),
    );
    const lignes = await prisma.historique.findMany({
      where: { entiteId: projet.id },
      orderBy: { id: 'asc' },
    });
    expect(lignes.map((l) => [l.operation, l.champ, l.auteurId])).toEqual([
      ['CREATION', null, auteur.id],
      ['MODIFICATION', 'avancement', auteur.id],
    ]);
    expect(lignes[1]).toMatchObject({ ancienneValeur: '0', nouvelleValeur: '40' });
  });

  it('RG-01 : la base refuse un projet « Terminé » à 65 %', async () => {
    await expect(
      prisma.executerEnTantQue(null, (tx) =>
        tx.projet.create({
          data: { code: 'P999', nom: 'Terminé à 65', statut: 'TERMINE', avancement: 65 },
        }),
      ),
    ).rejects.toThrow(/ck_projets_termine_a_100/);
  });
});
