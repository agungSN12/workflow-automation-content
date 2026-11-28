const L = require('./lib');

const pickTargets = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const schedules = $('Read Schedule').all().map(function(i){ return i.json; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-5);",
  "const latest = {};",
  "guides.forEach(function(g){ var p = g.platform; var v = Number(g.version) || 1; if (!latest[p] || v > latest[p].version) latest[p] = { platform: p, version: v, max_chars: g.max_chars, hook_rules: g.hook_rules, structure: g.structure, caption_style: g.caption_style, hashtag_rules: g.hashtag_rules, cta_rules: g.cta_rules, visual_rules: g.visual_rules }; });",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function ymd(d) { return d.toISOString().slice(0, 10); }",
  "const today = ymd(wib());",
  "let force = null;",
  "try { const e = $('Execute Workflow Trigger').first().json; if (e && e.content_id) force = e; } catch (err) {}",
  "let targets = [];",
  "if (force) {",
  "  const c = contents.find(function(x){ return String(x.content_id) === String(force.content_id); });",
  "  const s = schedules.find(function(x){ return String(x.content_id) === String(force.content_id); }) || (c ? schedules.find(function(x){ return x.date === c.date; }) : null);",
  "  if (c) targets.push({ content_id: c.content_id, date: c.date, idea_id: c.idea_id, topic: s ? s.topic : '', angle: s ? s.angle : '', format_plan: c.format || (s ? s.format_plan : 'single'), platforms: c.platforms || (s ? s.platforms : 'instagram,threads'), existing: c, platformFilter: force.platform || 'all' });",
  "} else {",
  "  schedules.filter(function(s){ return s.date === today && (s.status === 'scheduled' || s.status === 'content_ready'); }).forEach(function(s){",
  "    const c = contents.find(function(x){ return String(x.content_id) === String(s.content_id) || (x.date === s.date && x.status !== 'rejected'); });",
  "    targets.push({ content_id: s.content_id || ('CNT-' + today), date: s.date, idea_id: s.idea_id, topic: s.topic, angle: s.angle, format_plan: s.format_plan || 'single', platforms: s.platforms || 'instagram,threads', existing: c || null, platformFilter: 'all' });",
  "  });",
  "}",
  "if (!targets.length) { return []; }",
  "return targets.map(function(t) {",
  "  const prompt = [",
  "    'Kamu adalah content strategist senior untuk brand berikut.',",
  "    'BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, offer: cfg.offer, cta_link: cfg.cta_link }),",
  "    'TOPIK HARI INI: ' + t.topic,",
  "    'ANGLE AWAL: ' + t.angle,",
  "    'FORMAT SARAN: ' + t.format_plan,",
  "    'PLATFORM: ' + t.platforms,",
  "    'GUIDELINE INSTAGRAM: ' + JSON.stringify(latest.instagram || {}),",
  "    'GUIDELINE THREADS: ' + JSON.stringify(latest.threads || {}),",
  "    'INSIGHTS PERFORMA TERAKHIR: ' + JSON.stringify(insights),",
  "    '',",
  "    'Buat content brief. Balas HANYA JSON valid tanpa markdown, format:',",
  "    '{\"format\":\"single|carousel|thread\",\"objective\":\"...\",\"audience_pain\":\"...\",\"angle\":\"...\",\"hook\":\"...\",\"key_points\":[\"...\"],\"cta\":\"...\",\"visual_direction\":\"...\",\"slide_count\":5,\"thread_count\":4,\"do\":[\"...\"],\"dont\":[\"...\"]}'",
  "  ].join('\\n');",
  "  return { json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format_plan: t.format_plan, platforms: t.platforms, existing: t.existing, cfg: cfg, igGuide: latest.instagram || {}, thGuide: latest.threads || {}, insights: insights, prompt: prompt } };",
  "});",
].join('\n');

