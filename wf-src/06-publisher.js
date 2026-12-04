const L = require('./lib');

const CANVA_CRED = { canvaOAuth2Api: { id: 'F9aFUxB0sxaXWw3X', name: 'Canva OAuth2 (Pipeline)' } };
const canvaNode = (id, name, pos, parameters) => ({ id, name, type: '@canva/n8n-nodes-canva.canva', typeVersion: 1, position: pos, parameters, credentials: CANVA_CRED });

const selectDue = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "const schedules = $('Read Schedule').all().map(function(i){ return i.json; });",
  "function mediaOf(c){ try { const m = JSON.parse(c.media_json || '[]'); return Array.isArray(m) ? m : []; } catch (e) { return []; } }",
  "function threadOf(c){ try { return JSON.parse(c.threads_json || '[]'); } catch (e) { return []; } }",
  "function fmtOf(c){ let f = String((c && c.format) || '').toLowerCase(); try { const b = JSON.parse((c && c.brief_json) || '{}'); if (b && b.format) f = String(b.format).toLowerCase(); } catch (e) {} return ['single','carousel','thread'].indexOf(f) >= 0 ? f : 'single'; }",
  "function platsOf(c){ return fmtOf(c) === 'thread' ? 'threads' : 'instagram'; }",
  "function contentOf(cid){ return contents.find(function(c){ return String(c.content_id) === String(cid); }) || null; }",
  "const nowIso = new Date().toISOString();",
  "const nowMs = Date.now();",
  "let force = null;",
  "try { const e = $('Execute Workflow Trigger').first().json; if (e && e.content_id) force = e; } catch (err) {}",
  "const out = [];",
  "function pushPost(s, c, forced){",
  "  out.push({ json: { action: 'post', content_id: c.content_id, schedule_id: (s && s.schedule_id) || '', date: c.date || (s && s.date) || '', platforms: platsOf(c), ig_caption: c.ig_caption, thread: threadOf(c), media: mediaOf(c), type: 'now', dateIso: nowIso, cfg: cfg, topic: (s && s.topic) || '', canva_design_ids: c.canva_design_ids || '', canva_template_id: c.canva_template_id || '', chatId: String(cfg.telegram_chat_id || ''), forced: !!forced } });",
  "}",
  "if (force) {",
  "  const c = contentOf(force.content_id);",
  "  if (c) { const s = schedules.find(function(x){ return String(x.content_id) === String(c.content_id); }) || null; pushPost(s, c, true); }",
  "} else {",
  "  schedules.forEach(function(s){",
  "    if (String(s.status || '') !== 'approved') return;",
  "    if (s.posted_at) return;",
  "    if (!s.publish_at) return;",
  "    const pub = new Date(String(s.publish_at));",
  "    if (isNaN(pub.getTime())) return;",
  "    if (pub.getTime() > nowMs) return;",
  "    const c = contentOf(s.content_id);",
  "    if (!c) return;",
  "    if (String(c.status || '') !== 'approved') return;",
  "    pushPost(s, c, false);",
  "  });",
  "}",
  "if (!out.length) { return [{ json: { action: 'noop' } }]; }",
  "return out;",
].join('\n');

const mapChannels = [
  "let list = [];",
  "$input.all().forEach(function(i){ const j = i.json; if (Array.isArray(j)) { list = list.concat(j); } else if (j && (Array.isArray(j.integrations) || Array.isArray(j.data))) { list = list.concat(j.integrations || j.data); } else if (j && (j.id || j.identifier || j.providerIdentifier || j.provider)) { list.push(j); } });",
  "const channels = {};",
  "list.forEach(function(x){ if (!x) return; const k = String(x.providerIdentifier || x.identifier || x.platform || x.provider || '').toLowerCase(); if (!k) return; const key = k.indexOf('instagram') === 0 ? 'instagram' : k; if (x.id) channels[key] = x.id; });",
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
  "  const igId = (d.channels && d.channels.instagram) || (d.cfg && d.cfg.instagram_integration_id) || '';",
  "  const thId = (d.channels && d.channels.threads) || (d.cfg && d.cfg.threads_integration_id) || '';",
  "  const posts = [];",
  "  const missing = [];",
  "  if (plats.indexOf('instagram') >= 0 && imgs.length === 0) { out.push({ json: { build_error: 'Instagram butuh minimal 1 media (Canva kosong) untuk ' + d.content_id + '. Regenerate Canva dulu.', content_id: d.content_id, schedule_id: d.schedule_id, chatId: (d.cfg && d.cfg.telegram_chat_id) || '', topic: d.topic || '' } }); return; }",
  "  if (plats.indexOf('instagram') >= 0) { if (igId) { posts.push({ integration: { id: igId }, value: [{ content: d.ig_caption || '', image: imgs }], settings: { __type: 'instagram', post_type: 'post' } }); } else { missing.push('instagram'); } }",
  "  if (plats.indexOf('threads') >= 0) { if (thId) { const th = Array.isArray(d.thread) && d.thread.length ? d.thread : [d.ig_caption || '']; posts.push({ integration: { id: thId }, value: th.map(function(t){ return { content: t, image: [] }; }), settings: { __type: 'threads' } }); } else { missing.push('threads'); } }",
  "  if (missing.length) { out.push({ json: { build_error: 'Channel Postiz belum terhubung: ' + missing.join(', ') + ' (' + d.content_id + ')', content_id: d.content_id, chatId: (d.cfg && d.cfg.telegram_chat_id) || '', topic: d.topic || '' } }); return; }",
  "  if (!posts.length) { out.push({ json: { build_error: 'Tidak ada platform yang bisa diposting untuk ' + d.content_id, content_id: d.content_id, chatId: (d.cfg && d.cfg.telegram_chat_id) || '', topic: d.topic || '' } }); return; }",
  "  out.push({ json: { body: { type: d.type || 'schedule', shortLink: false, date: d.dateIso, tags: [], posts: posts }, content_id: d.content_id, schedule_id: d.schedule_id, cfg: d.cfg, canva_template_id: d.canva_template_id || '', chatId: (d.cfg && d.cfg.telegram_chat_id) || '', topic: d.topic || '' } });",
  "});",
  "return out;",
].join('\n');

