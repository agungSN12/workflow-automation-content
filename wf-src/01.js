const L = require('./lib');
const PK = require('./product-knowledge');

const buildContext = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-6);",
  "const analytics = $('Read Analytics').all().map(function(i){ return i.json; }).slice(-30);",
  "const ideas = $('Read Ideas').all().map(function(i){ return i.json; });",
  "const latest = {};",
  "guides.forEach(function(g){ var p = g.platform; var v = Number(g.version) || 1; if (!latest[p] || v > latest[p].version) latest[p] = { platform: p, version: v, hook_rules: g.hook_rules, structure: g.structure, caption_style: g.caption_style, hashtag_rules: g.hashtag_rules, cta_rules: g.cta_rules, visual_rules: g.visual_rules, max_chars: g.max_chars }; });",
  "let trig = {};",
  "try { trig = $('Execute Workflow Trigger').first().json || {}; } catch (e) { trig = {}; }",
  "const poolSize = Math.max(1, Number(cfg.idea_pool_size) || 10);",
  "const isRegen = !!trig.idea_id;",
  "const ex = isRegen ? (ideas.find(function(i){ return String(i.idea_id) === String(trig.idea_id); }) || null) : null;",
  "if (isRegen && !ex) { return []; }",
  "function arr(v){ try { const o = JSON.parse(v || '[]'); return Array.isArray(o) ? o : []; } catch (e) { return []; } }",
  "const pillars = arr(cfg.content_pillars);",
  "const pains = arr(cfg.audience_pain_points);",
  "const keywords = String(cfg.niche_keywords || '').split(',').map(function(x){ return x.trim(); }).filter(Boolean);",
  "const prevTopics = ideas.map(function(i){ return i.topic; }).filter(Boolean).slice(-40);",
  "const ideaModel = String(cfg.idea_model || 'deepseek-v4.1-flash').split('/').pop();",
  "const brand = JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, offer: cfg.offer, cta_link: cfg.cta_link });",
  "const productKnowledge = String(cfg.product_knowledge || '').trim() || " + JSON.stringify(PK.PRODUCT_KNOWLEDGE) + ";",
  "const fieldProblemMap = String(cfg.field_problem_map || '').trim() || " + JSON.stringify(PK.FIELD_PROBLEM_MAP) + ";",
  "const groundingRules = String(cfg.grounding_rules || '').trim() || " + JSON.stringify(PK.GROUNDING_RULES) + ";",
  "let basePrompt;",
  "if (isRegen) {",
  "  basePrompt = [",
  "    'Kamu content strategist media sosial berbahasa Indonesia.',",
  "    'Buat ULANG 1 ide konten berikut agar lebih menarik, topik boleh disegarkan.',",
  "    'Balas HANYA JSON object valid, tanpa penjelasan, tanpa markdown.',",
  "    'Teks polos: tanpa emoji, tanpa *, _, backtick, ~, heading #. Boleh hashtag.',",
  "    'Format: {\"topic\":\"...\",\"angle\":\"...\",\"format_hint\":\"single|carousel|thread\",\"platforms\":[\"instagram\" atau \"threads\"],\"hook\":\"...\",\"rationale\":\"...\"}',",
  "    'IDE SAAT INI: ' + JSON.stringify({ topic: ex.topic, angle: ex.angle, format_hint: ex.format_hint, platforms: ex.platforms, hook: ex.hook, rationale: ex.rationale }),",
  "    'BRAND: ' + brand,",
  "    'PRODUCT KNOWLEDGE (SUMBER KEBENARAN, jangan mengarang di luar ini):',",
  "    productKnowledge,",
  "    'FIELD PROBLEM MAP (ide wajib terikat pada SATU baris):',",
  "    fieldProblemMap,",
  "    'ATURAN GROUNDING:',",
  "    groundingRules,",
  "    'PILAR KONTEN: ' + JSON.stringify(pillars),",
  "    'PAIN POINTS: ' + JSON.stringify(pains),",
  "    'KATA KUNCI WAJIB: ' + keywords.join(', '),",
  "    'Pastikan ide tetap relevan dengan niche & audiens di atas.',",
  "    'Sebutkan alur/bagian dan pillar di angle atau rationale. Dilarang ide generik tanpa alur atau fitur MAJOLIO konkret.',",
  "    'GUIDELINES AKTIF: ' + JSON.stringify(latest),",
  "    'INSIGHTS TERAKHIR: ' + JSON.stringify(insights)",
  "  ].join('\\n');",
  "} else {",
  "  basePrompt = [",
  "    'Kamu adalah content strategist senior media sosial berbahasa Indonesia.',",
  "    'Buat TEPAT ' + poolSize + ' ide konten untuk niche berikut. JANGAN mengaitkan ide dengan hari tertentu.',",
  "    'NICHE: ' + String(cfg.niche || ''),",
  "    'AUDIENS: ' + String(cfg.audience || ''),",
  "    'OFFER: ' + String(cfg.offer || ''),",
  "    'PILAR KONTEN (variasikan, jangan dua ide di pilar sama): ' + JSON.stringify(pillars),",
  "    'PAIN POINTS AUDIENS: ' + JSON.stringify(pains),",
  "    'KATA KUNCI WAJIB (minimal 1 muncul di topic/angle): ' + keywords.join(', '),",
  "    'PRODUCT KNOWLEDGE (SUMBER KEBENARAN, jangan mengarang di luar ini):',",
  "    productKnowledge,",
  "    'FIELD PROBLEM MAP (pilih SATU baris masalah per ide):',",
  "    fieldProblemMap,",
  "    'ATURAN GROUNDING:',",
  "    groundingRules,",
  "    'ATURAN KERAS:',",
  "    '- Setiap ide WAJIB memilih SATU baris FIELD PROBLEM MAP. Tulis alur/bagian dan pillar di angle atau rationale.',",
  "    '- DILARANG ide yang tidak menyebut alur atau fitur MAJOLIO konkret. Ide generik wajib diganti.',",
  "    '- Jangan mengarang fitur di luar PRODUCT KNOWLEDGE.',",
  "    '- Semua ide WAJIB relevan dengan niche & audiens di atas. DILARANG ide umum, lifestyle, motivasi, atau di luar niche.',",
  "    '- Setiap ide HARUS skenario/angle KONKRET (contoh: \"3 tanda budget proyek bocor di agency\"), bukan topik luas.',",
  "    '- Hook spesifik, mengandung pain/angka/pertanyaan tajam.',",
  "    '- rationale menjelaskan kaitan ke offer.',",
  "    '- DILARANG mengulang topik lama: ' + JSON.stringify(prevTopics),",
  "    'FORMAT: minimal 2 carousel, 2 thread, sisanya single.',",
  "    'ATURAN PLATFORM: format thread WAJIB platforms [\"threads\"]; single/carousel WAJIB platforms [\"instagram\"]. Tidak boleh digabung.',",
  "    'CONTOH IDE KUAT: {\"topic\":\"3 tanda budget proyek agency bocor tanpa disadari\",\"angle\":\"Tanda dari timesheet dan invoice yang tidak konsisten\",\"format_hint\":\"carousel\",\"platforms\":[\"instagram\"],\"hook\":\"Budget proyek bocor bukan karena harga, tapi karena 3 hal ini\",\"rationale\":\"Mengaitkan ke offer satu alur meeting-task-budget\"}',",
  "    'CONTOH IDE LEMAH (JANGAN): {\"topic\":\"Pentingnya kerja sama tim\",\"angle\":\"Motivasi umum\",\"format_hint\":\"single\",\"platforms\":[\"instagram\"],\"hook\":\"Kerja sama itu penting\",\"rationale\":\"Umum\"}',",
  "    'Balas HANYA JSON array valid, tanpa penjelasan, tanpa markdown.',",
  "    'Tulis teks polos: tanpa emoji, tanpa *, _, backtick, ~, heading #. Hashtag boleh.',",
  "    'Format tiap item: {\"topic\":\"...\",\"angle\":\"...\",\"format_hint\":\"single|carousel|thread\",\"platforms\":[\"instagram\" atau \"threads\"],\"hook\":\"...\",\"rationale\":\"...\"}',",
  "    '',",
  "    'BRAND: ' + brand,",
  "    'GUIDELINES AKTIF: ' + JSON.stringify(latest),",
  "    'INSIGHTS TERAKHIR: ' + JSON.stringify(insights),",
  "    'PERFORMA KONTEN TERAKHIR: ' + JSON.stringify(analytics)",
  "  ].join('\\n');",
  "}",
  "const instruction = String(trig.instruction || '');",
  "const current = isRegen ? { topic: ex.topic, angle: ex.angle, format_hint: ex.format_hint, platforms: ex.platforms, hook: ex.hook, rationale: ex.rationale } : {};",
  "const patchPrompt = [",
  "  'Kamu editor data ide konten JSON. JANGAN menulis ulang seluruh data.',",
  "  'DATA SAAT INI:',",
  "  JSON.stringify(current),",
  "  '',",
  "  'INSTRUKSI ADMIN:',",
  "  (instruction || '(tidak ada)'),",
  "  '',",
  "  'Aturan:',",
  "  '- Ubah HANYA bagian yang diminta instruksi. Field lain WAJIB tetap sama.',",
  "  '- Balas HANYA JSON object patch berisi field yang berubah. Key harus sama dengan DATA.',",
  "  '- Field yang boleh: topic, angle, format_hint, platforms, hook, rationale.',",
  "  '- Jika instruksi menyebut HOOK, ubah field \"hook\".',",
  "  '- Tanpa penjelasan, tanpa markdown. Jika tidak ada perubahan, balas {}.'",
  "].join('\\n');",
  "return [{ json: { cfg: cfg, basePrompt: basePrompt, patchPrompt: patchPrompt, isRegen: isRegen, idea: ex, instruction: instruction, poolSize: poolSize, ideaModel: ideaModel, chatId: String(trig.chatId || cfg.telegram_chat_id || '') } }];",
].join('\n');