const parseBrief = [
  "function extract(text, open, close) { const m = String(text || '').match(new RegExp(open + '[\\\\s\\\\S]*' + close)); if (!m) return null; try { return JSON.parse(m[0]); } catch (e) { return null; } }",
  "let brief = extract($json.text, '\\\\{', '\\\\}');",
  "if (!brief || typeof brief !== 'object') brief = { format: $json.format_plan || 'single', hook: '', key_points: [], cta: '', visual_direction: '', slide_count: 5, thread_count: 4 };",
  "const cfg = $json.cfg || {};",
  "const igGuide = $json.igGuide || {};",
  "const thGuide = $json.thGuide || {};",
  "const igPrompt = ['Kamu copywriter Instagram berbahasa Indonesia.','BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, cta_link: cfg.cta_link }),'GUIDELINE INSTAGRAM: ' + JSON.stringify(igGuide),'BRIEF: ' + JSON.stringify(brief),'TOPIK: ' + $json.topic,'Balas HANYA JSON valid: {\"caption\":\"...\",\"slides\":[{\"slide\":1,\"text\":\"...\",\"visual\":\"...\"}]} . Jumlah slide sesuai slide_count.'].join('\\n');",
  "const threadsPrompt = ['Kamu penulis Threads berbahasa Indonesia.','BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone }),'GUIDELINE THREADS: ' + JSON.stringify(thGuide),'BRIEF: ' + JSON.stringify(brief),'TOPIK: ' + $json.topic,'Balas HANYA JSON array string, 3-6 post thread, tiap string maksimal 500 karakter. Contoh: [\"1/ ...\",\"2/ ...\"]'].join('\\n');",
  "return [{ json: Object.assign({}, $json, { brief: brief, igPrompt: igPrompt, threadsPrompt: threadsPrompt }) }];",
].join('\n');

const combine = [
  "function parseJson(text, fallback) { const s = String(text || ''); const a = s.match(/\\[[\\s\\S]*\\]/); if (a) { try { return JSON.parse(a[0]); } catch (e) {} } const o = s.match(/\\{[\\s\\S]*\\}/); if (o) { try { return JSON.parse(o[0]); } catch (e) {} } return fallback; }",
  "const t = $('Pick Targets').first().json;",
  "const p = $('Parse Brief').first().json;",
  "const brief = p.brief || {};",
  "const ig = parseJson($('IG Content').first().json.text, {});",
  "const th = parseJson($('Threads Content').first().json.text, []);",
  "const slides = Array.isArray(ig.slides) && ig.slides.length ? ig.slides : [{ slide: 1, text: brief.hook || t.topic || '', visual: brief.visual_direction || '' }];",
  "const thread = Array.isArray(th) && th.length ? th.map(function(x){ return typeof x === 'string' ? x : (x.text || ''); }) : [brief.hook || t.topic || ''];",
  "const caption = ig.caption || brief.hook || slides[0].text || '';",
  "const existing = t.existing || {};",
  "const ts = new Date().toISOString();",
  "const cfg = t.cfg || {};",
  "const canvaReady = String(cfg.canva_mode || '') === 'A' && cfg.canva_brand_template_id && String(cfg.canva_brand_template_id).indexOf('GANTI') !== 0;",
  "return [{ json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, format: brief.format || t.format_plan, platforms: t.platforms, brief_json: JSON.stringify(brief), ig_caption: caption, ig_slides_json: JSON.stringify(slides), threads_json: JSON.stringify(thread), canva_design_ids: existing.canva_design_ids || '', canva_edit_urls: existing.canva_edit_urls || '', media_json: existing.media_json || '', status: 'pending_approval', prev_status: existing.status || '', approved_at: '', postiz_post_ids: '', postiz_group_id: '', posted_at: '', error: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: existing.created_at || ts, updated_at: ts, canva_requested: canvaReady, canva_brand_template_id: cfg.canva_brand_template_id || '', canva_api_base: cfg.canva_api_base || 'https://api.canva.com/rest/v1', canvaTitle: 'IG ' + t.date + ' - ' + (t.topic || 'content').slice(0, 60) } }];",
].join('\n');

