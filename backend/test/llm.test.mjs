import test from 'node:test';
import assert from 'node:assert/strict';
process.env.AI_PROVIDER = 'claude'; process.env.ANTHROPIC_API_KEY = 'test-key';
const { llmFetch, toAnthropicBody, fromAnthropic, stripFence, llmConfigured, provider } = await import('../lib/llm.js');
const { costFromUsage } = await import('../lib/ai-budget.js');

test('toAnthropicBody: system tách riêng, luân phiên vai, JSON mode', () => {
  const b = toAnthropicBody({ model: 'gpt-5-mini', max_completion_tokens: 1234, reasoning_effort: 'low', response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: 'S' }, { role: 'assistant', content: 'a0' }, { role: 'user', content: 'u1' }, { role: 'user', content: 'u2' }] }, 'fast');
  assert.equal(b.model, 'claude-haiku-5-5'); assert.equal(b.max_tokens, 1234);
  assert.match(b.system, /^S/); assert.match(b.system, /JSON/);
  assert.deepEqual(b.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.match(b.messages[2].content, /u1\n\nu2/);
  assert.equal(toAnthropicBody({ messages: [{ role: 'user', content: 'x' }] }, 'smart').model, 'claude-sonnet-5-5');
});
test('fromAnthropic + stripFence + giá', () => {
  const r = fromAnthropic({ model: 'claude-haiku-5-5', content: [{ type: 'text', text: '```json\n{"a":1}\n```' }], usage: { input_tokens: 1000, output_tokens: 500 } }, true);
  assert.equal(r.choices[0].message.content, '{"a":1}');
  assert.deepEqual([r.usage.prompt_tokens, r.usage.completion_tokens], [1000, 500]);
  assert.ok(Math.abs(costFromUsage('gpt-5-mini', r.usage) - (1000 * 1 + 500 * 5) / 1e6) < 1e-9);
  assert.equal(stripFence('{"x":2}'), '{"x":2}');
});
test('llmFetch gọi Anthropic và trả hình OpenAI; 529 → 503', async () => {
  assert.equal(provider(), 'claude'); assert.ok(llmConfigured());
  const real = globalThis.fetch; let seen;
  globalThis.fetch = async (url, init) => { seen = { url, init }; return new Response(JSON.stringify({ content: [{ type: 'text', text: 'xin chào' }], usage: { input_tokens: 3, output_tokens: 2 }, model: 'claude-sonnet-5-5' }), { status: 200 }); };
  const r = await llmFetch('https://api.openai.com/v1/chat/completions', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }), _tier: 'smart' });
  const j = await r.json();
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages'); assert.equal(seen.init.headers['x-api-key'], 'test-key');
  assert.equal(JSON.parse(seen.init.body).model, 'claude-sonnet-5-5'); assert.equal(j.choices[0].message.content, 'xin chào');
  globalThis.fetch = async () => new Response('{"error":"overloaded"}', { status: 529 });
  const r2 = await llmFetch('u', { body: '{}' }); assert.equal(r2.ok, false); assert.equal(r2.status, 503);
  globalThis.fetch = real;
});
