/**
 * llm.js — chọn nhà cung cấp MÔ HÌNH CHỮ cho dict: Claude (Anthropic) hoặc OpenAI.
 *
 * Chọn bằng biến môi trường:
 *   AI_PROVIDER = claude | openai   (không đặt: có ANTHROPIC_API_KEY → claude, ngược lại → openai)
 *   ANTHROPIC_API_KEY               khoá Anthropic (dùng chung với workbench)
 *   CLAUDE_MODEL_FAST               mô hình nhanh/rẻ cho tra cứu, điền thuật ngữ, dịch…  (mặc định claude-haiku-5-5)
 *   CLAUDE_MODEL_SMART              mô hình cho chat Giáo sư (Lão sư)                      (mặc định claude-sonnet-5-5)
 *
 * Cách dùng: các nơi đang gọi `fetch(<openai>/v1/chat/completions, {...})` chỉ cần đổi thành `llmFetch(url, init, { tier })`.
 * Khi provider = claude, hàm dịch thân yêu cầu kiểu OpenAI sang Anthropic Messages và trả lại đối tượng giống Response với
 * `json()` có hình OpenAI ({choices:[{message:{content}}], usage:{prompt_tokens, completion_tokens}}) nên mã gọi không phải đổi.
 *
 * KHÔNG áp dụng cho âm thanh: nhận dạng giọng nói (whisper), đọc to (TTS) và phân tích phát âm (gpt-audio) vẫn cần OpenAI/Google,
 * vì Claude không nhận/phát âm thanh.
 */
export const provider = () => {
  const p = String(process.env.AI_PROVIDER || '').toLowerCase();
  if (p === 'claude' || p === 'openai') return p;
  return process.env.ANTHROPIC_API_KEY ? 'claude' : 'openai';
};
/** Có khoá để chạy các tính năng CHỮ (tra cứu AI, điền thuật ngữ, dịch, chat Giáo sư…) không. */
export const llmConfigured = () => (provider() === 'claude' ? !!process.env.ANTHROPIC_API_KEY : !!process.env.OPENAI_API_KEY);

const FAST = () => process.env.CLAUDE_MODEL_FAST || 'claude-haiku-5-5';
const SMART = () => process.env.CLAUDE_MODEL_SMART || 'claude-sonnet-5-5';
const ANTHROPIC_BASE = () => process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com';
const MAX_OUT = 16000;

const textOf = (c) => (Array.isArray(c) ? c.map((x) => (x && x.text) || '').join('') : String(c == null ? '' : c));

/** Thân yêu cầu OpenAI chat.completions → thân Anthropic Messages. */
export function toAnthropicBody(openaiBody, tier = 'fast') {
  const b = openaiBody || {};
  const sys = []; const msgs = [];
  for (const m of b.messages || []) {
    const text = textOf(m.content);
    if (m.role === 'system' || m.role === 'developer') { if (text) sys.push(text); continue; }
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    if (!text) continue;
    const last = msgs[msgs.length - 1];
    if (last && last.role === role) last.content += `\n\n${text}`; // Anthropic yêu cầu luân phiên user/assistant
    else msgs.push({ role, content: text });
  }
  if (!msgs.length || msgs[0].role !== 'user') msgs.unshift({ role: 'user', content: '(bắt đầu)' });
  const wantJson = b.response_format && (b.response_format.type === 'json_object' || b.response_format.type === 'json_schema');
  if (wantJson) sys.push('ĐỊNH DẠNG TRẢ LỜI: chỉ trả về MỘT đối tượng JSON hợp lệ, không có văn bản hay rào ``` nào khác.');
  const out = {
    model: tier === 'smart' ? SMART() : FAST(),
    max_tokens: Math.max(256, Math.min(MAX_OUT, Number(b.max_completion_tokens || b.max_tokens) || 4000)),
    messages: msgs,
  };
  if (sys.length) out.system = sys.join('\n\n');
  if (typeof b.temperature === 'number') out.temperature = Math.min(1, Math.max(0, b.temperature));
  return out;
}

/** Bỏ rào ```json … ``` nếu mô hình lỡ thêm. */
export function stripFence(t) {
  const s = String(t || '').trim();
  const m = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return m ? m[1] : s;
}

/** Kết quả Anthropic → hình OpenAI (kèm `_cost_model` để ai-budget tính giá đúng mô hình). */
export function fromAnthropic(j, wantJson) {
  const text = (Array.isArray(j.content) ? j.content : []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  const u = j.usage || {};
  return {
    choices: [{ message: { role: 'assistant', content: wantJson ? stripFence(text) : text }, finish_reason: j.stop_reason }],
    usage: { prompt_tokens: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), completion_tokens: u.output_tokens || 0, _cost_model: j.model || '' },
  };
}

const mkRes = (status, bodyText, jsonObj) => ({
  ok: status >= 200 && status < 300, status,
  json: async () => (jsonObj !== undefined ? jsonObj : JSON.parse(bodyText)),
  text: async () => bodyText,
});

/**
 * Thay cho fetch(`.../v1/chat/completions`, init). provider=openai → fetch nguyên xi. provider=claude → gọi Anthropic.
 * opts.tier hoặc init._tier: 'fast' (mặc định) | 'smart'.
 */
export async function llmFetch(url, init = {}, opts = {}) {
  if (provider() !== 'claude') { const { _tier, ...rest } = init; return fetch(url, rest); }
  let body = {};
  try { body = JSON.parse(init.body || '{}'); } catch (_) { /* thân rỗng */ }
  const wantJson = !!(body.response_format && body.response_format.type);
  const r = await fetch(`${ANTHROPIC_BASE()}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY || '', 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    body: JSON.stringify(toAnthropicBody(body, opts.tier || init._tier)),
    signal: init.signal,
  });
  const raw = await r.text();
  if (!r.ok) return mkRes(r.status === 529 ? 503 : r.status, raw); // 529 = quá tải → coi như 503 (mã gọi sẽ thử lại)
  let j; try { j = JSON.parse(raw); } catch (_) { return mkRes(502, raw); }
  return mkRes(200, raw, fromAnthropic(j, wantJson));
}
