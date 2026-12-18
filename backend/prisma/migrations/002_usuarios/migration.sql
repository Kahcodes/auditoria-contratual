CREATE TABLE "Usuario" (
 "id" TEXT PRIMARY KEY,
 "login" TEXT NOT NULL UNIQUE,
 "senhaHash" TEXT NOT NULL,
 "cd_regional" TEXT NOT NULL REFERENCES "Regional"("codigo") ON UPDATE CASCADE
);
ALTER TABLE "Decisao" ADD CONSTRAINT "Decisao_autorId_fkey"
 FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON UPDATE CASCADE;
