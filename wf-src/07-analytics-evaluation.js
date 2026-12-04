const L = require('./lib');

const selectPosts = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function ymd(d) { return d.toISOString().slice(0, 10); }",
  "const today = ymd(wib());",
  "const from = ymd(new Date(wib().getTime() - 7 * 86400000));",
  "const out = [];",
  "contents.filter(function(c){ return c.date >= from && c.date <= today && (c.status === 'queued' || c.status === 'posted'); }).forEach(function(c){",
  "  let ids = [];",
  "  try { const p = JSON.parse(c.postiz_post_ids || '[]'); const arr = Array.isArray(p) ? p : (p.posts || []); ids = arr.map(function(x){ return (typeof x === 'string') ? x : (x.id || x.postId || ''); }).filter(Boolean); } catch (e) {}",
  "  if (!ids.length && c.postiz_group_id) ids = [c.postiz_group_id];",
  "  const plats = String(c.platforms || 'instagram,threads').split(',').map(function(s){ return s.trim().toLowerCase(); });",
  "  ids.forEach(function(pid, i){ out.push({ json: { cfg: cfg, content_id: c.content_id, date: c.date, post_id: pid, platform: plats[i] || plats[0] || 'instagram', ig_caption: c.ig_caption || '', topic: c.brief_json || '' } }); });",
  "});",
  "return out;",
].join('\n');

const initStats = [
  "const sd = $getWorkflowStaticData('global');",
  "sd.stats = [];",
  "return $input.all();",
].join('\n');

const collectStats = [
  "const sd = $getWorkflowStaticData('global');",
  "sd.stats = sd.stats || [];",
  "let meta = {};",
  "try { meta = $('Post Loop').item.json; } catch (e) {}",
  "const res = $input.first().json;",
  "sd.stats.push({ meta: meta, metrics: Array.isArray(res) ? res : [] });",
  "return [{ json: { ok: true } }];",
].join('\n');

const buildAnalytics = [
  "const sd = $getWorkflowStaticData('global');",
  "const stats = sd.stats || [];",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "const today = wib().toISOString().slice(0, 10);",
  "function pick(metrics, label) { const m = metrics.find(function(x){ return String(x.label || '').toLowerCase().indexOf(label) >= 0; }); if (!m || !m.data || !m.data.length) return 0; const last = m.data[m.data.length - 1]; return Number(last.total) || 0; }",
  "const rows = [];",
  "stats.forEach(function(s){",
  "  const m = s.metrics || [];",
  "  const impressions = pick(m, 'impression') || pick(m, 'view') || pick(m, 'reach');",
  "  const likes = pick(m, 'like');",
  "  const comments = pick(m, 'comment');",
  "  const shares = pick(m, 'share') || pick(m, 'repost');",
  "  const saves = pick(m, 'save') || pick(m, 'bookmark');",
  "  const followers = pick(m, 'follower');",
  "  const er = impressions > 0 ? Math.round(((likes + comments + shares + saves) / impressions) * 10000) / 100 : 0;",
  "  rows.push({ date: s.meta.date || today, platform: s.meta.platform || '', post_id: s.meta.post_id || '', content_id: s.meta.content_id || '', impressions: impressions, likes: likes, comments: comments, shares: shares, saves: saves, followers: followers, engagement_rate: er, raw_json: JSON.stringify(m), created_at: new Date().toISOString() });",
  "});",
  "function platformRows(nodeName, platform) { let arr = []; try { const j = $(nodeName).first().json; arr = Array.isArray(j) ? j : []; } catch (e) {} if (!arr.length) return; const p = {}; arr.forEach(function(x){ const d = x.data && x.data.length ? x.data[x.data.length - 1] : null; if (d) p[String(x.label || '').toLowerCase()] = Number(d.total) || 0; }); rows.push({ date: today, platform: platform, post_id: '', content_id: '', impressions: p['impressions'] || p['views'] || 0, likes: p['likes'] || 0, comments: p['comments'] || 0, shares: p['shares'] || 0, saves: p['saves'] || 0, followers: p['followers'] || 0, engagement_rate: 0, raw_json: JSON.stringify(arr), created_at: new Date().toISOString() }); }",
  "platformRows('IG Analytics', 'instagram');",
  "platformRows('Threads Analytics', 'threads');",
  "return rows.map(function(r){ return { json: r }; });",
].join('\n');

