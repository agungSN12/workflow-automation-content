const L = require('./lib');
const PK = require('./product-knowledge');

const WF_CONTENT_ID = process.env.WF_CONTENT_ID || 'NRfIUJBFVcXy5a98';

const pickTargets = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const ideas = $('Read Ideas').all().map(function(i){ return i.json; });",
  "const briefs = $('Read Briefs').all().map(function(i){ return i.json; });",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-5);",
  "const latest = {};",
  "guides.forEach(function(g){ var p = g.platform; var v = Number(g.version) || 1; if (!latest[p] || v > latest[p].version) latest[p] = { platform: p, version: v, max_chars: g.max_chars, hook_rules: g.hook_rules, structure: g.structure, caption_style: g.caption_style, hashtag_rules: g.hashtag_rules, cta_rules: g.cta_rules, visual_rules: g.visual_rules }; });",
  "let trig = {};",
  "try { trig = $('Execute Workflow Trigger').first().json || {}; } catch (e) { trig = {}; }",
  "function parseJson(v){ try { return JSON.parse(v || '{}') || {}; } catch (e) { return {}; } }",
  "function wib() { return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function ymd(d) { return d.toISOString().slice(0, 10); }",
  "function briefForIdea(id) { return briefs.find(function(b){ return String(b.idea_id) === String(id) && String(b.brief_id || '').indexOf('BRF-') === 0; }) || null; }",
  "const isRegen = !!trig.brief_id;",
  "let targets = [];",
  "if (isRegen) {",
  "  const b = briefs.find(function(x){ return String(x.brief_id) === String(trig.brief_id); });",
  "  if (b) targets.push({ brief: b, idea: ideas.find(function(i){ return String(i.idea_id) === String(b.idea_id); }) || {}, isRegen: true });",
  "} else if (Array.isArray(trig.idea_ids) && trig.idea_ids.length) {",
  "  trig.idea_ids.forEach(function(id){ const idea = ideas.find(function(x){ return String(x.idea_id) === String(id); }); if (idea) targets.push({ idea: idea, brief: briefForIdea(idea.idea_id), isRegen: false }); });",
  "} else if (trig.idea_id) {",
  "  const idea = ideas.find(function(x){ return String(x.idea_id) === String(trig.idea_id); });",
  "  if (idea) targets.push({ idea: idea, brief: briefForIdea(idea.idea_id), isRegen: false });",
  "} else {",
  "  const activeWeeks = Array.from(new Set(ideas.filter(function(i){ return i.status === 'approved'; }).map(function(i){ return i.week; }).filter(Boolean))).sort();",
  "  const activeWeek = activeWeeks[activeWeeks.length - 1] || '';",
  "  ideas.filter(function(i){ return i.status === 'approved' && i.week === activeWeek; }).forEach(function(idea){",
  "    const ex = briefForIdea(idea.idea_id);",
  "    if (!ex || ex.status !== 'approved') targets.push({ idea: idea, brief: ex, isRegen: false });",
  "  });",
  "}",
  "if (!targets.length) { return []; }",
  "const chatId = String(trig.chatId || cfg.telegram_chat_id || '');",
  "const instruction = String(trig.instruction || '');",
  "return targets.map(function(t){",
  "  const idea = t.idea || {};",
  "  const b = t.brief || null;",
  "  const date = (b && b.date) || '';",
  "  const briefId = (b && b.brief_id) || ('BRF-' + (idea.idea_id || ('T' + Date.now())));",
  "  const existingBrief = parseJson(b && b.brief_json);",
  "  const topic = (b && b.topic) || idea.topic || '';",
  "  const angle = (b && b.angle) || idea.angle || '';",
  "  const fmt = String((b && b.format) || idea.format_hint || 'single').toLowerCase();",
  "  const platforms = fmt === 'thread' ? 'threads' : 'instagram';",
  "  const productKnowledge = String(cfg.product_knowledge || '').trim() || " + JSON.stringify(PK.PRODUCT_KNOWLEDGE) + ";",
  "  const fieldProblemMap = String(cfg.field_problem_map || '').trim() || " + JSON.stringify(PK.FIELD_PROBLEM_MAP) + ";",
  "  const groundingRules = String(cfg.grounding_rules || '').trim() || " + JSON.stringify(PK.GROUNDING_RULES) + ";",
  "  const basePrompt = [",
  "    'Kamu content strategist senior untuk brand berikut.',",
  "    'BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, offer: cfg.offer, cta_link: cfg.cta_link, brand_colors: cfg.brand_colors, brand_fonts: cfg.brand_fonts, layout_style: cfg.layout_style || cfg.image_style }),",
  "    'TOPIK: ' + topic,",
  "    'ANGLE AWAL: ' + angle,",
  "    'FORMAT SARAN: ' + fmt,",
  "    'PLATFORM: ' + platforms,",
  "    'ATURAN PLATFORM: format thread hanya untuk Threads; single/carousel hanya untuk Instagram. Jangan digabung.',",
  "    'HOOK AWAL: ' + (idea.hook || ''),",
  "    'PRODUCT KNOWLEDGE (SUMBER KEBENARAN, jangan mengarang di luar ini):',",
  "    productKnowledge,",
  "    'FIELD PROBLEM MAP (brief wajib terikat pada SATU baris):',",
  "    fieldProblemMap,",
  "    'ATURAN GROUNDING:',",
  "    groundingRules,",
  "    'GUIDELINE INSTAGRAM: ' + JSON.stringify(latest.instagram || {}),",
  "    'GUIDELINE THREADS: ' + JSON.stringify(latest.threads || {}),",
  "    'INSIGHTS TERAKHIR: ' + JSON.stringify(insights),",
  "    '',",
  "    'Buat content brief. Balas HANYA JSON valid tanpa markdown, format:',",
  "    'Tulis teks polos, bahasa natural, tanpa emoji, tanpa *, _, backtick, ~, atau heading #. Boleh hashtag. Hindari tanda seru berlebihan.',",
  "    '{\"format\":\"single|carousel|thread\",\"pillar\":1,\"source_flow\":\"bagian 2.5 Deal won to project\",\"objective\":\"...\",\"audience_pain\":\"...\",\"angle\":\"...\",\"hook\":\"...\",\"key_points\":[\"...\"],\"product_proof\":[\"...\"],\"cta\":\"...\",\"visual_direction\":\"...\",\"visual_mode\":\"problem_product|flow_diagram|other\",\"slide_count\":5,\"thread_count\":4,\"do\":[\"...\"],\"dont\":[\"...\"]}',",
  "    'ATURAN BRIEF:',",
  "    '- source_flow WAJIB merujuk satu baris FIELD PROBLEM MAP, tulis bagian dan nama alurnya.',",
  "    '- pillar WAJIB angka 1-7 sesuai 7 PILLAR PESAN.',",
  "    '- audience_pain WAJIB momen operasional spesifik, bukan keluhan umum.',",
  "    '- product_proof WAJIB daftar fitur terdokumentasi yang mendukung. Dilarang mengarang.',",
  "    '- visual_mode: problem_product untuk brief masalah, flow_diagram untuk brief alur, other bila tidak cocok.',",
  "    '- slide_count default 5. thread_count 3-6.'",
  "  ].join('\\n');",
  "  const patchPrompt = [",
  "    'Kamu editor data content brief JSON. JANGAN menulis ulang seluruh data.',",
  "    'DATA SAAT INI:',",
  "    JSON.stringify(existingBrief),",
  "    '',",
  "    'INSTRUKSI ADMIN:',",
  "    (instruction || '(tidak ada)'),",
  "    '',",
  "    'Aturan:',",
  "    '- Ubah HANYA bagian yang diminta instruksi. Field lain WAJIB tetap sama.',",
  "    '- Balas HANYA JSON object patch berisi field yang berubah. Key harus sama dengan DATA.',",
  "    '- Field yang boleh: format, pillar, source_flow, objective, audience_pain, angle, hook, key_points, product_proof, cta, visual_direction, visual_mode, slide_count, thread_count, do, dont.',",
  "    '- Jika instruksi menyebut HOOK, ubah field \"hook\".',",
  "    '- Tanpa penjelasan, tanpa markdown. Jika tidak ada perubahan, balas {}.'",
  "  ].join('\\n');",
  "  return { json: { brief_id: briefId, week: (b && b.week) || idea.week || '', day: '', date: date, idea_id: (b && b.idea_id) || idea.idea_id || '', topic: topic, angle: angle, format: fmt, platforms: platforms, existing: b || null, existingBrief: existingBrief, basePrompt: basePrompt, patchPrompt: patchPrompt, isRegen: t.isRegen, instruction: instruction, cfg: cfg, chatId: chatId } };",
  "});",
].join('\n');

