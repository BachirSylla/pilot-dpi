import { z } from 'zod';

/** Réponse de `GET /api/v1/sante` : l'API est démarrée et répond. */
export const ReponseSanteSchema = z.object({
  statut: z.literal('ok'),
  application: z.literal('pilot-dpi-api'),
  version: z.string(),
  horodatage: z.iso.datetime(),
});

export type ReponseSante = z.infer<typeof ReponseSanteSchema>;
