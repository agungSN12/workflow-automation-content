const L = require('./lib');
const fs = require('fs');

const planCode = [
  "const meta = $('Get Meta').first().json;",
  "const api = $('Read All').first().json;",
  "const gid = {};",
  "(meta.sheets || []).forEach(function(s){ const p = s.properties || {}; gid[p.title] = p.sheetId; });",
  "const ranges = api.valueRanges || [];",
  "function vals(title){ const v = ranges.find(function(x){ return String(x.range || '').indexOf(title + '!') === 0; }); return (v && v.values) || []; }",
  "function obj(headers, row){ const o = {}; headers.forEach(function(h, i){ const k = String(h || '').trim(); if (k) o[k] = row[i] !== undefined ? row[i] : ''; }); return o; }",
  "function merges(nums){ nums = nums.slice().sort(function(a,b){ return a-b; }); const out = []; nums.forEach(function(n){ const last = out[out.length-1]; if (last && n === last[1] + 1) last[1] = n; else out.push([n,n]); }); return out; }",
  "function delReqs(sheet, rangesArr){ return rangesArr.slice().sort(function(a,b){ return b[0]-a[0]; }).map(function(r){ return { deleteDimension: { range: { sheetId: gid[sheet], dimension: 'ROWS', startIndex: r[0]-1, endIndex: r[1] } } }; }); }",
  "const reqs = [];",
  "const ih = vals('Ideas')[0] || [];",
  "const irows = vals('Ideas').slice(1);",
  "const ghosts = [];",
  "irows.forEach(function(r, i){ const o = obj(ih, r); const row = i + 2; if (!o.idea_id && !o.topic) ghosts.push(row); });",
  "reqs.push.apply(reqs, delReqs('Ideas', merges(ghosts)));",
  "const sh = vals('Schedule')[0] || [];",
  "const srows = vals('Schedule').slice(1);",
  "const groups = {};",
  "srows.forEach(function(r, i){ const o = obj(sh, r); if (!o.schedule_id) return; const key = o.content_id || o.schedule_id; groups[key] = groups[key] || []; groups[key].push({ row: i + 2, o: o }); });",
  "const sDel = [];",
  "Object.keys(groups).forEach(function(k){ const arr = groups[k].slice().sort(function(a,b){ return String(a.o.updated_at || a.o.created_at || '').localeCompare(String(b.o.updated_at || b.o.created_at || '')) || (a.row - b.row); }); arr.pop(); arr.forEach(function(x){ sDel.push(x.row); }); });",
  "reqs.push.apply(reqs, delReqs('Schedule', merges(sDel)));",
  "const expected = ['content_id','date','idea_id','format','platforms','brief_json','ig_caption','ig_slides_json','threads_json','canva_design_ids','canva_edit_urls','canva_template_id','media_json','status','prev_status','approved_at','postiz_post_ids','postiz_group_id','posted_at','error','deleted_at','delete_reason','restored_at','created_at','updated_at'];",
  "const cv = vals('Content');",
  "const ch = cv[0] || [];",
  "const crows = cv.slice(1);",
  "const content = [expected.slice()];",
  "crows.forEach(function(r){ const o = obj(ch, r); if (!o.content_id && !o.date) return; content.push(expected.map(function(k){ return o[k] !== undefined ? o[k] : ''; })); });",
  "return [{ json: { deleteRequests: reqs, contentValues: content, ghosts: ghosts, scheduleDeleted: sDel, summary: 'ghostIdeas=' + ghosts.length + ' scheduleDeleted=' + sDel.length + ' deleteReqs=' + reqs.length + ' contentRows=' + (content.length - 1) } }];",
].join('\n');

const summaryCode = [
  "const p = $('Plan').first().json;",
  "return [{ json: { summary: p.summary, ghosts: p.ghosts, scheduleDeleted: p.scheduleDeleted, deleteRequests: (p.deleteRequests || []).length, contentRows: (p.contentValues || []).length - 1 } }];",
].join('\n');

const nodes = [
  L.manual('n_manual', 'Manual Start', [0, 0]),
  L.setNode('n_set', 'Settings', [220, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.httpJson('n_meta', 'Get Meta', [440, 0], 'GET', '=https://sheets.googleapis.com/v4/spreadsheets/{{ $json.spreadsheetId }}?fields=sheets.properties', { sheetsAuth: true }),
  L.httpJson('n_read', 'Read All', [660, 0], 'GET', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values:batchGet?ranges=Ideas!A%3AZ&ranges=Schedule!A%3AZ&ranges=Content!A%3AZ", { sheetsAuth: true }),
  L.codeNode('n_plan', 'Plan', [880, 0], planCode),
  L.httpJson('n_del', 'Batch Delete Rows', [1100, 0], 'POST', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}:batchUpdate", { sheetsAuth: true, body: '={{ JSON.stringify({ requests: $json.deleteRequests }) }}' }),
  L.httpJson('n_clear', 'Clear Content', [1320, 0], 'POST', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values/Content!A%3AZ:clear", { sheetsAuth: true }),
  L.httpJson('n_write', 'Write Content', [1540, 0], 'PUT', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values/Content!A1?valueInputOption=RAW", { sheetsAuth: true, body: "={{ JSON.stringify({ values: $('Plan').first().json.contentValues }) }}" }),
  L.codeNode('n_sum', 'Summary', [1760, 0], summaryCode),
];

const connections = L.connect(nodes.map(function(n){ return n.name; }));
fs.writeFileSync('workflows/_repair_sheet.json', JSON.stringify({ name: '_repair_sheet', nodes: nodes, connections: connections, settings: L.baseSettings(), active: false }, null, 2));
console.log('wrote _repair_sheet.json');
