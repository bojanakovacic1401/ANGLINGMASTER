import { spawnSync } from 'node:child_process';
const prefix = process.env.TEST_DB_NAME ?? 'AnglingMaster_security_test';
if (!/^[A-Za-z0-9_]+_security_test$/.test(prefix)) throw new Error('Use an isolated TEST_DB_NAME ending in _security_test.');
const files = ['security', 'security-fixes', 'contact', 'wishlist', 'concurrency'];
for (const [i, name] of files.entries()) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-concurrency=1', `tests/${name}.integration.test.ts`], {
    stdio: 'inherit', env: { ...process.env, TEST_DB_NAME: `${prefix.slice(0, 30)}_${Date.now()}_${i}_security_test` }
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
