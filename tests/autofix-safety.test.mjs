import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySafeAutoFixes } from '../scripts/lib/guard-autofix.mjs';
import { evaluateContextualSkillGuards } from '../scripts/skill-rules-engine.mjs';

const fix = (code) => applySafeAutoFixes(code, 'form.tsx').code;

test('useFormStatus stays in react-dom when useFormState moves to react', () => {
  const out = fix("import { useFormState, useFormStatus } from 'react-dom';\nuseFormState(f, null);\n");
  assert.equal(out, "import { useActionState } from 'react';\nimport { useFormStatus } from 'react-dom';\nuseActionState(f, null);\n");
});

test('strings stay intact after regex literals and JSX apostrophes', () => {
  for (const lead of ["const q = /'/g;", "<p>Don't</p>;", 'const r = s.replace(/["`]/g, "");']) {
    const out = fix(`${lead}\nconst label = 'useFormState';\nuseFormState(f);\n`);
    assert.equal(out, `${lead}\nconst label = 'useFormState';\nuseActionState(f);\n`, lead);
  }
});

test('commented-out imports and ReactDOM member access are not rewritten', () => {
  const src = "/*\nimport { useFormState } from 'react-dom';\n*/\nReactDOM.useFormState(f);\n";
  assert.equal(fix(src), src);
});

test('RLS autofix keeps quoted names and honors ALTER TABLE IF EXISTS', async () => {
  const run = async (code) => {
    const { findings } = await evaluateContextualSkillGuards({ code, filePath: 'schema.sql' });
    return applySafeAutoFixes(code, 'schema.sql', findings).code;
  };
  const quoted = await run('CREATE TABLE "Order Items" (id int);\nCREATE TABLE public."Users" (id int);\n');
  assert.ok(quoted.includes('ALTER TABLE "Order Items" ENABLE ROW LEVEL SECURITY;'));
  assert.ok(quoted.includes('ALTER TABLE public."Users" ENABLE ROW LEVEL SECURITY;'));

  const enabled = 'CREATE TABLE a (id int);\nCREATE TABLE b (id int);\nALTER TABLE IF EXISTS a ENABLE ROW LEVEL SECURITY;\nALTER TABLE b ENABLE ROW LEVEL SECURITY;\n';
  assert.equal(await run(enabled), enabled);
});
