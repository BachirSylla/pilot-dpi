import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

/** Hachage des mots de passe en argon2id (algorithme par défaut de @node-rs/argon2). */
@Injectable()
export class HachageMotDePasse {
  hacher(motDePasse: string): Promise<string> {
    return hash(motDePasse);
  }

  async verifier(empreinte: string, motDePasse: string): Promise<boolean> {
    try {
      return await verify(empreinte, motDePasse);
    } catch {
      return false;
    }
  }
}
