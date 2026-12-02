import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('node_modules')) {
  execSync('npm ci', { stdio: 'inherit' });
}
