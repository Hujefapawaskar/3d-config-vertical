/**
 * Runs Vitest with the given arguments:
 *   npm test                 run all tests once
 *   npm test -- src/lib      run some of them
 *   npm run test:watch       watch mode
 *
 * Windows: when the project path has a lower-case drive letter (c:\…, as some editor terminals report
 * the working directory), Vitest loads its runner twice and every test file fails with "failed to find
 * the runner". Vitest is therefore started from paths whose drive letter is upper case.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const upperCaseDrive = (path: string) =>
  /^[a-z]:/.test(path) ? path.charAt(0).toUpperCase() + path.slice(1) : path;

const require = createRequire(import.meta.url);
const vitestPackageJson = upperCaseDrive(require.resolve('vitest/package.json'));
const { bin } = JSON.parse(readFileSync(vitestPackageJson, 'utf8')) as { bin: { vitest: string } };
const vitestCli = join(dirname(vitestPackageJson), bin.vitest);

const result = spawnSync(process.execPath, [vitestCli, ...process.argv.slice(2)], {
  cwd: upperCaseDrive(process.cwd()),
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