const buildEvalPrompt = [
  "const rows = $input.all().map(function(i){ return i.json; });",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-4);",
  "const prompt = ['Kamu analis performa media sosial.','Analisis data 7 hari berikut dan beri evaluasi jujur.','DATA: ' + JSON.stringify(rows),'GUIDELINES SAAT INI: ' + JSON.stringify(guides),'INSIGHTS SEBELUMNYA: ' + JSON.stringify(insights),'','Tulis summary, top_content, patterns, recommendations sebagai teks polos, bahasa natural, tanpa emoji, tanpa markdown, tanpa heading #. Boleh hashtag.','Balas HANYA JSON valid: {\"summary\":\"...\",\"top_content\":\"...\",\"patterns\":[\"...\"],\"recommendations\":[\"...\"],\"guideline_updates\":[{\"platform\":\"instagram\",\"max_chars\":2200,\"hook_rules\":\"...\",\"structure\":\"...\",\"caption_style\":\"...\",\"hashtag_rules\":\"...\",\"cta_rules\":\"...\",\"visual_rules\":\"...\",\"notes\":\"...\"}]}'].join('\\n');",
  "return [{ json: { prompt: prompt, rows: rows } }];",
].join('\n');

const parseEval = [
  "function parse(text) { const s = String(text || ''); const o = s.match(/\\{[\\s\\S]*\\}/); if (o) { try { return JSON.parse(o[0]); } catch (e) {} } return null; }",
  L.CLEAN,
  "const e = parse($json.text) || {};",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function isoWeek(d) { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const ys = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); const w = Math.ceil(((t - ys) / 86400000 + 1) / 7); return t.getUTCFullYear() + '-W' + String(w).padStart(2, '0'); }",
  "const week = isoWeek(wib());",
  "const ts = new Date().toISOString();",
  "const updates = Array.isArray(e.guideline_updates) ? e.guideline_updates : [];",
  "const vers = {};",
  "guides.forEach(function(g){ const v = Number(g.version) || 1; vers[g.platform] = Math.max(vers[g.platform] || 0, v); });",
  "const guidelineRows = updates.map(function(u){ const p = String(u.platform || 'instagram'); const v = (vers[p] || 0) + 1; vers[p] = v; const prefix = p === 'instagram' ? 'IG' : 'TH'; return { guideline_id: 'GUIDE-' + prefix + '-v' + v, platform: p, version: v, active: 'TRUE', max_chars: u.max_chars || '', hook_rules: clean(u.hook_rules), structure: clean(u.structure), caption_style: clean(u.caption_style), hashtag_rules: clean(u.hashtag_rules), cta_rules: clean(u.cta_rules), visual_rules: clean(u.visual_rules), notes: clean(u.notes), created_at: ts }; });",
  "const patterns = Array.isArray(e.patterns) ? e.patterns.map(clean) : [];",
  "const recs = Array.isArray(e.recommendations) ? e.recommendations.map(clean) : [];",
  "const insight = { week: week, summary: clean(e.summary), top_content: clean(e.top_content), patterns_json: JSON.stringify(patterns), recommendations_json: JSON.stringify(recs), applied: 'FALSE', created_at: ts };",
  "let tg = '<b>EVALUASI MINGGUAN ' + esc(week || '') + '</b>\\n';",
  "tg += '<b>Ringkasan</b>\\n' + esc(clean(e.summary)) + '\\n';",
  "tg += '<b>Top Konten</b> ' + esc(clean(e.top_content) || '-') + '\\n';",
  "tg += '<b>Pola</b>\\n' + (patterns.length ? patterns.map(function(x){ return '- ' + esc(x); }).join('\\n') : '-') + '\\n';",
  "tg += '<b>Rekomendasi</b>\\n' + (recs.length ? recs.map(function(x){ return '- ' + esc(x); }).join('\\n') : '-') + '\\n';",
  "tg += '\\nSemua perintah: /help';",
  "let chatId = ''; try { chatId = $('Read Config').all().filter(function(i){ return i.json.key === 'telegram_chat_id'; })[0].json.value || ''; } catch (err) {}",
  "return [{ json: { insight: insight, guidelines: guidelineRows, chatId: chatId, text: String(tg) } }];",
].join('\n');

const cleanInsight = [
  "const it = $input.first().json;",
  "return [{ json: it.insight }];",
].join('\n');

const cleanGuidelines = [
  "const it = $input.first().json;",
  "return (it.guidelines || []).map(function(g){ return { json: g }; });",
].join('\n');

const buildTg = [
  "const it = $input.first().json;",
  "return [{ json: { chatId: it.chatId || '', text: it.text || '' } }];",
].join('\n');

