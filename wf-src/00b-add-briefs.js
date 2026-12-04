const L = require('./lib');

const HEADERS = {
  Ideas: ['idea_id', 'week', 'day', 'topic', 'angle', 'format_hint', 'platforms', 'hook', 'rationale', 'status', 'prev_status', 'admin_note', 'deleted_at', 'delete_reason', 'restored_at', 'approved_at', 'created_at', 'updated_at'],
  Briefs: ['brief_id', 'week', 'day', 'date', 'idea_id', 'topic', 'angle', 'format', 'platforms', 'brief_json', 'status', 'prev_status', 'approved_at', 'created_at', 'updated_at'],
  Content: ['content_id', 'date', 'idea_id', 'format', 'platforms', 'brief_json', 'ig_caption', 'ig_slides_json', 'threads_json', 'canva_design_ids', 'canva_edit_urls', 'canva_template_id', 'media_json', 'status', 'prev_status', 'approved_at', 'postiz_post_ids', 'postiz_group_id', 'posted_at', 'error', 'deleted_at', 'delete_reason', 'restored_at', 'created_at', 'updated_at'],
};

const CONFIG_SEED = [
  ['canva_folder_id', 'FAHcaOpvf-k'],
  ['canva_brand_template_single_id', ''],
  ['canva_brand_template_carousel_id', ''],
  ['canva_brand_template_single_ids', ''],
  ['canva_brand_template_carousel_ids', ''],
  ['canva_template_rotation', 'balanced'],
  ['title_line_max', '15'],
  ['desc_min', '120'],
  ['desc_max', '160'],
  ['carousel_slides', '5'],
  ['threads_media', 'none'],
  ['brand_logo_url', ''],
  ['brand_cp', ''],
  ['layout_reference_url', ''],
  ['image_model', 'auto'],
  ['image_aspect_ratio', 'portrait_4_5'],
  ['canva_enabled', 'true'],
  ['logo_x', '40'],
  ['logo_y', '40'],
  ['logo_width', '180'],
  ['cp_x', '40'],
  ['cp_y', '1240'],
  ['cp_width', '220'],
  ['brand_cp_image_url', ''],
  ['content_pillars', '["Alur meeting & notulen","Task, deadline, prioritas","Budget & profitabilitas proyek","Kolaborasi tim & klien","Tools terpisah vs satu alur kendali","Studi kasus & kesalahan umum agency"]'],
  ['audience_pain_points', '["Info proyek tercecer di banyak tools","Deadline sering kelewat","Budget bocor tanpa terlihat","Meeting tidak produktif","Sulit tracking progres & klien"]'],
  ['niche_keywords', 'agency, konsultan, UKM jasa, manajemen proyek, alur kerja, meeting, task, budget, produktivitas, tools'],
  ['idea_model', 'deepseek-v4.1-flash'],
  ['idea_pool_size', '10'],
  ['daily_select_count', '2'],
  ['posting_times', '12:00,19:30'],
  ['idea_list_time', '08:00'],
  ['max_content_per_day', '2'],
  ['idea_daily_order', ''],
  ['schedule_grace_minutes', '60'],
];

const planCode = [
  "const headers = " + JSON.stringify(HEADERS) + ";",
  "const configSeed = " + JSON.stringify(CONFIG_SEED) + ";",
  "const meta = $('Get Meta').first().json || {};",
  "const api = $('Read Headers').first().json || {};",
  "const sheets = meta.sheets || [];",
  "const hasBriefs = sheets.some(function(s){ return ((s.properties||{}).title||'') === 'Briefs'; });",
  "function vals(title){ const vr = (api.valueRanges||[]).find(function(v){ return String(v.range||'').indexOf(title + '!') === 0; }); return (vr && vr.values) || []; }",
  "function hdr(title){ const v = vals(title); return (v[0]||[]).map(function(x){ return String(x||'').trim(); }); }",
  "function merge(existing, target){ const out = existing.slice(); target.forEach(function(h){ if (out.indexOf(h) < 0) out.push(h); }); return out; }",
  "const ideasHeader = merge(hdr('Ideas'), headers.Ideas);",
  "const contentHeader = merge(hdr('Content'), headers.Content);",
  "const briefsHeader = headers.Briefs;",
  "const cfgRows = vals('Config');",
  "const keys = cfgRows.slice(1).map(function(r){ return String((r&&r[0])||'').trim(); }).filter(Boolean);",
  "const configMissing = configSeed.filter(function(r){ return keys.indexOf(r[0]) < 0; });",
  "const summary = 'needsBriefsSheet=' + !hasBriefs + ' ideasCols=' + (ideasHeader.length - hdr('Ideas').length) + ' contentCols=' + (contentHeader.length - hdr('Content').length) + ' cfgMissing=' + configMissing.length;",
  "return [{ json: { needsSheet: !hasBriefs, briefsHeader: briefsHeader, ideasHeader: ideasHeader, contentHeader: contentHeader, configMissing: configMissing, hasMissingConfig: configMissing.length > 0, summary: summary } }];",
].join('\n');

