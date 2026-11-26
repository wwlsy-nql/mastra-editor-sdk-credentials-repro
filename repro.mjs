import assert from 'node:assert/strict';
import { createOpenAI } from '@ai-sdk/openai';
import { Agent } from '@mastra/core/agent';
import { Mastra } from '@mastra/core/mastra';
import { MastraServer } from '@mastra/hono';
import { Hono } from 'hono';

delete process.env.OPENAI_API_KEY;
const sdkKey = 'sdk-fixture';
const suggestion = { new_prompt: 'Reply in one sentence.', explanation: 'Added a length limit.' };
let providerCalls = 0;

const provider = createOpenAI({
  apiKey: sdkKey,
  baseURL: 'https://example.invalid/v1',
  fetch: async (_url, init) => {
    providerCalls++;
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer ' + sdkKey);
    return Response.json({
      id: 'fixture',
      object: 'chat.completion',
      created: 1,
      model: 'gpt-4o-mini',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: JSON.stringify(suggestion) },
        finish_reason: 'stop',
      }],
      usage: { prompt_tokens: 5, completion_tokens: 10, total_tokens: 15 },
    });
  },
});

const agent = new Agent({
  id: 'demo',
  name: 'Demo',
  instructions: 'Answer briefly.',
  model: provider.chat('gpt-4o-mini'),
});
const mastra = new Mastra({ agents: { demo: agent }, logger: false });
const app = new Hono();
await new MastraServer({ app, mastra }).init();

async function enhance() {
  const before = providerCalls;
  const response = await app.request('/api/agents/demo/instructions/enhance', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ instructions: 'Answer briefly.', comment: 'Specify a length limit.' }),
  });
  return { status: response.status, calls: providerCalls - before, body: await response.json() };
}

try {
  const direct = await agent.generate('Suggest a shorter instruction.');
  assert.ok(direct.text);
  assert.equal(providerCalls, 1);
  console.log('agent.generate(), env unset: success, provider calls =', providerCalls);

  const withoutEnv = await enhance();
  console.log('Editor, env unset: HTTP', withoutEnv.status, 'provider calls =', withoutEnv.calls);
  console.log(withoutEnv.body.error);
  assert.equal(withoutEnv.status, 400);
  assert.equal(withoutEnv.calls, 0);
  assert.match(withoutEnv.body.error, /No model with a configured API key found/);

  process.env.OPENAI_API_KEY = 'different-env-fixture';
  const withEnv = await enhance();
  console.log('Editor, env set: HTTP', withEnv.status, 'provider calls =', withEnv.calls);
  assert.equal(withEnv.status, 200);
  assert.equal(withEnv.calls, 1);
  assert.deepEqual(withEnv.body, suggestion);
} finally {
  await mastra.shutdown();
}
