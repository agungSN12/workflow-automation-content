const L = require('./lib');

const selectDue = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "const schedules = $('Read Schedule').all().map(function(i){ return i.json; });",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function ymd(d) { return d.toISOString().slice(0, 10); }",
  "const now = wib();",
  "const today = ymd(now);",
  "const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();",
  "let force = null;",
  "try { const e = $('Execute Workflow Trigger').first().json; if (e && e.content_id) force = e; } catch (err) {}",
  "function schedFor(c) { return schedules.find(function(s){ return String(s.content_id) === String(c.content_id) || s.date === c.date; }); }",
  "function mediaOf(c) { try { const m = JSON.parse(c.media_json || '[]'); return Array.isArray(m) ? m : []; } catch (e) { return []; } }",
  "const out = [];",
  "if (force) {",
  "  const c = contents.find(function(x){ return String(x.content_id) === String(force.content_id); });",
  "  if (c && (c.status === 'approved' || c.status === 'missed')) {",
  "    const s = schedFor(c);",
  "    out.push({ json: { action: 'post', content_id: c.content_id, schedule_id: s ? s.schedule_id : '', date: c.date, platforms: c.platforms, ig_caption: c.ig_caption, thread: (function(){ try { return JSON.parse(c.threads_json || '[]'); } catch (e) { return []; } })(), media: mediaOf(c), type: 'now', dateIso: now.toISOString(), cfg: cfg, topic: s ? s.topic : '', forced: true, canva_design_ids: c.canva_design_ids || '', canva_mode: cfg.canva_mode || '', canva_api_base: cfg.canva_api_base || 'https://api.canva.com/rest/v1' } });",
  "  }",
  "} else {",
  "  contents.filter(function(c){ return c.date === today && c.status === 'approved'; }).forEach(function(c){",
  "    const s = schedFor(c);",
  "    if (s && s.status !== 'approved' && s.status !== 'published') return;",
  "    const late = minutes >= 615;",
  "    out.push({ json: { action: late ? 'miss' : 'post', content_id: c.content_id, schedule_id: s ? s.schedule_id : '', date: c.date, platforms: c.platforms, ig_caption: c.ig_caption, thread: (function(){ try { return JSON.parse(c.threads_json || '[]'); } catch (e) { return []; } })(), media: mediaOf(c), type: minutes >= 600 ? 'now' : 'schedule', dateIso: minutes >= 600 ? now.toISOString() : (today + 'T' + (cfg.posting_time || '10:00') + ':00+07:00'), cfg: cfg, topic: s ? s.topic : '', forced: false, canva_design_ids: c.canva_design_ids || '', canva_mode: cfg.canva_mode || '', canva_api_base: cfg.canva_api_base || 'https://api.canva.com/rest/v1' } });",
  "  });",
  "}",
  "if (!out.length) { return [{ json: { action: 'noop' } }]; }",
  "return out;",
].join('\n');

const mapChannels = [
  "const raw = $input.first().json;",
  "const list = Array.isArray(raw) ? raw : (raw.integrations || raw.data || []);",
  "const channels = {};",
  "list.forEach(function(x){ const k = String(x.providerIdentifier || x.identifier || x.platform || x.provider || '').toLowerCase(); if (!k) return; const key = k.indexOf('instagram') === 0 ? 'instagram' : k; channels[key] = x.id; });",
  "const due = $('Select Due').all().map(function(i){ return i.json; }).filter(function(x){ return x.action === 'post'; });",
  "return due.map(function(d){ return { json: Object.assign({}, d, { channels: channels }) }; });",
].join('\n');

const initMedia = [
  "const sd = $getWorkflowStaticData('global');",
  "sd.media = [];",
  "return $input.all();",
].join('\n');

const explodeMedia = [
  "const out = [];",
  "const items = $input.all().filter(function(i){ return i.json.content_id; });",
  "items.forEach(function(i, idx){",
  "  const d = i.json;",
  "  const media = Array.isArray(d.media) ? d.media : [];",
  "  if (!media.length) { out.push({ json: { dueIndex: idx, mediaIndex: 0, url: '' } }); }",
  "  else { media.forEach(function(m, mi){ out.push({ json: { dueIndex: idx, mediaIndex: mi, url: (typeof m === 'string' ? m : (m.path || m.url || '')) } }); }); }",
  "});",
  "return out;",
].join('\n');