const summaryCode = [
  "const p = $('Plan').first().json || {};",
  "return [{ json: { summary: p.summary || 'done', briefsHeader: (p.briefsHeader||[]).length, ideasHeader: (p.ideasHeader||[]).length, contentHeader: (p.contentHeader||[]).length, configMissing: (p.configMissing||[]).length } }];",
].join('\n');

function ifNode(id, name, pos, left, right) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: pos,
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
        conditions: [{ id: 'c' + id, leftValue: left, rightValue: right, operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  };
}

const nodes = [
  L.manual('n_manual', 'Manual Start', [0, 0]),
  L.setNode('n_set', 'Settings', [220, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.httpJson('n_meta', 'Get Meta', [440, 0], 'GET', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $json.spreadsheetId }}?fields=sheets.properties", { sheetsAuth: true }),
  L.httpJson('n_read', 'Read Headers', [660, 0], 'GET', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values:batchGet?ranges=Ideas!1%3A1&ranges=Content!1%3A1&ranges=Config!A%3AZ", { sheetsAuth: true }),
  L.codeNode('n_plan', 'Plan', [880, 0], planCode),
  ifNode('n_ifsheet', 'Needs Briefs Sheet', [1100, 0], '={{ $json.needsSheet }}', true),
  L.httpJson('n_add', 'Add Briefs Sheet', [1320, -120], 'POST', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}:batchUpdate", {
    sheetsAuth: true,
    body: "={{ JSON.stringify({ requests: [{ addSheet: { properties: { title: 'Briefs' } } }] }) }}",
  }),
  L.httpJson('n_wbriefs', 'Write Briefs Header', [1540, 0], 'PUT', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values/Briefs!A1?valueInputOption=RAW", {
    sheetsAuth: true,
    body: "={{ JSON.stringify({ values: [ $('Plan').first().json.briefsHeader ] }) }}",
  }),
  L.httpJson('n_wideas', 'Write Ideas Header', [1760, 0], 'PUT', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values/Ideas!A1?valueInputOption=RAW", {
    sheetsAuth: true,
    body: "={{ JSON.stringify({ values: [ $('Plan').first().json.ideasHeader ] }) }}",
  }),
  L.httpJson('n_wcontent', 'Write Content Header', [1980, 0], 'PUT', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values/Content!A1?valueInputOption=RAW", {
    sheetsAuth: true,
    body: "={{ JSON.stringify({ values: [ $('Plan').first().json.contentHeader ] }) }}",
  }),
  ifNode('n_ifcfg', 'Has Missing Config', [2200, 0], '={{ $("Plan").first().json.hasMissingConfig }}', true),
  L.httpJson('n_append', 'Append Config', [2420, -120], 'POST', "=https://sheets.googleapis.com/v4/spreadsheets/{{ $('Settings').first().json.spreadsheetId }}/values/Config!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", {
    sheetsAuth: true,
    body: "={{ JSON.stringify({ values: $('Plan').first().json.configMissing }) }}",
  }),
  L.codeNode('n_sum', 'Summary', [2640, 0], summaryCode),
];

const connections = {};
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Get Meta', type: 'main', index: 0 }]] };
connections['Get Meta'] = { main: [[{ node: 'Read Headers', type: 'main', index: 0 }]] };
connections['Read Headers'] = { main: [[{ node: 'Plan', type: 'main', index: 0 }]] };
connections['Plan'] = { main: [[{ node: 'Needs Briefs Sheet', type: 'main', index: 0 }]] };
connections['Needs Briefs Sheet'] = { main: [[{ node: 'Add Briefs Sheet', type: 'main', index: 0 }], [{ node: 'Write Briefs Header', type: 'main', index: 0 }]] };
connections['Add Briefs Sheet'] = { main: [[{ node: 'Write Briefs Header', type: 'main', index: 0 }]] };
connections['Write Briefs Header'] = { main: [[{ node: 'Write Ideas Header', type: 'main', index: 0 }]] };
connections['Write Ideas Header'] = { main: [[{ node: 'Write Content Header', type: 'main', index: 0 }]] };
connections['Write Content Header'] = { main: [[{ node: 'Has Missing Config', type: 'main', index: 0 }]] };
connections['Has Missing Config'] = { main: [[{ node: 'Append Config', type: 'main', index: 0 }], [{ node: 'Summary', type: 'main', index: 0 }]] };
connections['Append Config'] = { main: [[{ node: 'Summary', type: 'main', index: 0 }]] };

L.save('00b-add-briefs.json', {
  name: '00b - Add Briefs Tab',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 00b');