const cleanContent = [
  "const allowed = ['content_id','date','idea_id','format','platforms','brief_json','ig_caption','ig_slides_json','threads_json','canva_design_ids','canva_edit_urls','media_json','status','prev_status','approved_at','postiz_post_ids','postiz_group_id','posted_at','error','deleted_at','delete_reason','restored_at','created_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const parseCanva = [
  "const base = $('Combine Content').first().json;",
  "const d = ($json && $json.design) ? $json.design : {};",
  "const edit = d.urls && d.urls.edit_url ? d.urls.edit_url : '';",
  "const id = d.id || '';",
  "const err = $json && $json.message ? String($json.message) : '';",
  "return [{ json: Object.assign({}, base, { canva_design_ids: id, canva_edit_urls: edit, error: err }) }];",
].join('\n');

const noCanva = [
  "const base = $('Combine Content').first().json;",
  "return [{ json: Object.assign({}, base, { canva_design_ids: '', canva_edit_urls: '' }) }];",
].join('\n');

const buildTg = [
  "const c = $('Clean Content').first().json;",
  "const t = $('Pick Targets').first().json;",
  "const cfg = t.cfg || {};",
  "const sheetUrl = 'https://docs.google.com/spreadsheets/d/' + $('Settings').first().json.spreadsheetId + '/edit';",
  "const brief = (function(){ try { return JSON.parse(c.brief_json); } catch (e) { return {}; } })();",
  "const slides = (function(){ try { return JSON.parse(c.ig_slides_json); } catch (e) { return []; } })();",
  "const thread = (function(){ try { return JSON.parse(c.threads_json); } catch (e) { return []; } })();",
  "let msg = '*KONTEN SIAP REVIEW*\\n';",
  "msg += 'ID: ' + c.content_id + '\\nTanggal: ' + c.date + '\\nFormat: ' + c.format + '\\n\\n';",
  "msg += '*Hook:* ' + (brief.hook || '') + '\\n\\n*Caption IG:*\\n' + String(c.ig_caption || '').slice(0, 500) + '\\n\\n*Slide:* ' + slides.length + ' | *Thread:* ' + thread.length + ' post\\n';",
  "if (c.canva_edit_urls) { msg += '\\n*Canva (edit dulu):*\\n' + String(c.canva_edit_urls).split(',').join('\\n') + '\\n'; }",
  "msg += '\\nSheet: ' + sheetUrl;",
  "msg += '\\n\\nACC: /content_acc ' + c.content_id + '\\nRegen: /content_regen ' + c.content_id + '\\nTolak: /content_reject ' + c.content_id + ' alasan';",
  "return [{ json: { chatId: cfg.telegram_chat_id || '', text: msg } }];",
].join('\n');

