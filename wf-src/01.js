const L = require('./lib');

const buildContext = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-6);",
  "const analytics = $('Read Analytics').all().map(function(i){ return i.json; }).slice(-30);",
  "const latest = {};",
  "guides.forEach(function(g){ var p = g.platform; var v = Number(g.version) || 1; if (!latest[p] || v > latest[p].version) latest[p] = { platform: p, version: v, hook_rules: g.hook_rules, structure: g.structure, caption_style: g.caption_style, hashtag_rules: g.hashtag_rules, cta_rules: g.cta_rules, visual_rules: g.visual_rules, max_chars: g.max_chars }; });",
  "const prompt = [",
  "  'Kamu adalah content strategist media sosial berbahasa Indonesia.',",
  "  'Buat TEPAT 7 ide konten untuk Senin sampai Minggu minggu depan.',",
  "  'Balas HANYA JSON array valid, tanpa penjelasan, tanpa markdown.',",
  "  'Tulis semua teks sebagai teks polos: tanpa emoji, tanpa *, _, backtick, ~, atau heading #. Hashtag (#tag) boleh. Bahasa natural, hindari tanda seru berlebihan.',",
  "  'Format tiap item: {\"day\":\"Senin\",\"topic\":\"...\",\"angle\":\"...\",\"format_hint\":\"single|carousel|thread\",\"platforms\":[\"instagram\",\"threads\"],\"hook\":\"...\",\"rationale\":\"...\"}',",
  "  '',",
  "  'BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, offer: cfg.offer, cta_link: cfg.cta_link }),",
  "  'GUIDELINES AKTIF: ' + JSON.stringify(latest),",
  "  'INSIGHTS TERAKHIR: ' + JSON.stringify(insights),",
  "  'PERFORMA KONTEN TERAKHIR: ' + JSON.stringify(analytics),",
  "  '',",
  "  'Aturan: topik berbeda tiap hari, campur edukasi/relatable/promosi halus, hook spesifik, dan hindari mengulang topik yang sudah ada di insights.'",
  "].join('\\n');",
  "return [{ json: { cfg: cfg, prompt: prompt } }];",
].join('\n');

const parseIdeas = [
  "const raw = String($json.text || '');",
  "let arr = null;",
  "const am = raw.match(/\\[[\\s\\S]*\\]/);",
  "if (am) { try { arr = JSON.parse(am[0]); } catch (e) {} }",
  "if (!arr) { const om = raw.match(/\\{[\\s\\S]*\\}/); if (om) { try { const o = JSON.parse(om[0]); arr = o.ideas || o.data || [o]; } catch (e) {} } }",
  "if (!Array.isArray(arr) || !arr.length) { throw new Error('AI tidak mengembalikan JSON ide yang valid. Output: ' + raw.slice(0, 400)); }",
  "const cfg = $('Build Context').first().json.cfg;",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function isoWeek(d) { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const ys = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); const w = Math.ceil(((t - ys) / 86400000 + 1) / 7); return t.getUTCFullYear() + '-W' + String(w).padStart(2, '0'); }",
  "const week = isoWeek(wib());",
  "const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];",
  "const ts = new Date().toISOString();",
  L.CLEAN,
  "return arr.slice(0, 7).map(function(x, i) {",
  "  const plats = Array.isArray(x.platforms) ? x.platforms.join(',') : (x.platforms || 'instagram,threads');",
  "  return { json: { idea_id: 'IDEA-' + week + '-' + String(i + 1).padStart(2, '0'), week: week, day: x.day || days[i], topic: clean(x.topic), angle: clean(x.angle), format_hint: x.format_hint || x.format || 'single', platforms: plats, hook: clean(x.hook), rationale: clean(x.rationale || x.why), status: 'pending', prev_status: '', admin_note: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: ts, updated_at: ts } };",
  "});",
].join('\n');

const buildTg = [
  "const rows = $('Parse Ideas').all().map(function(i){ return i.json; });",
  "const cfg = $('Build Context').first().json.cfg;",
  "const id = $('Settings').first().json.spreadsheetId;",
  "const sheetUrl = 'https://docs.google.com/spreadsheets/d/' + id + '/edit';",
  L.CLEAN,
  "let t = '7 IDE MINGGU ' + rows[0].week + '\\n\\n';",
  "rows.forEach(function(r, i) { t += (i + 1) + '. ' + clean(r.topic) + ' (' + r.day + ')\\n   ' + clean(r.angle) + ' | ' + r.format_hint + '\\n'; });",
  "t += '\\nEdit di Sheet: ' + sheetUrl;",
  "t += '\\n\\nPerintah:\\n/idea_acc - ACC semua\\n/idea_acc 1,3 - ACC pilihan\\n/idea_edit 3 topic=...; angle=...\\n/idea_del 2\\n/ideas - lihat ulang';",
  "return [{ json: { chatId: cfg.telegram_chat_id || '', text: String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') } }];",
].join('\n');

const nodes = [
  { id: 'n_sched', name: 'Schedule Weekly', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [-40, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 17 * * 0' }] } } },
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  L.setNode('n_set', 'Settings', [180, 0], [
    { id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' },
  ]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Guidelines', 'Insights', 'Analytics']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_guide', 'Read Guidelines', [620, 0], 'Guidelines'),
  L.codeExtract('n_ins', 'Read Insights', [840, 0], 'Insights'),
  L.codeExtract('n_ana', 'Read Analytics', [1060, 0], 'Analytics'),
  L.codeNode('n_ctx', 'Build Context', [1280, 0], buildContext),
  L.chain('n_llm', 'Idea LLM', [1500, 0], '={{ $json.prompt }}'),
  L.model('n_model', 'OpenRouter Model', [1500, 220]),
  L.codeNode('n_parse', 'Parse Ideas', [1720, 0], parseIdeas),
  L.gsWrite('n_save', 'Save Ideas', [1940, 0], 'Ideas', 'appendOrUpdate', 'idea_id'),
  L.codeNode('n_tg', 'Build Telegram', [2160, 0], buildTg),
  L.telegram('n_send', 'Send Telegram', [2380, 0]),
];

const chainNames = ['Settings', 'Read Sheets', 'Read Config', 'Read Guidelines', 'Read Insights', 'Read Analytics', 'Build Context', 'Idea LLM', 'Parse Ideas', 'Save Ideas', 'Build Telegram', 'Send Telegram'];
const connections = L.connect(chainNames);
connections['Schedule Weekly'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['OpenRouter Model'] = { ai_languageModel: [[{ node: 'Idea LLM', type: 'ai_languageModel', index: 0 }]] };

L.save('01-weekly-idea-generator.json', {
  name: '01 - Weekly Idea Generator',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});
