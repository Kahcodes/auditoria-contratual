import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

config({
  path: fileURLToPath(new URL('../../.env', import.meta.url)),
  quiet: true,
});
const { POSTGRES_PASSWORD, POSTGRES_PORT = '5432' } = process.env;
if (!POSTGRES_PASSWORD) throw new Error('Configure POSTGRES_PASSWORD na raiz');
export const url = `postgresql://auditoria:${encodeURIComponent(POSTGRES_PASSWORD)}@127.0.0.1:${POSTGRES_PORT}/auditoria`;