const parseIdeas = [
  "function extract(text){ const raw = String(text||''); const am = raw.match(/\\[[\\s\\S]*\\]/); if (am) { try { return JSON.parse(am[0]); } catch (e) {} } const om = raw.match(/\\{[\\s\\S]*\\}/); if (om) { try { const o = JSON.parse(om[0]); return o.ideas || o.data || o; } catch (e) {} } return null; }",
  "const ctx = $('Build Context').first().json;",
  "const ts = new Date().toISOString();",
  L.CLEAN,
  "function isoWeek(d) { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const ys = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); const w = Math.ceil(((t - ys) / 86400000 + 1) / 7); return t.getUTCFullYear() + '-W' + String(w).padStart(2, '0'); }",
  "function wib(){ return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function stamp(){ return wib().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14); }",
  "const data = extract($json.text);",
  "if (!data || (Array.isArray(data) && !data.length)) { throw new Error('Idea LLM tidak mengembalikan JSON valid. Output: ' + String($json.text||'').slice(0, 300)); }",
  "const arr = Array.isArray(data) ? data : [data];",
  "const week = isoWeek(wib());",
  "const poolSize = Math.max(1, Number(ctx.poolSize) || 10);",
  "const st = stamp();",
  "return arr.slice(0, poolSize).map(function(x, i) {",
  "  const fmt = String(x.format_hint || x.format || 'single').toLowerCase();",
  "  const plats = fmt === 'thread' ? 'threads' : 'instagram';",
  "  return { json: { idea_id: 'IDEA-' + st + '-' + String(i + 1).padStart(2, '0'), week: week, day: '', topic: clean(x.topic), angle: clean(x.angle), format_hint: fmt, platforms: plats, hook: clean(x.hook), rationale: clean(x.rationale || x.why), status: 'pending', prev_status: '', admin_note: '', deleted_at: '', delete_reason: '', restored_at: '', approved_at: '', created_at: ts, updated_at: ts } };",
  "});",
].join('\n');

