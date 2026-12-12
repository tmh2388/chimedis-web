import test from 'node:test';
import assert from 'node:assert/strict';
const { cleanEnText, fixLangs, LOOKUP_SPECS } = await import('../lib/term-contract.js');

test('cleanEnText bỏ chữ Hán và ngoặc chứa chữ Hán, giữ ngoặc thường', () => {
  assert.equal(cleanEnText('Qi (气) is the vital energy of the body.'), 'Qi is the vital energy of the body.');
  assert.equal(cleanEnText('Guizhi Decoction（桂枝汤） releases the exterior (muscle layer).'), 'Guizhi Decoction releases the exterior (muscle layer).');
  assert.equal(cleanEnText('The term 阴虚 means yin deficiency.'), 'The term means yin deficiency.');
});
test('fixLangs: tiếng Anh có chữ Hán trong ngoặc vẫn được giữ (không lùi về tiếng Việt)', async () => {
  const rec = { meaning_vi: 'Khí là năng lượng sống của cơ thể.', meaning_zh: '气是人体的生命能量。', meaning_en: 'Qi (气) is the vital energy of the body.' };
  const { rec: out, dropped } = await fixLangs(rec, LOOKUP_SPECS.filter((s) => s.key === 'meaning'), { translate: async () => ({ items: {}, costUsd: 0 }) });
  assert.equal(out.meaning_en, 'Qi is the vital energy of the body.');
  assert.equal(dropped.length, 0);
});
