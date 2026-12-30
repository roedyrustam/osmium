import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../cli/vibes.mjs', import.meta.url));

test('vibes fix reports findings it cannot fix instead of claiming the file is clean', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vibes-fix-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.writeFile(path.join(dir, 'one.sql'), 'CREATE TABLE a (id int);\n');
  const run = (...args) => execFileSync(process.execPath, [CLI, 'fix', 'one.sql', ...args], { cwd: dir, encoding: 'utf8' });

  const text = run();
  assert.doesNotMatch(text, /No safe auto-fixes needed/);
  assert.match(text, /DB_MISSING_RLS_ON_TABLE/);
  assert.ok(JSON.parse(run('--json')).remainingFindings.length > 0);
});
