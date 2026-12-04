const L = require('./lib');

const buildList = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const ideas = $('Read Ideas').all().map(function(i){ return i.json; });",
  L.CLEAN,
  "const pending = ideas.filter(function(i){ return String(i.status) === 'pending'; }).sort(function(a,b){ return String(a.created_at || '').localeCompare(String(b.created_at || '')) || String(a.idea_id || '').localeCompare(String(b.idea_id || '')); });",
  "const pool = pending.slice(0, Math.max(1, Number(cfg.idea_pool_size) || 10));",
  "const order = pool.map(function(i){ return i.idea_id; });",
  "const chatId = String(cfg.telegram_chat_id || '');",
  "let t = '<b>IDE HARI INI</b>\\n';",
  "if (!pool.length) { t += '(belum ada ide pending)\\n'; }",
  "else { pool.forEach(function(r, i){ t += '<b>' + (i + 1) + '.</b> ' + esc(clean(r.topic)) + '\\n   ' + esc(clean(r.angle)) + ' | ' + esc(r.format_hint || '') + '\\n'; }); }",
  "t += '\\n<b>Pilih 2</b> <code>/1 2</code>';",
  "t += '\\n<b>Ganti semua</b> <code>/idebaru</code>';",
  "if (pool.length < 2) { t += '\\nSisa ide kurang dari 2. Ketik /idebaru untuk generate ide baru.'; }",
  "t += '\\nSemua perintah: /help';",
  "const text = t;",
  "return [{ json: { chatId: chatId, text: text, order: JSON.stringify(order), count: order.length } }];",
].join('\n');

const buildSnapshot = [
  "const j = $input.first().json || {};",
  "return [{ json: { key: 'idea_daily_order', value: String(j.order || '[]') } }];",
].join('\n');

const buildTelegram = [
  "const j = $('Build List').first().json || {};",
  "return [{ json: { chatId: String(j.chatId || ''), text: String(j.text || '') } }];",
].join('\n');

const nodes = [
  { id: 'n_sched', name: 'Schedule Daily', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [-40, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 8 * * *' }] } } },
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Ideas']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_ideas', 'Read Ideas', [840, 0], 'Ideas'),
  L.codeNode('n_list', 'Build List', [1060, 0], buildList),
  L.codeNode('n_snap', 'Build Snapshot', [1280, -140], buildSnapshot),
  L.gsWrite('n_usnap', 'Upsert Snapshot', [1500, -140], 'Config', 'appendOrUpdate', 'key'),
  L.codeNode('n_tg', 'Build Telegram', [1280, 120], buildTelegram),
  L.telegram('n_send', 'Send Telegram', [1500, 120]),
];

const connections = {};
connections['Schedule Daily'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Ideas', type: 'main', index: 0 }]] };
connections['Read Ideas'] = { main: [[{ node: 'Build List', type: 'main', index: 0 }]] };
connections['Build List'] = { main: [[{ node: 'Build Snapshot', type: 'main', index: 0 }, { node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Build Snapshot'] = { main: [[{ node: 'Upsert Snapshot', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('09-idea-daily.json', {
  name: '09 - Idea Daily',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 09-idea-daily');
