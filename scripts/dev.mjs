import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const processes = [];
let isShuttingDown = false;

function startWorkspace(name, scriptName) {
  const command = isWindows ? 'cmd.exe' : 'npm';
  const args = isWindows
    ? ['/c', 'npm', 'run', scriptName, `--workspace=${name}`]
    : ['run', scriptName, `--workspace=${name}`];

  const child = spawn(command, args, {
    stdio: 'inherit',
  });

  child.on('exit', (code) => {
    if (!isShuttingDown && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });

  processes.push(child);
  return child;
}

function shutdown(exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  for (const proc of processes) {
    if (!proc.killed) {
      proc.kill('SIGTERM');
    }
  }

  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

startWorkspace('server', 'dev');
startWorkspace('client', 'dev');