const collectMedia = [
  "const sd = $getWorkflowStaticData('global');",
  "sd.media = sd.media || [];",
  "let meta = {};",
  "try { meta = $('Media Loop').item.json; } catch (e) {}",
  "const j = $input.first().json || {};",
  "if (meta.url && j.id) { sd.media.push({ dueIndex: meta.dueIndex, mediaIndex: meta.mediaIndex, id: j.id, path: j.path || meta.url }); }",
  "return [{ json: { ok: true } }];",
].join('\n');

const buildPosts = [
  "const due = $('Map Channels').all().map(function(i){ return i.json; }).filter(function(d){ return d.content_id; });",
  "const sd = $getWorkflowStaticData('global');",
  "const media = sd.media || [];",
  "const out = [];",
  "due.forEach(function(d, idx){",
  "  const imgs = media.filter(function(m){ return m.dueIndex === idx; }).map(function(m){ return { id: m.id, path: m.path }; });",
  "  const plats = String(d.platforms || '').split(',').map(function(s){ return s.trim().toLowerCase(); });",
  "  const posts = [];",
  "  if (plats.indexOf('instagram') >= 0 && d.channels && d.channels.instagram) { posts.push({ integration: { id: d.channels.instagram }, value: [{ content: d.ig_caption || '', image: imgs }], settings: { __type: 'instagram', post_type: 'post' } }); }",
  "  if (plats.indexOf('threads') >= 0 && d.channels && d.channels.threads) { const th = Array.isArray(d.thread) && d.thread.length ? d.thread : [d.ig_caption || '']; posts.push({ integration: { id: d.channels.threads }, value: th.map(function(t){ return { content: t, image: [] }; }), settings: { __type: 'threads' } }); }",
  "  if (!posts.length) return;",
  "  out.push({ json: { body: { type: d.type || 'schedule', shortLink: false, date: d.dateIso, tags: [], posts: posts }, content_id: d.content_id, schedule_id: d.schedule_id, cfg: d.cfg, chatId: (d.cfg && d.cfg.telegram_chat_id) || '', topic: d.topic || '' } });",
  "});",
  "return out;",
].join('\n');

const parseResult = [
  "let meta = {};",
  "try { meta = $('Build Posts').item.json; } catch (e) {}",
  "const r = $input.first().json || {};",
  "const ts = new Date().toISOString();",
  "const ids = Array.isArray(r) ? r : (r.posts || [r]);",
  "const group = r.group || (ids[0] && ids[0].group) || r.id || '';",
  "return [{ json: { content_id: meta.content_id, schedule_id: meta.schedule_id, chatId: meta.chatId, topic: meta.topic, status: 'queued', postiz_post_ids: JSON.stringify(ids), postiz_group_id: group, posted_at: ts, updated_at: ts, error: r.message || r.error || '' } }];",
].join('\n');

const cleanContentUpdate = [
  "const allowed = ['content_id','status','postiz_post_ids','postiz_group_id','posted_at','error','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const cleanScheduleUpdate = [
  "const allowed = ['schedule_id','status','postiz_group_id','posted_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const buildTg = [
  "const j = $('Parse Result').first().json;",
  "const cfg = ($('Build Posts').first().json || {}).cfg || {};",
  "let t = '*POSTIZ QUEUED*\\n\\n' + j.content_id + '\\n' + (j.topic || '') + '\\nStatus: ' + j.status;",
  "if (j.error) t += '\\nError: ' + j.error;",
  "return [{ json: { chatId: cfg.telegram_chat_id || j.chatId || '', text: t } }];",
].join('\n');

const buildMissed = [
  "const rows = $('Select Due').all().map(function(i){ return i.json; }).filter(function(x){ return x.action === 'miss'; });",
  "if (!rows.length) { return [{ json: { chatId: '', text: '' } }]; }",
  "const cfg = rows[0].cfg || {};",
  "let t = '*TERLEWAT 10:15*\\n\\nBelum diposting:\\n';",
  "rows.forEach(function(r){ t += '• ' + r.content_id + ' — ' + (r.topic || '') + '\\n  /post-content ' + r.content_id + '\\n'; });",
  "return [{ json: { chatId: cfg.telegram_chat_id || '', text: t } }];",
].join('\n');