const nodes = [
  { id: 'n_sched', name: 'Schedule Daily', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: [-40, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 7 * * *' }] } } },
  { id: 'n_ewt', name: 'Execute Workflow Trigger', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [-40, 220], parameters: { inputSource: 'passthrough' } },
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Schedule', 'Guidelines', 'Insights', 'Content']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_schedr', 'Read Schedule', [620, 0], 'Schedule'),
  L.codeExtract('n_guide', 'Read Guidelines', [840, 0], 'Guidelines'),
  L.codeExtract('n_ins', 'Read Insights', [1060, 0], 'Insights'),
  L.codeExtract('n_content', 'Read Content', [1280, 0], 'Content'),
  L.codeNode('n_pick', 'Pick Targets', [1500, 0], pickTargets),
  L.chain('n_brief', 'Brief LLM', [1720, 0], '={{ $json.prompt }}'),
  L.model('n_m1', 'Brief Model', [1720, 220]),
  L.codeNode('n_pb', 'Parse Brief', [1940, 0], parseBrief),
  L.chain('n_ig', 'IG Content', [2160, -100], '={{ $json.igPrompt }}'),
  L.model('n_m2', 'IG Model', [2160, 120]),
  L.chain('n_th', 'Threads Content', [2160, -320], '={{ $json.threadsPrompt }}'),
  L.model('n_m3', 'Threads Model', [2160, -100]),
  { id: 'n_merge', name: 'Merge Content', type: 'n8n-nodes-base.merge', typeVersion: 3, position: [2380, -100], parameters: { mode: 'combine', combineBy: 'combineAll', options: {} } },
  L.codeNode('n_comb', 'Combine Content', [2600, 0], combine),
  { id: 'n_if', name: 'Canva Mode A', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [2600, 0], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'c1', leftValue: '={{ String($json.canva_requested) }}', rightValue: 'true', operator: { type: 'string', operation: 'equals' } }], combinator: 'and' }, options: {} } },
  L.httpJson('n_canva', 'Canva Create Design', [2820, -120], 'POST', '={{ $json.canva_api_base + \'/designs\' }}', {
    headerAuth: true,
    body: "={{ JSON.stringify({ type: 'brand_template', brand_template_id: $json.canva_brand_template_id, title: $json.canvaTitle }) }}",
  }),
  L.codeNode('n_pcanva', 'Parse Canva', [3040, -120], parseCanva),
  L.codeNode('n_nocanva', 'No Canva', [2820, 120], noCanva),
  L.codeNode('n_clean', 'Clean Content', [3260, 0], cleanContent),
  L.gsWrite('n_save', 'Upsert Content', [3480, 0], 'Content', 'appendOrUpdate', 'content_id'),
  L.codeNode('n_tg', 'Build Telegram', [3700, 0], buildTg),
  L.telegram('n_send', 'Send Telegram', [3920, 0]),
];

const connections = {};
connections['Schedule Daily'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Execute Workflow Trigger'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Schedule', type: 'main', index: 0 }]] };
connections['Read Schedule'] = { main: [[{ node: 'Read Guidelines', type: 'main', index: 0 }]] };
connections['Read Guidelines'] = { main: [[{ node: 'Read Insights', type: 'main', index: 0 }]] };
connections['Read Insights'] = { main: [[{ node: 'Read Content', type: 'main', index: 0 }]] };
connections['Read Content'] = { main: [[{ node: 'Pick Targets', type: 'main', index: 0 }]] };
connections['Pick Targets'] = { main: [[{ node: 'Brief LLM', type: 'main', index: 0 }]] };
connections['Brief LLM'] = { main: [[{ node: 'Parse Brief', type: 'main', index: 0 }]] };
connections['Brief Model'] = { ai_languageModel: [[{ node: 'Brief LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Parse Brief'] = { main: [[{ node: 'IG Content', type: 'main', index: 0 }, { node: 'Threads Content', type: 'main', index: 0 }]] };
connections['IG Model'] = { ai_languageModel: [[{ node: 'IG Content', type: 'ai_languageModel', index: 0 }]] };
connections['Threads Model'] = { ai_languageModel: [[{ node: 'Threads Content', type: 'ai_languageModel', index: 0 }]] };
connections['IG Content'] = { main: [[{ node: 'Merge Content', type: 'main', index: 0 }]] };
connections['Threads Content'] = { main: [[{ node: 'Merge Content', type: 'main', index: 1 }]] };
connections['Merge Content'] = { main: [[{ node: 'Combine Content', type: 'main', index: 0 }]] };
connections['Combine Content'] = { main: [[{ node: 'Canva Mode A', type: 'main', index: 0 }]] };
connections['Canva Mode A'] = { main: [[{ node: 'Canva Create Design', type: 'main', index: 0 }], [{ node: 'No Canva', type: 'main', index: 0 }]] };
connections['Canva Create Design'] = { main: [[{ node: 'Parse Canva', type: 'main', index: 0 }]] };
connections['Parse Canva'] = { main: [[{ node: 'Clean Content', type: 'main', index: 0 }]] };
connections['No Canva'] = { main: [[{ node: 'Clean Content', type: 'main', index: 0 }]] };
connections['Clean Content'] = { main: [[{ node: 'Upsert Content', type: 'main', index: 0 }]] };
connections['Upsert Content'] = { main: [[{ node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('03-daily-content-generator.json', {
  name: '03 - Daily Content Generator',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});