const parseBrief = [
  "function extract(text) { let s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(); try { return JSON.parse(s); } catch (e) {} const m = s.match(/\\{[\\s\\S]*\\}/); if (m) { try { return JSON.parse(m[0]); } catch (e) {} } return null; }",
  "const targets = $('Pick Targets').all().map(function(i){ return i.json; });",
  "const outs = $input.all();",
  L.CLEAN,
  "const ts = new Date().toISOString();",
  "return outs.map(function(o, i){",
  "  const t = targets[i] || targets[0] || {};",
  "  const ex = t.existing || {};",
  "  const brief = extract(o.json.text);",
  "  if (!brief || typeof brief !== 'object' || Array.isArray(brief)) { throw new Error('Brief LLM tidak mengembalikan JSON valid. Output: ' + String(o.json.text || '').slice(0, 300)); }",
  "  ['objective','audience_pain','angle','hook','cta','visual_direction','source_flow','visual_mode'].forEach(function(k){ if (brief[k] !== undefined) brief[k] = clean(brief[k]); });",
  "  if (Array.isArray(brief.key_points)) brief.key_points = brief.key_points.map(clean);",
  "  if (Array.isArray(brief.product_proof)) brief.product_proof = brief.product_proof.map(clean);",
  "  if (Array.isArray(brief.do)) brief.do = brief.do.map(clean);",
  "  if (Array.isArray(brief.dont)) brief.dont = brief.dont.map(clean);",
  "  if (brief.pillar !== undefined) { var pv = Number(brief.pillar); brief.pillar = (pv >= 1 && pv <= 7) ? pv : 1; }",
  "  if (brief.source_flow === undefined) brief.source_flow = '';",
  "  if (!Array.isArray(brief.product_proof)) brief.product_proof = [];",
  "  let fmt = String(brief.format || t.format || 'single').toLowerCase();",
  "  if (['single','carousel','thread'].indexOf(fmt) < 0) fmt = String(t.format || 'single').toLowerCase();",
  "  if (['single','carousel','thread'].indexOf(fmt) < 0) fmt = 'single';",
  "  brief.format = fmt;",
  "  const platforms = fmt === 'thread' ? 'threads' : 'instagram';",
  "  return { json: { brief_id: t.brief_id, week: t.week, day: t.day, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format: fmt, platforms: platforms, brief_json: JSON.stringify(brief), status: 'pending_approval', prev_status: ex.status || '', approved_at: '', created_at: ex.created_at || ts, updated_at: ts, _changed: [] } };",
  "});",
].join('\n');

