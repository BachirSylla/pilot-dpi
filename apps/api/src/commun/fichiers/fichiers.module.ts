import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { Global, Inject, Injectable, Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import type { Browser } from 'puppeteer';
import { CONFIGURATION, type Configuration } from '../../config/configuration.js';

/**
 * Points d'extension (docs/05-architecture.md) : stockage des fichiers et génération de
 * PDF derrière une interface, pour pouvoir les remplacer (S3, autre moteur) ou les
 * simuler dans les tests.
 */
export interface StockageFichiers {
  enregistrer(chemin: string, contenu: Buffer): Promise<string>;
  lire(chemin: string): Promise<Buffer>;
}
export const STOCKAGE_FICHIERS = Symbol('STOCKAGE_FICHIERS');

export interface GenerateurPdf {
  depuisHtml(html: string): Promise<Buffer>;
}
export const GENERATEUR_PDF = Symbol('GENERATEUR_PDF');

/** Fichiers sur le disque local (volume Docker en production), sous STOCKAGE_DOSSIER. */
@Injectable()
export class StockageDisqueLocal implements StockageFichiers {
  private readonly racine: string;

  constructor(@Inject(CONFIGURATION) config: Configuration) {
    this.racine = resolve(config.STOCKAGE_DOSSIER);
  }

  private chemin(relatif: string): string {
    const complet = resolve(this.racine, relatif);
    const r = relative(this.racine, complet);
    if (r.startsWith('..') || isAbsolute(r))
      throw new Error(`Chemin hors du stockage : ${relatif}`);
    return complet;
  }

  async enregistrer(chemin: string, contenu: Buffer): Promise<string> {
    const complet = this.chemin(chemin);
    await mkdir(dirname(complet), { recursive: true });
    await writeFile(complet, contenu);
    return chemin;
  }

  lire(chemin: string): Promise<Buffer> {
    return readFile(this.chemin(chemin));
  }
}

/**
 * PDF par Puppeteer (D23), à partir du même HTML que l'aperçu. Un seul navigateur sans
 * interface, lancé à la première demande et fermé avec l'application. Aucun accès réseau :
 * le gabarit est autonome (styles et polices intégrés).
 */
@Injectable()
export class GenerateurPdfPuppeteer implements GenerateurPdf, OnModuleDestroy {
  private readonly journal = new Logger(GenerateurPdfPuppeteer.name);
  private navigateur?: Promise<Browser>;

  private obtenirNavigateur(): Promise<Browser> {
    this.navigateur ??= import('puppeteer').then((p) =>
      p.default.launch({
        // Chromium du système dans l'image Docker (PUPPETEER_EXECUTABLE_PATH), sinon celui de Puppeteer
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      }),
    );
    return this.navigateur;
  }

  async depuisHtml(html: string): Promise<Buffer> {
    const navigateur = await this.obtenirNavigateur();
    const page = await navigateur.newPage();
    try {
      // Le gabarit ne charge rien de l'extérieur : toute requête est refusée
      await page.setRequestInterception(true);
      page.on('request', (r) => (r.url().startsWith('data:') ? r.continue() : r.abort()));
      await page.setContent(html, { waitUntil: 'load' });
      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '16mm', bottom: '18mm', left: '14mm', right: '14mm' },
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate:
          '<div style="font-size:8px;width:100%;text-align:center;color:#646d7b">' +
          '<span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      });
      return Buffer.from(pdf);
    } finally {
      await page.close();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.navigateur) return;
    try {
      await (await this.navigateur).close();
    } catch (erreur) {
      this.journal.warn(`Fermeture du navigateur PDF : ${String(erreur)}`);
    }
  }
}

@Global()
@Module({
  providers: [
    { provide: STOCKAGE_FICHIERS, useClass: StockageDisqueLocal },
    { provide: GENERATEUR_PDF, useClass: GenerateurPdfPuppeteer },
  ],
  exports: [STOCKAGE_FICHIERS, GENERATEUR_PDF],
})
export class FichiersModule {}