const exportUrls = [
  "let base = {};",
  "try { base = $('Map Channels').item.json; } catch (e) { try { base = $('Map Channels').first().json; } catch (e2) {} }",
  "const j = ($json && $json.job) ? $json.job : ($json || {});",
  "const urls = Array.isArray(j.urls) ? j.urls : [];",
  "return [{ json: Object.assign({}, base, { media: urls }) }];",
].join('\n');

const keepMedia = [
  "return $input.all();",
].join('\n');

function rule(key, index) {
  return {
    conditions: {
      options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
      conditions: [{ id: 'r' + index, leftValue: '={{ $json.action }}', rightValue: key, operator: { type: 'string', operation: 'equals' } }],
      combinator: 'and',
    },
    renameOutput: true,
    outputKey: key,
  };
}

const nodes = [
  { id: 'n_sched', name: 'Schedule Publisher', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [-40, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: '*/15 6-21 * * *' }] } } },
  { id: 'n_ewt', name: 'Execute Workflow Trigger', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [-40, 220], parameters: { inputSource: 'passthrough' } },
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Content', 'Schedule']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_content', 'Read Content', [620, 0], 'Content'),
  L.codeExtract('n_schedr', 'Read Schedule', [840, 0], 'Schedule'),
  L.codeNode('n_due', 'Select Due', [1060, 0], selectDue),
  { id: 'n_sw', name: 'Switch Action', type: 'n8n-nodes-base.switch', typeVersion: 3, position: [1280, 0], parameters: { rules: { values: [rule('post', 0), rule('miss', 1), rule('noop', 2)] }, options: {} } },
  L.httpJson('n_int', 'Get Integrations', [1500, -120], 'GET', '={{ $json.cfg.postiz_base_url + \'/integrations\' }}', { headerAuth: true }),
  L.codeNode('n_map', 'Map Channels', [1720, -120], mapChannels),
  { id: 'n_ifcanva', name: 'Has Canva', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [1940, -120], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'cc1', leftValue: '={{ String($json.canva_design_ids || \'\') }}', rightValue: '', operator: { type: 'string', operation: 'notEquals' } }], combinator: 'and' }, options: {} } },
  L.httpJson('n_cex', 'Canva Export', [2160, -260], 'POST', '={{ $json.canva_api_base + \'/exports\' }}', {
    headerAuth: true,
    body: '={{ JSON.stringify({ design_id: String($json.canva_design_ids || \'\').split(\',\')[0], format: { type: \'png\' } }) }}',
  }),
  { id: 'n_cwait', name: 'Wait Export', type: 'n8n-nodes-base.wait', typeVersion: 1.1, position: [2380, -260], parameters: { resume: 'timeInterval', amount: 10, unit: 'seconds' } },
  L.httpJson('n_cst', 'Canva Export Status', [2600, -260], 'GET', '={{ $(\'Map Channels\').first().json.canva_api_base + \'/exports/\' + (($json.job && $json.job.id) ? $json.job.id : \'\') }}', { headerAuth: true }),
  L.codeNode('n_curls', 'Export URLs', [2820, -260], exportUrls),
  L.codeNode('n_keep', 'Keep Media', [2160, 0], keepMedia),
  L.codeNode('n_init', 'Init Media', [3040, -120], initMedia),
  L.codeNode('n_explode', 'Explode Media', [3260, -120], explodeMedia),
  { id: 'n_loop', name: 'Media Loop', type: 'n8n-nodes-base.splitInBatches', typeVersion: 3, position: [3480, -120], parameters: { batchSize: 1, options: {} } },
  { id: 'n_if', name: 'IF Has URL', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [3700, -120], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'c1', leftValue: '={{ String($json.url || \'\') }}', rightValue: '', operator: { type: 'string', operation: 'notEquals' } }], combinator: 'and' }, options: {} } },
  L.httpJson('n_upload', 'Upload From URL', [3920, -220], 'POST', '={{ $(\'Map Channels\').first().json.cfg.postiz_base_url + \'/upload-from-url\' }}', {
    headerAuth: true,
    body: '={{ JSON.stringify({ url: $json.url }) }}',
  }),
  L.codeNode('n_collect', 'Collect Media', [4140, -120], collectMedia),
  L.codeNode('n_posts', 'Build Posts', [3700, 60], buildPosts),
  L.httpJson('n_create', 'Create Post', [2820, 60], 'POST', '={{ $json.cfg.postiz_base_url + \'/posts\' }}', {
    headerAuth: true,
    body: '={{ JSON.stringify($json.body) }}',
  }),
  L.codeNode('n_result', 'Parse Result', [3040, 60], parseResult),
  L.codeNode('n_cc', 'Clean Content Update', [3260, 0], cleanContentUpdate),
  L.gsWrite('n_uc', 'Update Content', [3480, 0], 'Content', 'appendOrUpdate', 'content_id'),
  L.codeNode('n_cs', 'Clean Schedule Update', [3260, 200], cleanScheduleUpdate),
  L.gsWrite('n_us', 'Update Schedule', [3480, 200], 'Schedule', 'appendOrUpdate', 'schedule_id'),
  L.codeNode('n_tg', 'Build Telegram', [3260, 400], buildTg),
  L.telegram('n_send', 'Send Telegram', [3480, 400]),
  L.codeNode('n_miss', 'Build Missed', [1500, 140], buildMissed),
  L.telegram('n_sendm', 'Send Missed', [1720, 140]),
  { id: 'n_noop', name: 'Noop', type: 'n8n-nodes-base.noOp', typeVersion: 1, position: [1720, 320], parameters: {} },
];

