const L = require('./lib');

const buildBody = [
  "const ss = $('Settings').first().json.spreadsheetId;",
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const ranges = ['Ideas!A2:Z', 'Briefs!A2:Z', 'Content!A2:AZ', 'Schedule!A2:AZ'];",
  "return [{ json: { spreadsheetId: ss, ranges: ranges, chatId: String(cfg.telegram_chat_id || '') } }];",
].join('\n');

const summary = [
  L.CLEAN,
  "const body = $('Build Body').first().json || {};",
  "const res = $input.first().json || {};",
  "const cleared = Array.isArray(res.clearedRanges) ? res.clearedRanges : (body.ranges || []);",
  "let t = '<b>DATA LAMA DIHAPUS</b>\\n';",
  "t += 'Sheet dikosongkan (header tetap):\\n';",
  "cleared.forEach(function(r){ t += '- ' + esc(r) + '\\n'; });",
  "t += '\\nConfig & Guidelines tidak diubah.';",
  "t += '\\nSemua perintah: /help';",
  "return [{ json: { chatId: body.chatId || '', text: t } }];",
].join('\n');

const nodes = [
  L.manual('n_manual', 'Manual Start', [-40, 0]),
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeNode('n_body', 'Build Body', [840, 0], buildBody),
  L.httpJson('n_clear', 'Clear Values', [1060, 0], 'POST', '=https://sheets.googleapis.com/v4/spreadsheets/{{ $json.spreadsheetId }}/values:batchClear', {
    sheetsAuth: true,
    body: '={{ JSON.stringify({ ranges: $json.ranges }) }}',
  }),
  L.codeNode('n_sum', 'Summary', [1280, 0], summary),
  L.telegram('n_send', 'Send Telegram', [1500, 0]),
];

const connections = {};
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Build Body', type: 'main', index: 0 }]] };
connections['Build Body'] = { main: [[{ node: 'Clear Values', type: 'main', index: 0 }]] };
connections['Clear Values'] = { main: [[{ node: 'Summary', type: 'main', index: 0 }]] };
connections['Summary'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('00c-clear-data.json', {
  name: '00c - Clear Data',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 00c-clear-data');