const applyPatch = [
  "function parseJson(text){ let s = String(text||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim(); try { return JSON.parse(s); } catch(e) {} const m = s.match(/\\{[\\s\\S]*\\}/); if (m) { try { return JSON.parse(m[0]); } catch(e) {} } return null; }",
  "const targets = $('Pick Targets').all().map(function(i){ return i.json; });",
  "const outs = $input.all();",
  L.CLEAN,
  "const ts = new Date().toISOString();",
  "const ALLOWED = ['format','pillar','source_flow','objective','audience_pain','angle','hook','key_points','product_proof','cta','visual_direction','visual_mode','slide_count','thread_count','do','dont'];",
  "return outs.map(function(o, i){",
  "  const t = targets[i] || targets[0] || {};",
  "  const ex = t.existing || {};",
  "  const base = Object.assign({}, t.existingBrief || {});",
  "  const patch = parseJson(o.json.text) || {};",
  "  const changed = [];",
  "  ALLOWED.forEach(function(k){ if (patch[k] === undefined) return; const bv = base[k]; const pv = patch[k]; if (Array.isArray(bv) !== Array.isArray(pv)) return; if (typeof bv === 'string' && typeof pv !== 'string') return; if ((typeof bv === 'number') && typeof pv !== 'number') return; if (JSON.stringify(bv) !== JSON.stringify(pv)) { base[k] = pv; changed.push(k); } });",
  "  if (Array.isArray(base.key_points)) base.key_points = base.key_points.map(clean);",
  "  if (Array.isArray(base.product_proof)) base.product_proof = base.product_proof.map(clean);",
  "  if (Array.isArray(base.do)) base.do = base.do.map(clean);",
  "  if (Array.isArray(base.dont)) base.dont = base.dont.map(clean);",
  "  ['objective','audience_pain','angle','hook','cta','visual_direction','source_flow','visual_mode'].forEach(function(k){ if (base[k] !== undefined) base[k] = clean(base[k]); });",
  "  if (base.pillar !== undefined) { var bpv = Number(base.pillar); base.pillar = (bpv >= 1 && bpv <= 7) ? bpv : 1; }",
  "  const fmt0 = String(base.format || t.format || 'single').toLowerCase();",
  "  const fmt = ['single','carousel','thread'].indexOf(fmt0) >= 0 ? fmt0 : 'single';",
  "  base.format = fmt;",
  "  const platforms = fmt === 'thread' ? 'threads' : 'instagram';",
  "  return { json: { brief_id: t.brief_id, week: t.week, day: t.day, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format: fmt, platforms: platforms, brief_json: JSON.stringify(base), status: ex.status || 'pending_approval', prev_status: ex.prev_status || '', approved_at: ex.approved_at || '', created_at: ex.created_at || ts, updated_at: ts, _changed: changed } };",
  "});",
].join('\n');

