import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

const bridge = spawn('npx', ['tsx', 'scripts/ui-bridge.ts'], {
  cwd: cliRoot,
  shell: true,
  stdio: 'inherit',
  detached: process.platform !== 'win32',
});

bridge.unref?.();

setTimeout(() => {
  const open =
    process.platform === 'win32'
      ? spawn('cmd', ['/c', 'start', 'http://127.0.0.1:5173'], { shell: true, stdio: 'ignore' })
      : spawn('xdg-open', ['http://127.0.0.1:5173'], { stdio: 'ignore' });
  open.unref?.();
}, 1500);

const ui = spawn('npx', ['vite', '--config', 'vite.config.ts'], {
  cwd: cliRoot,
  shell: true,
  stdio: 'inherit',
});

ui.on('exit', (code) => {
  try {
    process.kill(bridge.pid);
  } catch {
    /* ignore */
  }
  process.exit(code ?? 0);
});