const connections = {};
connections['Schedule Publisher'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Execute Workflow Trigger'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Content', type: 'main', index: 0 }]] };
connections['Read Content'] = { main: [[{ node: 'Read Schedule', type: 'main', index: 0 }]] };
connections['Read Schedule'] = { main: [[{ node: 'Select Due', type: 'main', index: 0 }]] };
connections['Select Due'] = { main: [[{ node: 'Switch Action', type: 'main', index: 0 }]] };
connections['Switch Action'] = {
  main: [
    [{ node: 'Get Integrations', type: 'main', index: 0 }],
    [{ node: 'Build Missed', type: 'main', index: 0 }],
    [{ node: 'Noop', type: 'main', index: 0 }],
  ],
};
connections['Get Integrations'] = { main: [[{ node: 'Map Channels', type: 'main', index: 0 }]] };
connections['Map Channels'] = { main: [[{ node: 'Has Canva', type: 'main', index: 0 }]] };
connections['Has Canva'] = { main: [[{ node: 'Canva Export', type: 'main', index: 0 }], [{ node: 'Keep Media', type: 'main', index: 0 }]] };
connections['Canva Export'] = { main: [[{ node: 'Wait Export', type: 'main', index: 0 }]] };
connections['Wait Export'] = { main: [[{ node: 'Canva Export Status', type: 'main', index: 0 }]] };
connections['Canva Export Status'] = { main: [[{ node: 'Export URLs', type: 'main', index: 0 }]] };
connections['Export URLs'] = { main: [[{ node: 'Init Media', type: 'main', index: 0 }]] };
connections['Keep Media'] = { main: [[{ node: 'Init Media', type: 'main', index: 0 }]] };
connections['Init Media'] = { main: [[{ node: 'Explode Media', type: 'main', index: 0 }]] };
connections['Explode Media'] = { main: [[{ node: 'Media Loop', type: 'main', index: 0 }]] };
connections['Media Loop'] = { main: [[{ node: 'Build Posts', type: 'main', index: 0 }], [{ node: 'IF Has URL', type: 'main', index: 0 }]] };
connections['IF Has URL'] = { main: [[{ node: 'Upload From URL', type: 'main', index: 0 }], [{ node: 'Collect Media', type: 'main', index: 0 }]] };
connections['Upload From URL'] = { main: [[{ node: 'Collect Media', type: 'main', index: 0 }]] };
connections['Collect Media'] = { main: [[{ node: 'Media Loop', type: 'main', index: 0 }]] };
connections['Build Posts'] = { main: [[{ node: 'Create Post', type: 'main', index: 0 }]] };
connections['Create Post'] = { main: [[{ node: 'Parse Result', type: 'main', index: 0 }]] };
connections['Parse Result'] = { main: [[{ node: 'Clean Content Update', type: 'main', index: 0 }, { node: 'Clean Schedule Update', type: 'main', index: 0 }, { node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Clean Content Update'] = { main: [[{ node: 'Update Content', type: 'main', index: 0 }]] };
connections['Clean Schedule Update'] = { main: [[{ node: 'Update Schedule', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };
connections['Build Missed'] = { main: [[{ node: 'Send Missed', type: 'main', index: 0 }]] };

L.save('04-canva-postiz-publisher.json', {
  name: '04 - Canva Postiz Publisher',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});