const cleanBriefs = [
  "const allowed = ['brief_id','week','day','date','idea_id','topic','angle','format','platforms','brief_json','status','prev_status','approved_at','created_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const maybeExecContent = [
  "const t0 = $('Pick Targets').first().json || {};",
  "if (!t0.isRegen) { return []; }",
  "let rows = [];",
  "try { rows = $('Clean Briefs').all().map(function(i){ return i.json; }); } catch (e) { rows = []; }",
  "const ids = rows.map(function(r){ return r.brief_id; });",
  "if (!ids.length) { return []; }",
  "return [{ json: { brief_id: ids[0], chatId: t0.chatId || '' } }];",
].join('\n');

const buildTg = [
  "const targets = $('Pick Targets').all().map(function(i){ return i.json; });",
  "const t0 = targets[0] || {};",
  "const cfg = t0.cfg || {};",
  "const chatId = t0.chatId || cfg.telegram_chat_id || '';",
  L.CLEAN,
  "let rows = [];",
  "if (t0.isRegen) { try { rows = $('Apply Brief Patch').all().map(function(i){ return i.json; }); } catch (e) { rows = []; } }",
  "else { try { rows = $('Parse Brief').all().map(function(i){ return i.json; }); } catch (e) { rows = []; } }",
  "return rows.map(function(r){",
  "  let b = {}; try { b = JSON.parse(r.brief_json || '{}'); } catch (e) { b = {}; }",
  "  const kp = Array.isArray(b.key_points) ? b.key_points : [];",
  "  const dos = Array.isArray(b.do) ? b.do : [];",
  "  const donts = Array.isArray(b.dont) ? b.dont : [];",
  "  const changed = Array.isArray(r._changed) ? r._changed : [];",
  "  let t = t0.isRegen ? '<b>BRIEF DIEDIT</b>' : '<b>BRIEF SIAP REVIEW</b>';",
  "  t += '\\n';",
  "  t += '<b>ID</b> <code>' + esc(r.brief_id || '') + '</code>\\n';",
  "  t += '<b>Topik</b> ' + esc(clean(r.topic)) + '\\n';",
  "  t += '<b>Format</b> ' + esc(r.format || '') + ' | <b>Platform</b> ' + esc(r.platforms || '') + '\\n';",
  "  if (b.pillar) t += '<b>Pillar</b> ' + esc(b.pillar) + '\\n';",
  "  if (b.source_flow) t += '<b>Source</b> ' + esc(clean(b.source_flow)) + '\\n';",
  "  if (b.objective) t += '<b>Objective</b> ' + esc(clean(b.objective)) + '\\n';",
  "  if (b.audience_pain) t += '<b>Audience pain</b> ' + esc(clean(b.audience_pain)) + '\\n';",
  "  if (b.angle) t += '<b>Angle</b> ' + esc(clean(b.angle)) + '\\n';",
  "  if (b.hook) t += '<b>Hook</b> ' + esc(clean(b.hook)) + '\\n';",
  "  if (kp.length) t += '<b>Poin</b>\\n' + kp.map(function(x){ return '- ' + esc(clean(x)); }).join('\\n') + '\\n';",
  "  const pp = Array.isArray(b.product_proof) ? b.product_proof : [];",
  "  if (pp.length) t += '<b>Proof</b>\\n' + pp.map(function(x){ return '- ' + esc(clean(x)); }).join('\\n') + '\\n';",
  "  if (b.cta) t += '<b>CTA</b> ' + esc(clean(b.cta)) + '\\n';",
  "  if (b.visual_direction) t += '<b>Visual</b> ' + esc(clean(b.visual_direction)) + '\\n';",
  "  if (b.visual_mode) t += '<b>Visual mode</b> ' + esc(clean(b.visual_mode)) + '\\n';",
  "  const fmt = String(b.format || r.format || 'single').toLowerCase();",
  "  if (fmt === 'carousel') { t += '<b>Slide</b> ' + esc(Number(b.slide_count) || 5) + '\\n'; }",
  "  else if (fmt === 'thread') { t += '<b>Thread</b> ' + esc(Number(b.thread_count) || 4) + '\\n'; }",
  "  else if (fmt === 'single') { t += '<b>Slide</b> 1\\n'; }",
  "  else { t += '<b>Slide</b> ' + esc(b.slide_count || '-') + ' | <b>Thread</b> ' + esc(b.thread_count || '-') + '\\n'; }",
  "  if (dos.length) t += '<b>Do</b>\\n' + dos.map(function(x){ return '- ' + esc(clean(x)); }).join('\\n') + '\\n';",
  "  if (donts.length) t += '<b>Dont</b>\\n' + donts.map(function(x){ return '- ' + esc(clean(x)); }).join('\\n') + '\\n';",
  "  if (t0.isRegen) t += '<b>Diubah</b> ' + esc(changed.length ? changed.join(', ') : 'tidak ada') + '\\n';",
  "  t += '\\n<b>Aksi</b>\\n';",
  "  t += '<code>/acc ' + esc(r.brief_id || '') + '</code>\\n';",
  "  t += '<code>/acc brief all</code>\\n';",
  "  t += '<code>/regen ' + esc(r.brief_id || '') + ' &lt;instruksi&gt;</code>\\n';",
  "  t += 'Semua perintah: /help';",
  "  return { json: { chatId: chatId, text: t } };",
  "});",
].join('\n');

