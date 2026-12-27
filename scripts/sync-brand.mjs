import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const source = fileURLToPath(new URL('../packages/brand/assets/brand', import.meta.url));
for (const app of ['foundation', 'cloud', 'ai']) {
  const publicDir = fileURLToPath(new URL('../apps/' + app + '/public', import.meta.url));
  mkdirSync(publicDir, { recursive: true });
  cpSync(source, publicDir + '/brand', { recursive: true });
}
