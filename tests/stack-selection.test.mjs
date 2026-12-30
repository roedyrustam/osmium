import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { detectRecommendedPacks } from '../scripts/lib/skill-packs.mjs';
import { detectProjectStack } from '../scripts/project-detector.mjs';
import { generateWorkspaceProfile, syncWorkspaceProfileWithGitDiff } from '../scripts/lib/workspace-profile.mjs';

async function project(t, deps) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vibes-stack-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const dependencies = Object.fromEntries(deps.map((d) => [d, '1']));
  await fs.writeFile(path.join(dir, 'package.json'), JSON.stringify({ dependencies }));
  return dir;
}

test('scoped packages and tailwindcss select their packs', async (t) => {
  for (const [dep, pack] of [
    ['@modelcontextprotocol/sdk', 'ai-mcp'],
    ['@google/genai', 'ai-mcp'],
    ['@tauri-apps/api', 'mobile-3d'],
    ['tailwindcss', 'fullstack']
  ]) {
    const { packs } = await detectRecommendedPacks(await project(t, [dep]));
    assert.ok(packs.includes(pack), `${dep} -> ${pack}`);
  }
});

test('lookalike package names do not trigger skills', async (t) => {
  const dir = await project(t, ['airtable', 'exponential-backoff', 'nextra-theme']);
  const { recommendedSkills } = await detectProjectStack(dir);
  for (const skill of ['vercel-ai-sdk-expert', 'mobile-expo-expert', 'nextjs-app-router-expert']) {
    assert.ok(!recommendedSkills.includes(skill), skill);
  }
});

test('core skills and changed-file signals survive the maxSkills cap', async (t) => {
  const dir = await project(t, ['next', 'hono', 'drizzle-orm', 'ai', 'stripe', 'vitest', 'expo', 'three']);
  const profile = await generateWorkspaceProfile(dir, { maxSkills: 5 });
  assert.ok(profile.activeSkills.includes('anti-slop'));
  const synced = await syncWorkspaceProfileWithGitDiff(dir, {
    changedFiles: ['src/main.rs', 'cmd/main.go'], maxSkills: 8, dryRun: true
  });
  for (const skill of ['anti-slop', 'rust-programming-expert', 'go-programming-expert']) {
    assert.ok(synced.activeSkills.includes(skill), skill);
  }
});