function ifNode(id, name, pos, left) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: pos,
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
        conditions: [{ id: 'c' + id, leftValue: left, rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
      },
      options: {},
    },
  };
}

const nodes = [
  { id: 'n_ewt', name: 'Execute Workflow Trigger', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [-40, 0], parameters: { inputSource: 'passthrough' } },
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Ideas', 'Briefs', 'Guidelines', 'Insights']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_ideas', 'Read Ideas', [620, 0], 'Ideas'),
  L.codeExtract('n_briefs', 'Read Briefs', [840, 0], 'Briefs'),
  L.codeExtract('n_guide', 'Read Guidelines', [1060, 0], 'Guidelines'),
  L.codeExtract('n_ins', 'Read Insights', [1280, 0], 'Insights'),
  L.codeNode('n_pick', 'Pick Targets', [1500, 0], pickTargets),
  ifNode('n_ifregen', 'Is Regen', [1720, 0], '={{ $json.isRegen }}'),
  L.chain('n_patch', 'Patch Editor', [1940, -180], '={{ $json.patchPrompt }}'),
  L.model('n_mp', 'Patch Model', [1940, 40]),
  L.codeNode('n_apply', 'Apply Brief Patch', [2160, -180], applyPatch),
  L.chain('n_brief', 'Brief LLM', [1940, 200], '={{ $json.basePrompt }}'),
  L.model('n_m2', 'Brief Model', [1940, 420]),
  L.codeNode('n_parse', 'Parse Brief', [2160, 200], parseBrief),
  L.codeNode('n_clean', 'Clean Briefs', [2380, 0], cleanBriefs),
  L.gsWrite('n_save', 'Upsert Briefs', [2600, 0], 'Briefs', 'appendOrUpdate', 'brief_id'),
  L.codeNode('n_tg', 'Build Telegram', [2820, 0], buildTg),
  L.telegram('n_send', 'Send Telegram', [3040, 0]),
  L.codeNode('n_execcontent', 'Maybe Exec Content', [2820, 200], maybeExecContent),
  L.executeWorkflowNode('n_exec', 'Exec Content', [3040, 200], WF_CONTENT_ID, '04 - Content Generator', { waitForSubWorkflow: false }),
];

