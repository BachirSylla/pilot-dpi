import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { urlBaseDeTest } from './base-de-test.js';

process.env.DATABASE_URL = urlBaseDeTest();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'secret-de-test-de-trente-deux-caracteres-au-moins';
process.env.SERVIR_WEB = 'false';
// Les PDF produits par les tests vont dans le dossier temporaire du système
process.env.STOCKAGE_DOSSIER = join(tmpdir(), 'pilot-dpi-tests', 'fichiers');
process.env.URL_WEB = 'http://localhost:5173';
