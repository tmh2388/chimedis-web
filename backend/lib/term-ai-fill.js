/**
 * term-ai-fill.js — AI ĐỀ XUẤT bổ sung nội dung còn thiếu/thiếu ý cho MỘT thuật ngữ (nút "AI bổ sung" của admin).
 * Chỉ ĐỀ XUẤT: không ghi CSDL. Admin xem, sửa rồi mới lưu qua /api/admin/term-edit (có giao dịch + nhật ký trước/sau).
 * Nối đất bằng bảng thuật ngữ bắt buộc + các mục liên quan trong kho (đồng bộ quy ước với từ điển, Lão Sư, tra cứu AI).
 */
import { llmFetch, llmConfigured } from './llm.js';
import { styleBlock } from './tcm-style.js';
import { searchTerms, factsFor } from './csdl-lessons.js';
import { costFromUsage } from './ai-budget.js';

const OPENAI_BASE = process.env.OPENAI_BASE_URL || 'https://api.openai.com';
const MODEL = process.env.AI_TERMFILL_MODEL || process.env.AI_LOOKUP_MODEL || 'gpt-5-mini';
const cut = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ').trim().slice(0, n);

/** term: { hz, vi, en, group1, field, def_vi, def_zh, def_en } → { vi, en, def_vi, def_zh, def_en, note, costUsd } */
export async function suggestFill(term) {
  const t = { hz: cut(term.hz, 40), vi: cut(term.vi, 190), en: cut(term.en, 190), group1: cut(term.group1, 48), field: cut(term.field, 60),
    def_vi: cut(term.def_vi, 700), def_zh: cut(term.def_zh, 700), def_en: cut(term.def_en, 700) };
  // Mục nội dung THEO LOẠI cần soạn (congnang/tcm/lamsang): [{ key, label, cur: {vi,zh,en} }]
  const EXKEYS = new Set(['congnang', 'tcm', 'lamsang']);
  const GROUP_KEYS = ['ly_luan', 'chan_doan', 'benh_chung', 'thuoc', 'cham_cuu', 'giai_phau', 'nghien_cuu', 'tay_y', 'khac'];
  // classify: AI tự PHÂN LOẠI nhóm rồi soạn định nghĩa + các mục theo loại (một lượt) — dùng khi soạn nháp hàng loạt cho từ chưa có trong kho.
  const extrasIn = term.classify ? [
    { key: 'congnang', label: 'bệnh chứng/Tây y: Nguyên nhân–bệnh cơ; thuốc/phương: Công năng; châm cứu: Tác dụng; giải phẫu/sinh lý: Chức năng', cur: {} },
    { key: 'tcm', label: 'CHỈ bệnh chứng/Tây y: Thể bệnh (biện chứng); loại khác để rỗng', cur: {} },
    { key: 'lamsang', label: 'bệnh chứng: Triệu chứng & cách trị; thuốc: Chủ trị; châm cứu/giải phẫu/chẩn đoán/lý luận/khác: Ứng dụng hoặc ý nghĩa lâm sàng', cur: {} },
  ] : term.extras;
  const extras = (Array.isArray(extrasIn) ? extrasIn : []).filter((x) => x && EXKEYS.has(x.key)).slice(0, 3)
    .map((x) => ({ key: x.key, label: cut(x.label, 60), cur: { vi: cut(x.cur && x.cur.vi, 500), zh: cut(x.cur && x.cur.zh, 500), en: cut(x.cur && x.cur.en, 500) } }));
  if (!t.hz && !t.vi && !t.en) throw Object.assign(new Error('empty_term'), { code: 'bad_request' });
  const refs = [...searchTerms(t.hz || t.vi || t.en, 3)].slice(0, 4);
  const refText = refs.length ? 'CÁC MỤC LIÊN QUAN TRONG KHO (đối chiếu Hán-Việt/Anh, không chép nguyên):\n' + refs.map((x) => factsFor(x, 2)).join('\n\n') : '';
  const sys = 'Bạn là biên tập viên từ điển Trung y – y khoa Việt/Trung/Anh của Chimedis. Nhiệm vụ: BỔ SUNG nội dung còn thiếu hoặc quá sơ sài cho một thuật ngữ đã có trong kho. '
    + 'Chỉ viết những điều bạn CHẮC CHẮN đúng; không bịa; không chắc thì để chuỗi rỗng và ghi lý do ở "note". Không chẩn đoán/kê đơn. '
    + 'Giữ nguyên các trường đã tốt (trả lại đúng nội dung cũ hoặc để rỗng). Định nghĩa 1–3 câu, văn phong từ điển, đủ ý: là gì, biểu hiện/vai trò, liên hệ Trung y (nếu có). '
    + 'Viết ĐỦ ba ngôn ngữ Việt/Trung (giản thể)/Anh, thống nhất thuật ngữ với bảng bắt buộc. Chỉ trả JSON.\n\n' + styleBlock([t.hz, t.vi, t.en], { max: 25 }) + (refText ? '\n\n' + refText : '');
  const user = `Thuật ngữ hiện có: ${JSON.stringify(t)}${term.classify ? `\nTRƯỚC HẾT phân loại nhóm ("group": ${GROUP_KEYS.join('|')}) rồi soạn nội dung theo nhóm đó.` : ''}\nTrả JSON: {${term.classify ? '"group":"",' : ''}"vi":"<tên Việt, rỗng nếu đã đúng>","en":"<tên Anh, rỗng nếu đã đúng>","def_vi":"","def_zh":"","def_en":"","note":"<lưu ý ngắn>"}`
    + (t.field ? `\nChỉ bổ sung mục nội dung: "${t.field}" (def_* là nội dung của mục này).` : '')
    + (extras.length ? `\nNgoài ra soạn các MỤC THEO LOẠI sau (mỗi mục 1–3 câu, đủ Việt/Trung/Anh, chỉ điều chắc chắn đúng; không chắc thì để rỗng): ${JSON.stringify(extras)}\nThêm vào JSON khoá "extra": {${extras.map((x) => `"${x.key}_vi":"","${x.key}_zh":"","${x.key}_en":""`).join(',')}}.` : '');
  const r = await llmFetch(`${OPENAI_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      response_format: { type: 'json_object' }, max_completion_tokens: 5000, reasoning_effort: 'low' }),
  });
  if (!r.ok) throw Object.assign(new Error(`termfill_llm ${r.status}`), { code: 'upstream' });
  const j = await r.json();
  const txt = String(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '');
  if (!txt.trim()) throw Object.assign(new Error('termfill_empty'), { code: 'upstream' });
  const p = JSON.parse(txt);
  const extra = {};
  for (const x of extras) for (const lg of ['vi', 'zh', 'en']) { const v = cut(p.extra && p.extra[`${x.key}_${lg}`], 700); if (v) extra[`${x.key}_${lg}`] = v; }
  const group = GROUP_KEYS.includes(p.group) ? p.group : '';
  return { group, vi: cut(p.vi, 190), en: cut(p.en, 190), def_vi: cut(p.def_vi, 700), def_zh: cut(p.def_zh, 700), def_en: cut(p.def_en, 700), extra, note: cut(p.note, 240), costUsd: costFromUsage(MODEL, j.usage) };
}

/**
 * Dịch/BỔ SUNG các ngôn ngữ còn thiếu hoặc lệch của một thuật ngữ: items = [{ key, source:'vi'|'zh'|'en', text:{vi,zh,en}, targets:['vi'|'zh'|'en'...] }].
 * Trả { items: { key: { <ngôn ngữ đích>: văn bản } }, costUsd }. Chỉ trả các ngôn ngữ đích; KHÔNG ghi CSDL (admin duyệt rồi mới lưu).
 */
export async function translateItems(items, hint = {}) {
  const list = (Array.isArray(items) ? items : []).slice(0, 12).map((it) => ({
    key: cut(it.key, 40), source: ['vi', 'zh', 'en'].includes(it.source) ? it.source : 'vi',
    text: { vi: cut(it.text && it.text.vi, 800), zh: cut(it.text && it.text.zh, 800), en: cut(it.text && it.text.en, 800) },
    targets: (Array.isArray(it.targets) ? it.targets : []).filter((l) => ['vi', 'zh', 'en'].includes(l) && l !== it.source), ctx: cut(it.ctx, 120),
  })).filter((it) => it.key && it.text[it.source] && it.targets.length);
  if (!list.length) return { items: {}, costUsd: 0 };
  const all = list.flatMap((it) => [it.text.vi, it.text.zh, it.text.en]).concat([cut(hint.hz, 40), cut(hint.vi, 190), cut(hint.en, 190)]);
  const sys = 'Bạn là biên tập viên từ điển Trung y – y khoa Việt/Trung/Anh của Chimedis. DỊCH các ngôn ngữ đích từ ngôn ngữ nguồn của từng mục, đúng nghĩa, văn phong từ điển, '
    + 'thống nhất thuật ngữ với bảng bắt buộc (Trung giản thể). Không thêm ý mới, không bớt ý, không giải thích. Tên thuật ngữ giữ ngắn gọn như tên gọi chuẩn. Chỉ trả JSON.\n\n'
    + styleBlock(all, { max: 25 });
  const user = `Thuật ngữ: ${JSON.stringify({ hz: cut(hint.hz, 40), vi: cut(hint.vi, 190), en: cut(hint.en, 190) })}\nCác mục cần dịch: ${JSON.stringify(list)}\n`
    + 'Trả JSON: {"items":{"<key>":{"<ngôn ngữ đích>":"<bản dịch>"}}} — chỉ gồm các ngôn ngữ đích đã nêu.';
  const r = await llmFetch(`${OPENAI_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
      response_format: { type: 'json_object' }, max_completion_tokens: 4000, reasoning_effort: 'low' }),
  });
  if (!r.ok) throw Object.assign(new Error(`termtr_llm ${r.status}`), { code: 'upstream' });
  const j = await r.json();
  const txt = String(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '');
  if (!txt.trim()) throw Object.assign(new Error('termtr_empty'), { code: 'upstream' });
  const p = JSON.parse(txt); const out = {};
  for (const it of list) {
    const got = (p.items && p.items[it.key]) || {}; out[it.key] = {};
    for (const l of it.targets) { const v = cut(got[l], 800); if (v) out[it.key][l] = v; }
  }
  return { items: out, costUsd: costFromUsage(MODEL, j.usage) };
}
