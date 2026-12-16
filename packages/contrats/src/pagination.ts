import { z } from 'zod';

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  taille: z.coerce.number().int().min(1).max(200).default(50),
});

/** Réponse paginée : `?page=1&taille=50`. */
export interface Page<T> {
  elements: T[];
  total: number;
  page: number;
  taille: number;
}
