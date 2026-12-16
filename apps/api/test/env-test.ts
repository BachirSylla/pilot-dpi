import { urlBaseDeTest } from './base-de-test.js';

process.env.DATABASE_URL = urlBaseDeTest();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'secret-de-test-de-trente-deux-caracteres-au-moins';
process.env.SERVIR_WEB = 'false';