const buildErrorTg = [
  L.CLEAN,
  "const j = $input.first().json || {};",
  "const sd = $getWorkflowStaticData('global');",
  "const key = String(j.content_id || j.schedule_id || j.build_error || 'err');",
  "const now = Date.now();",
  "sd.alerted = sd.alerted || {};",
  "const last = Number(sd.alerted[key] || 0);",
  "if (last && (now - last) < 3600000) { return []; }",
  "sd.alerted[key] = now;",
  "let t = '<b>POSTIZ GAGAL</b>\\n';",
  "t += 'Error: ' + esc(j.build_error || 'unknown') + '\\n';",
  "if (j.topic) t += 'Topik: ' + esc(j.topic) + '\\n';",
  "t += '\\nSemua perintah: /help';",
  "return [{ json: { chatId: j.chatId || '', text: t } }];",
].join('\n');

const parseResult = [
  "let meta = {};",
  "try { meta = $('Build Check').item.json; } catch (e) {}",
  "const raw = $input.first().json || {};",
  "const res = (raw && raw.body !== undefined) ? raw.body : raw;",
  "const ts = new Date().toISOString();",
  "function pickList(x) {",
  "  if (Array.isArray(x)) return x;",
  "  if (x && Array.isArray(x.posts)) return x.posts;",
  "  if (x && Array.isArray(x.data)) return x.data;",
  "  if (x && (x.postId || x.postID || (x.id && x.integration))) return [x];",
  "  return [];",
  "}",
  "const list = pickList(res);",
  "const first = list[0] || {};",
  "let err = (res && typeof res === 'object' && (res.message || res.error))",
  "  || (raw && raw.error && (raw.error.message || raw.error))",
  "  || (typeof res === 'string' ? res : '');",
  "if (!list.length && !err) err = 'Response Postiz tidak berisi postId';",
  "const ok = list.length > 0 && !err;",
  "const group = (res && (res.group || res.groupId)) || first.group || first.groupId || '';",
  "return [{ json: {",
  "  content_id: meta.content_id,",
  "  schedule_id: meta.schedule_id,",
  "  canva_template_id: meta.canva_template_id || '',",
  "  chatId: meta.chatId,",
  "  topic: meta.topic,",
  "  status: ok ? 'queued' : 'failed',",
  "  postiz_post_ids: ok ? JSON.stringify(list) : '',",
  "  postiz_group_id: ok ? group : '',",
  "  posted_at: ok ? ts : '',",
  "  updated_at: ts,",
  "  error: ok ? '' : String(err)",
  "} }];",
].join('\n');

const cleanContentUpdate = [
  "const allowed = ['content_id','status','postiz_post_ids','postiz_group_id','posted_at','error','updated_at','canva_template_id'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const cleanScheduleUpdate = [
  "const allowed = ['schedule_id','status','postiz_group_id','posted_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const buildTg = [
  L.CLEAN,
  "const j = $('Parse Result').first().json;",
  "const cfg = ($('Build Posts').first().json || {}).cfg || {};",
  "const ok = j.status !== 'failed';",
  "let t = ok ? '<b>POSTIZ QUEUED</b>' : '<b>POSTIZ GAGAL</b>';",
  "t += '\\n';",
  "t += '<b>Konten</b> <code>' + esc(j.content_id || '') + '</code>\\n';",
  "if (j.topic) t += '<b>Topik</b> ' + esc(j.topic) + '\\n';",
  "t += '<b>Status</b> ' + esc(j.status || '') + '\\n';",
  "if (!ok && j.error) t += '<b>Error</b> ' + esc(j.error) + '\\n';",
  "t += '\\nSemua perintah: /help';",
  "return [{ json: { chatId: cfg.telegram_chat_id || j.chatId || '', text: t } }];",
].join('\n');