const applyPatch = [
  "function parseJson(text){ let s = String(text||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim(); try { return JSON.parse(s); } catch(e) {} const m = s.match(/\\{[\\s\\S]*\\}/); if (m) { try { return JSON.parse(m[0]); } catch(e) {} } return null; }",
  "const ctx = $('Build Context').first().json || {};",
  "const ex = ctx.idea || {};",
  "const patch = parseJson($json.text) || {};",
  L.CLEAN,
  "const allowed = ['topic','angle','format_hint','platforms','hook','rationale'];",
  "const row = { topic: ex.topic, angle: ex.angle, format_hint: ex.format_hint, platforms: ex.platforms, hook: ex.hook, rationale: ex.rationale };",
  "const changed = [];",
  "allowed.forEach(function(k){ if (patch[k] === undefined) return; let v = patch[k]; if (k === 'platforms' && Array.isArray(v)) v = v.join(','); if (String(row[k] == null ? '' : row[k]) !== String(v == null ? '' : v)) { row[k] = v; changed.push(k); } });",
  "const fmt = String(row.format_hint || ex.format_hint || 'single').toLowerCase();",
  "const plats = fmt === 'thread' ? 'threads' : 'instagram';",
  "if (String(row.platforms || '') !== plats) { row.platforms = plats; if (changed.indexOf('platforms') < 0) changed.push('platforms'); }",
  "const ts = new Date().toISOString();",
  "return [{ json: { idea_id: ex.idea_id, week: ex.week, day: '', topic: clean(row.topic), angle: clean(row.angle), format_hint: fmt, platforms: plats, hook: clean(row.hook), rationale: clean(row.rationale), status: ex.status || 'pending', prev_status: ex.prev_status || '', admin_note: ex.admin_note || '', deleted_at: '', delete_reason: '', restored_at: '', approved_at: ex.approved_at || '', created_at: ex.created_at || ts, updated_at: ts, _changed: changed } }];",
].join('\n');

