import { defineConfig } from 'prisma/config';
import { url } from './prisma/database.js';
process.env.DATABASE_URL = url;
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
});