const buildMissed = [
  L.CLEAN,
  "const rows = $('Select Due').all().map(function(i){ return i.json; }).filter(function(x){ return x.action === 'miss'; });",
  "if (!rows.length) { return [{ json: { chatId: '', text: '' } }]; }",
  "const cfg = rows[0].cfg || {};",
  "let t = '<b>TERLEWAT</b>\\n';",
  "rows.forEach(function(r){ t += '<code>' + esc(r.content_id || '') + '</code> ' + esc(r.topic || '') + '\\n'; });",
  "t += '\\nSemua perintah: /help';",
  "return [{ json: { chatId: cfg.telegram_chat_id || '', text: t } }];",
].join('\n');

const exportUrls = [
  "let base = {};",
  "try { base = $('Has Canva').item.json; } catch (e) { try { base = $('Map Channels').item.json; } catch (e2) { try { base = $('Map Channels').first().json; } catch (e3) { base = {}; } } }",
  "const j = ($json && $json.job) ? $json.job : ($json || {});",
  "const urls = (j.result && Array.isArray(j.result.urls)) ? j.result.urls : (Array.isArray(j.urls) ? j.urls : []);",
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
  { id: 'n_sched', name: 'Schedule Publisher', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [-40, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: '*/10 * * * *' }] } } },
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
  canvaNode('n_cex', 'Canva Export', [2160, -260], { resource: 'export', operation: 'export', designId: '={{ String($json.canva_design_ids || "").split(",")[0] }}', format: 'png', pollInterval: 2000, maxWait: 240 }),
  L.codeNode('n_curls', 'Export URLs', [2400, -260], exportUrls),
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
  {
    id: 'n_bcheck', name: 'Build Check', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [3920, 60],
    parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'bc1', leftValue: "={{ String($json.build_error || '') }}", operator: { type: 'string', operation: 'empty', singleValue: true } }], combinator: 'and' }, options: {} },
  },
  L.codeNode('n_betg', 'Build Error TG', [4140, 240], buildErrorTg),
  L.telegram('n_senderr', 'Send Error Telegram', [4360, 240]),
  L.httpJson('n_create', 'Create Post', [4360, 60], 'POST', '={{ $json.cfg.postiz_base_url + \'/posts\' }}', {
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
connections['Canva Export'] = { main: [[{ node: 'Export URLs', type: 'main', index: 0 }]] };
connections['Export URLs'] = { main: [[{ node: 'Init Media', type: 'main', index: 0 }]] };
connections['Keep Media'] = { main: [[{ node: 'Init Media', type: 'main', index: 0 }]] };
connections['Init Media'] = { main: [[{ node: 'Explode Media', type: 'main', index: 0 }]] };
connections['Explode Media'] = { main: [[{ node: 'Media Loop', type: 'main', index: 0 }]] };
connections['Media Loop'] = { main: [[{ node: 'Build Posts', type: 'main', index: 0 }], [{ node: 'IF Has URL', type: 'main', index: 0 }]] };
connections['IF Has URL'] = { main: [[{ node: 'Upload From URL', type: 'main', index: 0 }], [{ node: 'Collect Media', type: 'main', index: 0 }]] };
connections['Upload From URL'] = { main: [[{ node: 'Collect Media', type: 'main', index: 0 }]] };
connections['Collect Media'] = { main: [[{ node: 'Media Loop', type: 'main', index: 0 }]] };
connections['Build Posts'] = { main: [[{ node: 'Build Check', type: 'main', index: 0 }]] };
connections['Build Check'] = { main: [[{ node: 'Create Post', type: 'main', index: 0 }], [{ node: 'Build Error TG', type: 'main', index: 0 }]] };
connections['Build Error TG'] = { main: [[{ node: 'Send Error Telegram', type: 'main', index: 0 }]] };
connections['Create Post'] = { main: [[{ node: 'Parse Result', type: 'main', index: 0 }]] };
connections['Parse Result'] = { main: [[{ node: 'Clean Content Update', type: 'main', index: 0 }, { node: 'Clean Schedule Update', type: 'main', index: 0 }, { node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Clean Content Update'] = { main: [[{ node: 'Update Content', type: 'main', index: 0 }]] };
connections['Clean Schedule Update'] = { main: [[{ node: 'Update Schedule', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };
connections['Build Missed'] = { main: [[{ node: 'Send Missed', type: 'main', index: 0 }]] };

L.save('06-publisher.json', {
  name: '06 - Publisher',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});
