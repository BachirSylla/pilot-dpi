import { Test } from '@nestjs/testing';
import { ReponseSanteSchema } from '@pilot-dpi/contrats';
import { SanteController } from '../sante.controller.js';

describe('SanteController', () => {
  it('renvoie une réponse conforme au contrat partagé', async () => {
    const module = await Test.createTestingModule({
      controllers: [SanteController],
    }).compile();

    const reponse = module.get(SanteController).verifier();

    expect(ReponseSanteSchema.parse(reponse).statut).toBe('ok');
  });
});
