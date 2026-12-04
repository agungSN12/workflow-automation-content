const L = require('./lib');

const plan = [
  "const ideas = $('Read Ideas').all().map(function(i){ return i.json; });",
  "const briefs = $('Read Briefs').all().map(function(i){ return i.json; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "const schedules = $('Read Schedule').all().map(function(i){ return i.json; });",
  "function fmtIdea(o){ return String((o && o.format_hint) || 'single').toLowerCase() === 'thread' ? 'thread' : 'instagram'; }",
  "function fmtBrief(o){ let f = String((o && o.format) || '').toLowerCase(); try { const b = JSON.parse((o && o.brief_json) || '{}'); if (b && b.format) f = String(b.format).toLowerCase(); } catch (e) {} return f === 'thread' ? 'thread' : 'instagram'; }",
  "function fmtContent(o){ let f = String((o && o.format) || '').toLowerCase(); try { const b = JSON.parse((o && o.brief_json) || '{}'); if (b && b.format) f = String(b.format).toLowerCase(); } catch (e) {} return f === 'thread' ? 'thread' : 'instagram'; }",
  "function plats(f){ return f === 'thread' ? 'threads' : 'instagram'; }",
  "const cmap = {};",
  "contents.forEach(function(c){ if (c.content_id) cmap[String(c.content_id)] = c; });",
  "const ideaUpdates = ideas.filter(function(o){ return o.idea_id && String(o.platforms || '') !== plats(fmtIdea(o)); }).map(function(o){ const r = Object.assign({}, o); r.platforms = plats(fmtIdea(o)); return r; });",
  "const briefUpdates = briefs.filter(function(o){ return o.brief_id && String(o.platforms || '') !== plats(fmtBrief(o)); }).map(function(o){ const r = Object.assign({}, o); r.platforms = plats(fmtBrief(o)); return r; });",
  "const contentUpdates = contents.filter(function(o){ return o.content_id && String(o.platforms || '') !== plats(fmtContent(o)); }).map(function(o){ const r = Object.assign({}, o); r.platforms = plats(fmtContent(o)); return r; });",
  "const scheduleUpdates = schedules.filter(function(s){ return s.schedule_id; }).map(function(s){ const c = cmap[String(s.content_id || '')]; const f = c ? fmtContent(c) : (String(s.format_plan || 'single').toLowerCase() === 'thread' ? 'thread' : 'instagram'); return { row: s, platforms: plats(f) }; }).filter(function(x){ return String(x.row.platforms || '') !== x.platforms; }).map(function(x){ const r = Object.assign({}, x.row); r.platforms = x.platforms; return r; });",
  "return [{ json: { ideaUpdates: ideaUpdates, briefUpdates: briefUpdates, contentUpdates: contentUpdates, scheduleUpdates: scheduleUpdates, ideaCount: ideaUpdates.length, briefCount: briefUpdates.length, contentCount: contentUpdates.length, scheduleCount: scheduleUpdates.length } }];",
].join('\n');

const items = function(name) {
  return [
    "const p = $('Plan').first().json;",
    "return (p." + name + " || []).map(function(r){ return { json: r }; });",
  ].join('\n');
};

const summary = [
  "const p = $('Plan').first().json;",
  "return [{ json: { ideas: p.ideaCount || 0, briefs: p.briefCount || 0, contents: p.contentCount || 0, schedules: p.scheduleCount || 0, ideaRows: (p.ideaUpdates || []).map(function(r){ return r.idea_id + '->' + r.platforms; }), briefRows: (p.briefUpdates || []).map(function(r){ return r.brief_id + '->' + r.platforms; }), contentRows: (p.contentUpdates || []).map(function(r){ return r.content_id + '->' + r.platforms; }), scheduleRows: (p.scheduleUpdates || []).map(function(r){ return r.schedule_id + '->' + r.platforms; }) } }];",
].join('\n');

const nodes = [
  {
    id: 'n_wh',
    name: 'Webhook',
    type: 'n8n-nodes-base.webhook',
    typeVersion: 2,
    position: [0, 0],
    webhookId: '33333333-3333-4333-8333-333333333301',
    parameters: { path: 'migrate-platforms', responseMode: 'lastNode', options: {} },
  },
  L.setNode('n_set', 'Settings', [220, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [440, 0], ['Ideas', 'Briefs', 'Content', 'Schedule']),
  L.codeExtract('n_ideas', 'Read Ideas', [660, -180], 'Ideas'),
  L.codeExtract('n_briefs', 'Read Briefs', [660, -60], 'Briefs'),
  L.codeExtract('n_content', 'Read Content', [660, 60], 'Content'),
  L.codeExtract('n_sched', 'Read Schedule', [660, 180], 'Schedule'),
  L.codeNode('n_plan', 'Plan', [880, 0], plan),
  L.codeNode('n_iitems', 'Idea Items', [1100, -240], items('ideaUpdates')),
  L.gsWrite('n_wideas', 'Write Ideas', [1320, -240], 'Ideas', 'appendOrUpdate', 'idea_id'),
  L.codeNode('n_bitems', 'Brief Items', [1100, -120], items('briefUpdates')),
  L.gsWrite('n_wbriefs', 'Write Briefs', [1320, -120], 'Briefs', 'appendOrUpdate', 'brief_id'),
  L.codeNode('n_citems', 'Content Items', [1100, 0], items('contentUpdates')),
  L.gsWrite('n_wcontent', 'Write Content', [1320, 0], 'Content', 'appendOrUpdate', 'content_id'),
  L.codeNode('n_sitems', 'Schedule Items', [1100, 120], items('scheduleUpdates')),
  L.gsWrite('n_wsched', 'Write Schedule', [1320, 120], 'Schedule', 'appendOrUpdate', 'schedule_id'),
  L.codeNode('n_sum', 'Summary', [880, 320], summary),
];

const connections = {};
connections['Webhook'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Ideas', type: 'main', index: 0 }]] };
connections['Read Ideas'] = { main: [[{ node: 'Read Briefs', type: 'main', index: 0 }]] };
connections['Read Briefs'] = { main: [[{ node: 'Read Content', type: 'main', index: 0 }]] };
connections['Read Content'] = { main: [[{ node: 'Read Schedule', type: 'main', index: 0 }]] };
connections['Read Schedule'] = { main: [[{ node: 'Plan', type: 'main', index: 0 }]] };
connections['Plan'] = {
  main: [[
    { node: 'Idea Items', type: 'main', index: 0 },
    { node: 'Brief Items', type: 'main', index: 0 },
    { node: 'Content Items', type: 'main', index: 0 },
    { node: 'Schedule Items', type: 'main', index: 0 },
    { node: 'Summary', type: 'main', index: 0 },
  ]],
};
connections['Idea Items'] = { main: [[{ node: 'Write Ideas', type: 'main', index: 0 }]] };
connections['Brief Items'] = { main: [[{ node: 'Write Briefs', type: 'main', index: 0 }]] };
connections['Content Items'] = { main: [[{ node: 'Write Content', type: 'main', index: 0 }]] };
connections['Schedule Items'] = { main: [[{ node: 'Write Schedule', type: 'main', index: 0 }]] };

L.save('_migrate_platforms.json', {
  name: '_migrate_platforms',
  nodes: nodes,
  connections: connections,
  settings: L.baseSettings(),
  active: false,
});
