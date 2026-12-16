import { Injectable, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { entreeInvalide } from '../erreurs/erreurs.js';

/**
 * Valide une entrée (corps, paramètres, requête) avec un schéma de `@pilot-dpi/contrats`.
 * Usage : `@Body(new ZodValidationPipe(CreerProjetSchema)) corps: CreerProjet`
 */
@Injectable()
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(valeur: unknown): z.output<T> {
    const resultat = this.schema.safeParse(valeur);
    if (resultat.success) return resultat.data;
    const details = resultat.error.issues.map((i) => ({
      champ: i.path.join('.') || '(entrée)',
      message: i.message,
    }));
    throw entreeInvalide(details[0]?.message ?? 'Entrée invalide.', details);
  }
}
