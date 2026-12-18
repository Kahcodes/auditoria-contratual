import { spawn, execFileSync } from 'node:child_process';

execFileSync('docker', ['compose', 'up', '-d', '--wait', 'postgres'], {
  stdio: 'inherit',
});
const processos = [];
let encerrando = false;
function parar(codigo) {
  if (encerrando) return;
  encerrando = true;
  process.exitCode = codigo;
  for (const filho of processos) {
    // Cada grupo inclui o npm e o servidor que ele iniciou.
    try {
      process.kill(-filho.pid, 'SIGTERM');
    } catch (erro) {
      if (erro.code !== 'ESRCH') throw erro;
    }
  }
}
for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, () => parar(0));
for (const [cwd, args] of [
  ['backend', ['run', 'start:dev']],
  [
    'frontend',
    ['run', 'dev', '--', '--port', process.env.FRONTEND_PORT ?? '3000'],
  ],
]) {
  const env = { ...process.env };
  if (cwd === 'backend') env.PORT = process.env.API_PORT ?? '3001';
  const filho = spawn('npm', args, {
    cwd,
    env,
    stdio: 'inherit',
    detached: true,
  });
  processos.push(filho);
  filho.on('exit', (codigo) => parar(codigo ?? 1));
}