const nodes = [
  { id: 'n_sched', name: 'Schedule Weekly Eval', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [-40, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 8 * * 1' }] } } },
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Content', 'Guidelines', 'Insights']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_content', 'Read Content', [620, 0], 'Content'),
  L.codeExtract('n_guide', 'Read Guidelines', [840, 0], 'Guidelines'),
  L.codeExtract('n_ins', 'Read Insights', [1060, 0], 'Insights'),
  L.codeNode('n_pick', 'Select Posts', [1280, 0], selectPosts),
  L.codeNode('n_init', 'Init Stats', [1500, 0], initStats),
  { id: 'n_loop', name: 'Post Loop', type: 'n8n-nodes-base.splitInBatches', typeVersion: 3, position: [1720, 0], parameters: { batchSize: 1, options: {} } },
  { id: 'n_wait', name: 'Wait 3s', type: 'n8n-nodes-base.wait', typeVersion: 1.1, position: [1940, 0], parameters: { resume: 'timeInterval', amount: 3, unit: 'seconds' } },
  L.httpJson('n_http', 'Post Analytics', [2160, 0], 'GET', '={{ $json.cfg.postiz_base_url + \'/analytics/post/\' + $json.post_id + \'?date=7\' }}', { headerAuth: true }),
  L.codeNode('n_collect', 'Collect Stats', [2380, 0], collectStats),
  L.httpJson('n_ig', 'IG Analytics', [2160, 220], 'GET', '={{ $(\'Select Posts\').first().json.cfg.postiz_base_url + \'/analytics/\' + $(\'Select Posts\').first().json.cfg.instagram_integration_id + \'?date=7\' }}', { headerAuth: true }),
  L.httpJson('n_th', 'Threads Analytics', [2380, 220], 'GET', '={{ $(\'Select Posts\').first().json.cfg.postiz_base_url + \'/analytics/\' + $(\'Select Posts\').first().json.cfg.threads_integration_id + \'?date=7\' }}', { headerAuth: true }),
  L.codeNode('n_rows', 'Build Analytics', [2600, 120], buildAnalytics),
  L.gsWrite('n_savea', 'Save Analytics', [2820, 0], 'Analytics', 'append', null),
  L.codeNode('n_prompt', 'Build Eval Prompt', [2820, 240], buildEvalPrompt),
  L.chain('n_llm', 'Eval LLM', [3040, 240], '={{ $json.prompt }}'),
  L.model('n_model', 'Eval Model', [3040, 460]),
  L.codeNode('n_eval', 'Parse Eval', [3260, 240], parseEval),
  L.codeNode('n_ci', 'Clean Insight', [3480, 120], cleanInsight),
  L.gsWrite('n_savei', 'Save Insights', [3700, 120], 'Insights', 'append', null),
  L.codeNode('n_cg', 'Clean Guidelines', [3480, 240], cleanGuidelines),
  L.gsWrite('n_saveg', 'Save Guidelines', [3700, 240], 'Guidelines', 'appendOrUpdate', 'guideline_id'),
  L.codeNode('n_tg', 'Build Telegram', [3480, 380], buildTg),
  L.telegram('n_send', 'Send Telegram', [3700, 380]),
];

const chainNames = ['Settings', 'Read Sheets', 'Read Config', 'Read Content', 'Read Guidelines', 'Read Insights', 'Select Posts', 'Init Stats', 'Post Loop'];
const connections = L.connect(chainNames);
connections['Schedule Weekly Eval'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Post Loop'] = { main: [[{ node: 'IG Analytics', type: 'main', index: 0 }], [{ node: 'Wait 3s', type: 'main', index: 0 }]] };
connections['Wait 3s'] = { main: [[{ node: 'Post Analytics', type: 'main', index: 0 }]] };
connections['Post Analytics'] = { main: [[{ node: 'Collect Stats', type: 'main', index: 0 }]] };
connections['Collect Stats'] = { main: [[{ node: 'Post Loop', type: 'main', index: 0 }]] };
connections['IG Analytics'] = { main: [[{ node: 'Threads Analytics', type: 'main', index: 0 }]] };
connections['Threads Analytics'] = { main: [[{ node: 'Build Analytics', type: 'main', index: 0 }]] };
connections['Build Analytics'] = { main: [[{ node: 'Save Analytics', type: 'main', index: 0 }, { node: 'Build Eval Prompt', type: 'main', index: 0 }]] };
connections['Build Eval Prompt'] = { main: [[{ node: 'Eval LLM', type: 'main', index: 0 }]] };
connections['Eval Model'] = { ai_languageModel: [[{ node: 'Eval LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Eval LLM'] = { main: [[{ node: 'Parse Eval', type: 'main', index: 0 }]] };
connections['Parse Eval'] = { main: [[{ node: 'Clean Insight', type: 'main', index: 0 }, { node: 'Clean Guidelines', type: 'main', index: 0 }, { node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Clean Insight'] = { main: [[{ node: 'Save Insights', type: 'main', index: 0 }]] };
connections['Clean Guidelines'] = { main: [[{ node: 'Save Guidelines', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('07-analytics-evaluation.json', {
  name: '07 - Analytics Evaluation',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});
