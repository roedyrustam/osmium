import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callHttpLlmProvider } from '../scripts/lib/execution-backends.mjs';
import { resolveWorkerModelAssignment } from '../scripts/swarm-dispatcher.mjs';

test('Claude requests send a plain model ID with effort as a separate field', async () => {
  const assignment = resolveWorkerModelAssignment(
    { skill: 'doku-payment-gateway', name: 'FinTech', thinkingBudget: 32768 }, 'fintech-payment-sentinel', { id: 'deep' }
  );
  let body;
  await callHttpLlmProvider({
    backend: 'anthropic-api',
    model: assignment.anthropicModel,
    effort: assignment.anthropicEffort,
    prompt: 'x',
    apiKey: 'test-key',
    fetchImpl: async (_url, init) => {
      body = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: 'ok' }] }) };
    }
  });
  assert.equal(body.model, 'claude-sonnet-5-5');
  assert.deepEqual(body.output_config, { effort: 'high' });
  assert.equal(body.thinking, undefined);
});
