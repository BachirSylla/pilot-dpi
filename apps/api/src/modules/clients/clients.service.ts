import { Injectable } from '@nestjs/common';
import type { ClientResume, CreerClient, ModifierClient } from '@pilot-dpi/contrats';
import { conflit, introuvable } from '../../commun/erreurs/erreurs.js';
import { PrismaService } from '../../commun/prisma/prisma.service.js';
import type { Client } from '../../generated/prisma/client.js';

const versClientResume = (c: Client): ClientResume => ({
  id: c.id,
  nom: c.nom,
  sigle: c.sigle,
  secteur: c.secteur,
  actif: c.actif,
});

/** Module propriétaire de la table `clients`. */
@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async lister(): Promise<ClientResume[]> {
    const clients = await this.prisma.client.findMany({ orderBy: { nom: 'asc' } });
    return clients.map(versClientResume);
  }

  async existe(id: string): Promise<boolean> {
    return (await this.prisma.client.count({ where: { id } })) > 0;
  }

  async creer(auteurId: string, donnees: CreerClient): Promise<ClientResume> {
    if (await this.prisma.client.findUnique({ where: { nom: donnees.nom } })) {
      throw conflit(`Le client « ${donnees.nom} » existe déjà.`);
    }
    const client = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.client.create({ data: donnees }),
    );
    return versClientResume(client);
  }

  async modifier(auteurId: string, id: string, donnees: ModifierClient): Promise<ClientResume> {
    if (!(await this.existe(id))) throw introuvable('Client introuvable.');
    const client = await this.prisma.executerEnTantQue(auteurId, (tx) =>
      tx.client.update({ where: { id }, data: donnees }),
    );
    return versClientResume(client);
  }
}
