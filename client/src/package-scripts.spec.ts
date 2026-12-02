import packageJson from '../package.json';

const ENSURE_DEPENDENCIES = 'node scripts/ensure-dependencies.mjs';
const README_SCRIPTS = ['start', 'test', 'lint', 'e2e'];

describe('package scripts', () => {
  it.each(README_SCRIPTS)('installs dependencies before "npm %s" on a fresh clone', (script) => {
    const scripts: Record<string, string> = packageJson.scripts;

    expect(scripts[`pre${script}`]).toBe(ENSURE_DEPENDENCIES);
  });
});
