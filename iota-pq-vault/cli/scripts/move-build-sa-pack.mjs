import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'move', 'smart_accounts_pack');
const res = spawnSync('iota', ['move', 'build'], { cwd: root, stdio: 'inherit', shell: true });
process.exit(res.status ?? 1);