import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = '3000';
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(rootDir, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite');

function findPortPids(port) {
  try {
    return execFileSync('lsof', ['-tiTCP:' + port, '-sTCP:LISTEN'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\n')
      .map((pid) => pid.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function clearPort(port) {
  const pids = findPortPids(port);
  for (const pid of pids) {
    try {
      process.kill(Number(pid), 'SIGKILL');
      console.log(`Cleared port ${port} by stopping PID ${pid}.`);
    } catch (error) {
      console.warn(`Could not stop PID ${pid} on port ${port}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

clearPort(PORT);

if (!existsSync(viteBin)) {
  console.error('Vite binary was not found. Run npm install first.');
  process.exit(1);
}

const child = spawn(viteBin, ['--host', '0.0.0.0', '--port', PORT, '--strictPort'], {
  cwd: rootDir,
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