const cleanIdeas = [
  "const allowed = ['idea_id','week','day','topic','angle','format_hint','platforms','hook','rationale','status','prev_status','admin_note','deleted_at','delete_reason','restored_at','approved_at','created_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const buildTg = [
  "const ctx = $('Build Context').first().json;",
  "const cfg = ctx.cfg || {};",
  L.CLEAN,
  "let rows = [];",
  "if (ctx.isRegen) { try { rows = $('Apply Idea Patch').all().map(function(i){ return i.json; }); } catch (e) { rows = []; } }",
  "else { try { rows = $('Parse Ideas').all().map(function(i){ return i.json; }); } catch (e) { rows = []; } }",
  "const chatId = String(ctx.chatId || cfg.telegram_chat_id || '');",
  "if (ctx.isRegen) {",
  "  const r = rows[0] || {};",
  "  const changed = Array.isArray(r._changed) ? r._changed : [];",
  "  let t = '<b>IDE DIEDIT</b>\\n';",
  "  t += '<b>ID</b> <code>' + esc(r.idea_id || '') + '</code>\\n';",
  "  t += '<b>Topik</b> ' + esc(clean(r.topic)) + '\\n';",
  "  t += '<b>Angle</b> ' + esc(clean(r.angle)) + '\\n';",
  "  t += '<b>Format</b> ' + esc(r.format_hint || '') + '\\n';",
  "  if (r.hook) t += '<b>Hook</b> ' + esc(clean(r.hook)) + '\\n';",
  "  t += '<b>Diubah</b> ' + esc(changed.length ? changed.join(', ') : 'tidak ada') + '\\n';",
  "  t += '\\nIde ini masuk pool. Pilih lewat daftar harian.\\n';",
  "  t += '\\n<b>Perintah</b>\\n<code>/ideas</code>\\n<code>/1 2</code>\\nSemua perintah: /help';",
  "  return [{ json: { chatId: chatId, text: t } }];",
  "}",
  "let t = '<b>IDE BARU</b>\\n';",
  "rows.forEach(function(r, i) { t += '<b>' + (i + 1) + '.</b> ' + esc(clean(r.topic)) + '\\n   ' + esc(clean(r.angle)) + ' | ' + esc(r.format_hint || '') + '\\n'; });",
  "t += '\\n<b>Pilih 2 ide</b> <code>/1 2</code>\\n';",
  "t += '<b>Ganti semua</b> <code>/idebaru</code>\\n';",
  "t += '<b>Regen 1 ide</b> <code>/regen &lt;IDEA-id&gt; &lt;instruksi&gt;</code>\\n';",
  "t += '\\nSemua perintah: /help';",
  "return [{ json: { chatId: chatId, text: t } }];",
].join('\n');

