import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

function executar(comando, args, cwd = '.') {
  const r = spawnSync(comando, args, { cwd, stdio: 'inherit' });
  if (r.error || r.status !== 0) {
    console.error('Falha em ' + cwd + ' — ' + [comando, ...args].join(' '));
    process.exit(1);
  }
}

executar('docker', ['compose', 'version']);
const existe = existsSync('.env');
let texto = readFileSync(existe ? '.env' : '.env.example', 'utf8');
const atual = parseEnv(texto);
for (const chave of [
  'POSTGRES_PASSWORD',
  'JWT_SECRET',
  'DEMO_CENTRO_PASSWORD',
  'DEMO_NORTE_PASSWORD',
  'DEMO_LEITOR_PASSWORD',
]) {
  if (atual[chave]) continue;
  const linha = chave + '=' + randomBytes(32).toString('hex');
  if (!(chave in atual)) texto += '\n' + linha + '\n';
  else {
    const vazio = new RegExp('^' + chave + '=[ \\t]*$', 'm');
    if (!vazio.test(texto)) throw new Error('Preencha ' + chave + ' no .env');
    texto = texto.replace(vazio, linha);
  }
}
if (existe) chmodSync('.env', 0o600);
if (!existe || texto !== readFileSync('.env', 'utf8')) {
  writeFileSync('.env', texto, { mode: 0o600 });
}
executar('docker', ['compose', 'up', '-d', '--wait', 'postgres']);
for (const pasta of ['backend', 'frontend']) {
  executar('npm', ['ci', '--no-audit', '--no-fund'], pasta);
}
for (const tarefa of ['generate', 'migrate', 'seed', 'check', 'users']) {
  executar('npm', ['run', 'db:' + tarefa], 'backend');
}
console.log(
  'Instalação concluída. Execute npm run dev e abra http://localhost:3000.',
);
console.log('Login centro • senha em DEMO_CENTRO_PASSWORD no .env da raiz.');
