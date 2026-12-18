import { PrismaClient } from '@prisma/client';
import { url } from './database.js';
import { hashPassword } from '../src/auth/password.js';

const db = new PrismaClient({ datasourceUrl: url });
try {
  const data = await Promise.all(
    (
      [
        ['centro', 'CENTRO-OESTE', 'DEMO_CENTRO_PASSWORD', 'AUDITOR'],
        ['norte', 'NORTE', 'DEMO_NORTE_PASSWORD', 'AUDITOR'],
        ['leitor', 'CENTRO-OESTE', 'DEMO_LEITOR_PASSWORD', 'LEITOR'],
      ] as const
    ).map(async ([login, cd_regional, key, papel]) => {
      const password = process.env[key];
      if (!password || password.length < 16 || password.length > 128)
        throw new Error('Confira ' + key);
      return {
        papel,
        login,
        cd_regional,
        senhaHash: await hashPassword(password),
      };
    }),
  );
  await db.usuario.createMany({ data, skipDuplicates: true });
} finally {
  await db.$disconnect();
}