const connections = {};
connections['Execute Workflow Trigger'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Ideas', type: 'main', index: 0 }]] };
connections['Read Ideas'] = { main: [[{ node: 'Read Briefs', type: 'main', index: 0 }]] };
connections['Read Briefs'] = { main: [[{ node: 'Read Guidelines', type: 'main', index: 0 }]] };
connections['Read Guidelines'] = { main: [[{ node: 'Read Insights', type: 'main', index: 0 }]] };
connections['Read Insights'] = { main: [[{ node: 'Pick Targets', type: 'main', index: 0 }]] };
connections['Pick Targets'] = { main: [[{ node: 'Is Regen', type: 'main', index: 0 }]] };
connections['Is Regen'] = { main: [[{ node: 'Patch Editor', type: 'main', index: 0 }], [{ node: 'Brief LLM', type: 'main', index: 0 }]] };
connections['Patch Model'] = { ai_languageModel: [[{ node: 'Patch Editor', type: 'ai_languageModel', index: 0 }]] };
connections['Patch Editor'] = { main: [[{ node: 'Apply Brief Patch', type: 'main', index: 0 }]] };
connections['Brief Model'] = { ai_languageModel: [[{ node: 'Brief LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Brief LLM'] = { main: [[{ node: 'Parse Brief', type: 'main', index: 0 }]] };
connections['Apply Brief Patch'] = { main: [[{ node: 'Clean Briefs', type: 'main', index: 0 }]] };
connections['Parse Brief'] = { main: [[{ node: 'Clean Briefs', type: 'main', index: 0 }]] };
connections['Clean Briefs'] = { main: [[{ node: 'Upsert Briefs', type: 'main', index: 0 }]] };
connections['Upsert Briefs'] = { main: [[{ node: 'Build Telegram', type: 'main', index: 0 }, { node: 'Maybe Exec Content', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };
connections['Maybe Exec Content'] = { main: [[{ node: 'Exec Content', type: 'main', index: 0 }]] };

L.save('03-brief-generator.json', {
  name: '03 - Brief Generator',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 03-brief-generator');