function ifNode(id, name, pos, left) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: pos,
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
        conditions: [{ id: 'c' + id, leftValue: left, rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  };
}

const nodes = [
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  { id: 'n_ewt', name: 'Execute Workflow Trigger', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [-40, 400], parameters: { inputSource: 'passthrough' } },
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Guidelines', 'Insights', 'Analytics', 'Ideas']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_guide', 'Read Guidelines', [620, 0], 'Guidelines'),
  L.codeExtract('n_ins', 'Read Insights', [840, 0], 'Insights'),
  L.codeExtract('n_ana', 'Read Analytics', [1060, 0], 'Analytics'),
  L.codeExtract('n_ideas', 'Read Ideas', [1280, 0], 'Ideas'),
  L.codeNode('n_ctx', 'Build Context', [1500, 0], buildContext),
  ifNode('n_ifregen', 'Is Regen', [1720, 0], '={{ $json.isRegen }}'),
  L.chain('n_patch', 'Patch Editor', [1940, -160], '={{ $json.patchPrompt }}'),
  L.model('n_mp', 'Patch Model', [1940, 60]),
  L.codeNode('n_apply', 'Apply Idea Patch', [2160, -160], applyPatch),
  L.chain('n_llm', 'Idea LLM', [1940, 180], '={{ $json.basePrompt }}'),
  L.model('n_model', 'Idea Model', [1940, 400], '={{ $("Build Context").first().json.ideaModel }}'),
  L.codeNode('n_parse', 'Parse Ideas', [2160, 180], parseIdeas),
  L.codeNode('n_clean', 'Clean Ideas', [2380, 0], cleanIdeas),
  L.gsWrite('n_save', 'Save Ideas', [2600, 0], 'Ideas', 'appendOrUpdate', 'idea_id'),
  L.codeNode('n_tg', 'Build Telegram', [2820, 0], buildTg),
  L.telegram('n_send', 'Send Telegram', [3040, 0]),
];

const connections = {};
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Execute Workflow Trigger'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Guidelines', type: 'main', index: 0 }]] };
connections['Read Guidelines'] = { main: [[{ node: 'Read Insights', type: 'main', index: 0 }]] };
connections['Read Insights'] = { main: [[{ node: 'Read Analytics', type: 'main', index: 0 }]] };
connections['Read Analytics'] = { main: [[{ node: 'Read Ideas', type: 'main', index: 0 }]] };
connections['Read Ideas'] = { main: [[{ node: 'Build Context', type: 'main', index: 0 }]] };
connections['Build Context'] = { main: [[{ node: 'Is Regen', type: 'main', index: 0 }]] };
connections['Is Regen'] = { main: [[{ node: 'Patch Editor', type: 'main', index: 0 }], [{ node: 'Idea LLM', type: 'main', index: 0 }]] };
connections['Patch Model'] = { ai_languageModel: [[{ node: 'Patch Editor', type: 'ai_languageModel', index: 0 }]] };
connections['Patch Editor'] = { main: [[{ node: 'Apply Idea Patch', type: 'main', index: 0 }]] };
connections['Idea Model'] = { ai_languageModel: [[{ node: 'Idea LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Idea LLM'] = { main: [[{ node: 'Parse Ideas', type: 'main', index: 0 }]] };
connections['Apply Idea Patch'] = { main: [[{ node: 'Clean Ideas', type: 'main', index: 0 }]] };
connections['Parse Ideas'] = { main: [[{ node: 'Clean Ideas', type: 'main', index: 0 }]] };
connections['Clean Ideas'] = { main: [[{ node: 'Save Ideas', type: 'main', index: 0 }]] };
connections['Save Ideas'] = { main: [[{ node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('01-weekly-idea-generator.json', {
  name: '01 - Weekly Idea Generator',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 01-weekly-idea-generator');
