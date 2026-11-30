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
  "function dateFromContentId(cid) { const m = String(cid || '').match(/(\\d{4}-\\d{2}-\\d{2})/); return m ? m[1] : ''; }",
  "function dateFromPublishAt(pa) { const m = String(pa || '').match(/(\\d{4}-\\d{2}-\\d{2})/); return m ? m[1] : ''; }",
  "function schedDate(s) { return dateFromPublishAt(s && s.publish_at) || dateFromContentId(s && s.content_id) || (s ? s.date : '') || ''; }",
  "const today = ymd(wib());",
  "let force = null;",
  "try { const e = $('Execute Workflow Trigger').first().json; if (e && e.content_id) force = e; } catch (err) {}",
  "let targets = [];",
  "if (force) {",
  "  const c = contents.find(function(x){ return String(x.content_id) === String(force.content_id); });",
  "  const s = schedules.find(function(x){ return String(x.content_id) === String(force.content_id); }) || (c ? schedules.find(function(x){ return x.date === c.date; }) : null);",
  "  if (c) targets.push({ content_id: c.content_id, date: (s ? schedDate(s) : '') || dateFromContentId(c.content_id) || c.date, idea_id: c.idea_id, topic: s ? s.topic : '', angle: s ? s.angle : '', format_plan: (s && s.format_plan) || c.format || 'single', platforms: c.platforms || (s ? s.platforms : 'instagram,threads'), existing: c, platformFilter: force.platform || 'all' });",
  "} else {",
  "  schedules.filter(function(s){ return schedDate(s) === today && (s.status === 'scheduled' || s.status === 'content_ready'); }).forEach(function(s){",
  "    const c = contents.find(function(x){ return String(x.content_id) === String(s.content_id) || (x.date === s.date && x.status !== 'rejected'); });",
  "    targets.push({ content_id: s.content_id || ('CNT-' + today), date: schedDate(s) || s.date || today, idea_id: s.idea_id, topic: s.topic, angle: s.angle, format_plan: s.format_plan || 'single', platforms: s.platforms || 'instagram,threads', existing: c || null, platformFilter: 'all' });",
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
  "    'PALET WARNA BRAND: ' + (cfg.brand_colors || '-'),",
  "    'FONT BRAND: ' + (cfg.brand_fonts || '-'),",
  "    'LAYOUT BRAND: ' + (cfg.layout_style || cfg.image_style || '-'),",
  "    'ATURAN DESAIN: ' + (cfg.design_rules || '-'),",
  "    'DILARANG: ' + (cfg.negative_prompt || '-'),",
  "    'LOGO/TEKS BRAND: ' + (cfg.logo_text || cfg.brand_name || '-'),",
  "    'WAJIB: semua slide memakai palet, font, dan layout yang sama; jangan mengganti warna/font antar slide.',",
  "    'GUIDELINE INSTAGRAM: ' + JSON.stringify(latest.instagram || {}),",
  "    'GUIDELINE THREADS: ' + JSON.stringify(latest.threads || {}),",
  "    'INSIGHTS PERFORMA TERAKHIR: ' + JSON.stringify(insights),",
  "    '',",
  "    'Buat content brief. Balas HANYA JSON valid tanpa markdown, format:',",
  "    'Tulis teks polos, bahasa natural, tanpa emoji, tanpa *, _, backtick, ~, atau heading #. Boleh hashtag. Hindari tanda seru berlebihan.',",
  "    '{\"format\":\"single|carousel|thread\",\"objective\":\"...\",\"audience_pain\":\"...\",\"angle\":\"...\",\"hook\":\"...\",\"key_points\":[\"...\"],\"cta\":\"...\",\"visual_direction\":\"...\",\"slide_count\":5,\"thread_count\":4,\"do\":[\"...\"],\"dont\":[\"...\"]}'",
  "  ].join('\\n');",
  "  return { json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format_plan: t.format_plan, platforms: t.platforms, existing: t.existing, cfg: cfg, igGuide: latest.instagram || {}, thGuide: latest.threads || {}, insights: insights, prompt: prompt } };",
  "});",
].join('\n');

const parseBrief = [
  "function extract(text, open, close) { const m = String(text || '').match(new RegExp(open + '[\\\\s\\\\S]*' + close)); if (!m) return null; try { return JSON.parse(m[0]); } catch (e) { return null; } }",
  "let brief = extract($json.text, '\\\\{', '\\\\}');",
  "const pick = $('Pick Targets').first().json || {};",
  "if (!brief || typeof brief !== 'object') brief = { format: pick.format_plan || 'single', hook: '', key_points: [], cta: '', visual_direction: '', slide_count: 5, thread_count: 4 };",
  "if (pick.format_plan) brief.format = String(pick.format_plan).toLowerCase();",
  "const cfg = pick.cfg || {};",
  "const igGuide = pick.igGuide || {};",
  "const thGuide = pick.thGuide || {};",
  L.CLEAN,
  "['objective','angle','hook','cta','visual_direction'].forEach(function(k){ if (brief[k] !== undefined) brief[k] = clean(brief[k]); });",
  "if (Array.isArray(brief.key_points)) brief.key_points = brief.key_points.map(clean);",
  "if (Array.isArray(brief.do)) brief.do = brief.do.map(clean);",
  "if (Array.isArray(brief.dont)) brief.dont = brief.dont.map(clean);",
  "const igPrompt = ['Kamu copywriter Instagram berbahasa Indonesia.','Tulis caption dan slide sebagai teks polos, bahasa natural, tanpa emoji, tanpa markdown (*, _, backtick). Boleh hashtag. Hindari tanda seru berlebihan.','BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, cta_link: cfg.cta_link }),'GUIDELINE INSTAGRAM: ' + JSON.stringify(igGuide),'BRIEF: ' + JSON.stringify(brief),'TOPIK: ' + (pick.topic || ''),'Balas HANYA JSON valid: {\"caption\":\"...\",\"slides\":[{\"slide\":1,\"text\":\"...\",\"visual\":\"...\"}]} . Jumlah slide sesuai slide_count.'].join('\\n');",
  "const threadsPrompt = ['Kamu penulis Threads berbahasa Indonesia.','Tulis thread sebagai teks polos, bahasa natural, tanpa emoji, tanpa markdown (*, _, backtick). Boleh hashtag dan penomoran 1/ 2/. Hindari tanda seru berlebihan.','BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone }),'GUIDELINE THREADS: ' + JSON.stringify(thGuide),'BRIEF: ' + JSON.stringify(brief),'TOPIK: ' + (pick.topic || ''),'Balas HANYA JSON array string, 3-6 post thread, tiap string maksimal 500 karakter. Contoh: [\"1/ ...\",\"2/ ...\"]'].join('\\n');",
  "return [{ json: Object.assign({}, $json, { brief: brief, igPrompt: igPrompt, threadsPrompt: threadsPrompt }) }];",
].join('\n');

const combine = [
  "function parseJson(text, fallback) { let s = String(text || '').trim(); s = s.replace(/^```(?:json)?/i, '').replace(/```$/,'').trim(); try { return JSON.parse(s); } catch (e) {} const o = s.match(/\\{[\\s\\S]*\\}/); if (o) { try { return JSON.parse(o[0]); } catch (e) {} } const a = s.match(/\\[[\\s\\S]*\\]/); if (a) { try { return JSON.parse(a[0]); } catch (e) {} } return fallback; }",
  "const t = $('Pick Targets').first().json;",
  "const p = $('Parse Brief').first().json;",
  "const brief = p.brief || {};",
  "const igRaw = parseJson($('IG Content').first().json.text, {});",
  "const ig = Array.isArray(igRaw) ? { slides: igRaw } : (igRaw || {});",
  "const th = parseJson($('Threads Content').first().json.text, []);",
  "const fmt = String(brief.format || t.format_plan || 'single').toLowerCase();",
  "const kp = Array.isArray(brief.key_points) ? brief.key_points : [];",
  "let slides = (Array.isArray(ig.slides) && ig.slides.length ? ig.slides : [{ slide: 1, text: brief.hook || t.topic || '', visual: brief.visual_direction || '' }]).map(function(x){ return { slide: Number(x.slide) || 0, text: clean(x.text), visual: clean(x.visual) }; });",
  "if (fmt === 'carousel') {",
  "  const target = Math.max(Number(brief.slide_count) || 0, slides.length || 0, 1);",
  "  for (let i = slides.length; i < target; i++) {",
  "    const text = i === 0 ? String(brief.hook || t.topic || '') : String(kp[(i - 1) % Math.max(1, kp.length)] || t.topic || '');",
  "    slides.push({ slide: i + 1, text: clean(text), visual: clean(brief.visual_direction || '') });",
  "  }",
  "  slides = slides.slice(0, target).map(function(s, i){ return { slide: i + 1, text: s.text, visual: s.visual }; });",
  "} else if (slides.length > 1) {",
  "  slides = [{ slide: 1, text: slides[0].text, visual: slides[0].visual }];",
  "}",
  "const thread = (Array.isArray(th) && th.length ? th.map(function(x){ return typeof x === 'string' ? x : (x.text || ''); }) : [brief.hook || t.topic || '']).map(clean);",
  "const caption = clean(ig.caption || brief.hook || (slides[0] && slides[0].text) || '');",
  "const existing = t.existing || {};",
  "const ts = new Date().toISOString();",
  "const cfg = t.cfg || {};",
  L.CLEAN,
  "const canvaReady = String(cfg.canva_mode || '') === 'A' && String(t.platforms || '').toLowerCase().indexOf('instagram') >= 0;",
  "return [{ json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, format: fmt, platforms: t.platforms, brief_json: JSON.stringify(brief), ig_caption: caption, ig_slides_json: JSON.stringify(slides), threads_json: JSON.stringify(thread), canva_design_ids: existing.canva_design_ids || '', canva_edit_urls: existing.canva_edit_urls || '', media_json: existing.media_json || '', status: 'pending_approval', prev_status: existing.status || '', approved_at: '', postiz_post_ids: '', postiz_group_id: '', posted_at: '', error: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: existing.created_at || ts, updated_at: ts, canva_requested: canvaReady, canva_brand_template_id: cfg.canva_brand_template_id || '', canva_api_base: cfg.canva_api_base || 'https://api.canva.com/rest/v1', canvaTitle: 'IG ' + t.date + ' - ' + (t.topic || 'content').slice(0, 60) } }];",
].join('\n');

const cleanContent = [
  "const allowed = ['content_id','date','idea_id','format','platforms','brief_json','ig_caption','ig_slides_json','threads_json','canva_design_ids','canva_edit_urls','media_json','status','prev_status','approved_at','postiz_post_ids','postiz_group_id','posted_at','error','deleted_at','delete_reason','restored_at','created_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const CANVA_CRED = { canvaOAuth2Api: { id: 'F9aFUxB0sxaXWw3X', name: 'Canva OAuth2 (Pipeline)' } };
const canvaNode = (id, name, pos, parameters) => ({ id, name, type: '@canva/n8n-nodes-canva.canva', typeVersion: 1, position: pos, parameters, credentials: CANVA_CRED });

const buildSlidePlan = `
const base = $json || {};
const pick = $('Pick Targets').first().json || {};
const cfg = pick.cfg || {};
const topic = String(pick.topic || '').trim();
const angle = String(pick.angle || '').trim();
let brief = {};
try { brief = JSON.parse(base.brief_json || '{}'); } catch (e) { brief = {}; }
let slides = [];
try { slides = JSON.parse(base.ig_slides_json || '[]'); } catch (e) { slides = []; }
if (!Array.isArray(slides)) slides = [];
const fmt = String(base.format || brief.format || 'single').toLowerCase();
const kp = Array.isArray(brief.key_points) ? brief.key_points : [];
let n = 1;
if (fmt === 'carousel') {
  n = Math.max(Number(brief.slide_count) || 0, slides.length || 0, 1);
}
const sd = $getWorkflowStaticData('global');
sd.slideDesigns = [];
sd.merged = null;
const out = [];
for (let i = 0; i < n; i++) {
  const s = slides[i] || {};
  let text = String(s.text || '').trim();
  if (!text) {
    if (i === 0) text = String(brief.hook || base.ig_caption || topic || '').trim();
    else text = String(kp[(i - 1) % Math.max(1, kp.length)] || topic || '').trim();
  }
  const visual = String(s.visual || brief.visual_direction || '').trim();
  const title = i === 0 ? String(brief.hook || base.ig_caption || topic || '').trim() : String(kp[(i - 1) % Math.max(1, kp.length)] || topic || '').trim();
  if (!topic || !text) {
    return [{ json: { build_error: 'Brief/konten tidak lengkap untuk generate Canva (' + (base.content_id || '') + ')' } }];
  }
  const prompt = [
    'Buat satu halaman desain Instagram (feed/carousel) yang bersih, modern, dan profesional. Rasio 4:5.',
    'TOPIK: ' + topic,
    'ANGLE: ' + (angle || brief.angle || ''),
    'TARGET AUDIENS: ' + (cfg.audience || ''),
    'GAYA VISUAL BRAND: ' + (cfg.image_style || 'clean, modern, bold typography'),
    'PALET WARNA BRAND (WAJIB): ' + (cfg.brand_colors || ''),
    'FONT BRAND (WAJIB): ' + (cfg.brand_fonts || ''),
    'LAYOUT BRAND: ' + (cfg.layout_style || ''),
    'ATURAN DESAIN: ' + (cfg.design_rules || ''),
    'DILARANG: ' + (cfg.negative_prompt || ''),
    'LOGO/TEKS BRAND: ' + (cfg.logo_text || cfg.brand_name || ''),
    'HOOK: ' + (brief.hook || ''),
    'POIN PENTING: ' + kp.join('; '),
    'CTA: ' + (brief.cta || '') + (cfg.cta_link ? ' (' + cfg.cta_link + ')' : ''),
    'HALAMAN ' + (i + 1) + ' DARI ' + n + '.',
    'TEKS YANG HARUS TAMPIL PERSIS SEBAGAI TEKS UTAMA: "' + text + '"',
    'ARAH VISUAL: ' + visual,
    'KONSISTENSI: Palet, font, dan layout harus sama di semua halaman. Jika ARAH VISUAL bertentangan, ikuti palet/font brand.',
    'Gunakan elemen dan latar yang relevan dengan topik. Jangan menambahkan objek, angka, klaim, atau teks yang tidak ada di brief.',
    'Tanpa watermark, tanpa logo palsu, tanpa teks acak.'
  ].join('\\n');
  out.push({ json: { content_id: base.content_id, slide_index: i, slide_total: n, text: text, visual: visual, title: title, prompt: prompt, canvaTitle: (base.canvaTitle || 'IG') + ' - slide ' + (i + 1) } });
}
return out;
`;

const collectSlide = `
const sd = $getWorkflowStaticData('global');
sd.slideDesigns = sd.slideDesigns || [];
const j = $json || {};
const d = (j.job && j.job.result && j.job.result.design) ? j.job.result.design : {};
if (d.id) {
  sd.slideDesigns.push({ id: d.id, edit: (d.urls && d.urls.edit_url) || '', title: d.title || '' });
}
return [{ json: { ok: true, count: sd.slideDesigns.length } }];
`;

const prepareMerge = `
const sd = $getWorkflowStaticData('global');
const designs = sd.slideDesigns || [];
return [{ json: { total: designs.length, first: designs[0] || null, remaining: designs.slice(1), all: designs } }];
`;

const setMerged = `
const sd = $getWorkflowStaticData('global');
const j = $json || {};
const d = (j.job && j.job.result && j.job.result.design) ? j.job.result.design : {};
if (d.id) sd.merged = { id: d.id, edit: (d.urls && d.urls.edit_url) || '', title: d.title || '' };
return [{ json: { mergedId: sd.merged ? sd.merged.id : '', ok: !!(sd.merged && sd.merged.id) } }];
`;

const prepareRemaining = `
const p = $('Prepare Merge').first().json || {};
const remaining = Array.isArray(p.remaining) ? p.remaining : [];
return remaining.map(function(d, i){ return { json: { designId: d.id, edit: d.edit || '', index: i } }; });
`;

const mergeContext = `
const sd = $getWorkflowStaticData('global');
const it = $json || {};
return [{ json: { mergedId: (sd.merged && sd.merged.id) || '', sourceId: it.designId || '' } }];
`;

const updateMerged = `
const sd = $getWorkflowStaticData('global');
const j = $json || {};
const d = (j.job && j.job.result && j.job.result.design) ? j.job.result.design : {};
if (d.id) sd.merged = { id: d.id, edit: (d.urls && d.urls.edit_url) || (sd.merged && sd.merged.edit) || '', title: d.title || (sd.merged && sd.merged.title) || '' };
return [{ json: { ok: !!(sd.merged && sd.merged.id), mergedId: sd.merged ? sd.merged.id : '' } }];
`;

const finalDesign = `
const base = $('Combine Content').first().json || {};
const sd = $getWorkflowStaticData('global');
let id = '';
let edit = '';
if (sd.merged && sd.merged.id) {
  id = sd.merged.id;
  edit = sd.merged.edit || '';
} else if (sd.slideDesigns && sd.slideDesigns.length) {
  id = sd.slideDesigns[0].id;
  edit = sd.slideDesigns[0].edit || '';
}
return [{ json: Object.assign({}, base, { canva_design_ids: id, canva_edit_urls: edit, error: id ? '' : 'Canva design gagal dibuat' }) }];
`;

const noCanva = `
const base = $('Combine Content').first().json || {};
const err = String(($json && $json.build_error) || '');
return [{ json: Object.assign({}, base, { canva_design_ids: '', canva_edit_urls: '', error: err }) }];
`;

const buildTg = [
  "const c = $('Clean Content').first().json;",
  "const t = $('Pick Targets').first().json;",
  "const cfg = t.cfg || {};",
  L.CLEAN,
  "const sheetUrl = 'https://docs.google.com/spreadsheets/d/' + $('Settings').first().json.spreadsheetId + '/edit';",
  "const brief = (function(){ try { return JSON.parse(c.brief_json); } catch (e) { return {}; } })();",
  "const slides = (function(){ try { return JSON.parse(c.ig_slides_json); } catch (e) { return []; } })();",
  "const thread = (function(){ try { return JSON.parse(c.threads_json); } catch (e) { return []; } })();",
  L.CLEAN,
  "let msg = 'KONTEN SIAP REVIEW\\n';",
  "msg += 'ID: ' + c.content_id + '\\nTanggal: ' + c.date + '\\nFormat: ' + c.format + '\\n\\n';",
  "msg += 'Hook: ' + clean(brief.hook) + '\\n\\nCaption IG:\\n' + clean(String(c.ig_caption || '').slice(0, 500)) + '\\n\\nSlide: ' + slides.length + ' | Thread: ' + thread.length + ' post\\n';",
  "if (c.canva_edit_urls) { msg += '\\nCanva (edit dulu):\\n' + String(c.canva_edit_urls).split(',').join('\\n') + '\\n'; }",
  "if (c.error) { msg += '\\nCatatan: ' + clean(c.error) + '\\n'; }",
  "msg += '\\nSheet: ' + sheetUrl;",
  "msg += '\\n\\nACC: /content_acc ' + c.content_id + '\\nRegen: /content_regen ' + c.content_id + '\\nTolak: /content_reject ' + c.content_id + ' alasan';",
  "return [{ json: { chatId: cfg.telegram_chat_id || '', text: String(msg).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') } }];",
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
  L.codeNode('n_plan', 'Build Slide Plan', [2820, -160], buildSlidePlan),
  { id: 'n_hasplan', name: 'Has Slide Plan', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [3040, -160], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'hp1', leftValue: "={{ String($json.prompt || '') }}", rightValue: '', operator: { type: 'string', operation: 'notEquals' } }], combinator: 'and' }, options: {} } },
  { id: 'n_sloop', name: 'Slide Loop', type: 'n8n-nodes-base.splitInBatches', typeVersion: 3, position: [3260, -160], parameters: { batchSize: 1, options: {} } },
  canvaNode('n_gen', 'Generate Image', [3480, -260], { resource: 'generation', operation: 'generateImage', prompt: '={{ $json.prompt }}', aspectRatio: 'portrait_4_5', model: 'auto', saveToUploads: true, assetName: '={{ $json.canvaTitle }}', pollInterval: 3000, maxWait: 240 }),
  canvaNode('n_imp', 'Import From Image', [3700, -260], { resource: 'designImport', operation: 'createImageImport', assetId: '={{ $json.job.result.image.asset.id }}', title: "={{ $('Slide Loop').item.json.canvaTitle }}", pollInterval: 3000, maxWait: 240 }),
  L.codeNode('n_collect', 'Collect Slide Designs', [3920, -260], collectSlide),
  L.codeNode('n_pmerge', 'Prepare Merge', [3480, -60], prepareMerge),
  { id: 'n_needmerge', name: 'Needs Merge', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [3700, -60], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'nm1', leftValue: '={{ $json.total }}', rightValue: 1, operator: { type: 'number', operation: 'gt' } }], combinator: 'and' }, options: {} } },
  canvaNode('n_mfirst', 'Merge First', [3920, -140], { resource: 'merge', operation: 'create', mergeType: 'create_new_design', title: "={{ $('Combine Content').first().json.canvaTitle }}", operations: '={{ JSON.stringify([{ type: "insert_pages", source: { type: "design", design_id: $json.first.id } }]) }}', pollInterval: 3000, maxWait: 240 }),
  L.codeNode('n_setmerged', 'Set Merged', [4140, -140], setMerged),
  L.codeNode('n_prem', 'Prepare Remaining', [4360, -140], prepareRemaining),
  { id: 'n_mloop', name: 'Merge Remaining', type: 'n8n-nodes-base.splitInBatches', typeVersion: 3, position: [4580, -140], parameters: { batchSize: 1, options: {} } },
  L.codeNode('n_mctx', 'Merge Context', [4800, -240], mergeContext),
  canvaNode('n_mnext', 'Merge Next', [5020, -240], { resource: 'merge', operation: 'create', mergeType: 'modify_existing_design', designId: '={{ $json.mergedId }}', operations: '={{ JSON.stringify([{ type: "insert_pages", source: { type: "design", design_id: $json.sourceId } }]) }}', pollInterval: 3000, maxWait: 240 }),
  L.codeNode('n_umerged', 'Update Merged', [5240, -240], updateMerged),
  L.codeNode('n_final', 'Final Design', [4800, -60], finalDesign),
  L.codeNode('n_nocanva', 'No Canva', [3260, 60], noCanva),
  L.codeNode('n_clean', 'Clean Content', [5680, 0], cleanContent),
  L.gsWrite('n_save', 'Upsert Content', [5900, 0], 'Content', 'appendOrUpdate', 'content_id'),
  L.codeNode('n_tg', 'Build Telegram', [6120, 0], buildTg),
  L.telegram('n_send', 'Send Telegram', [6340, 0]),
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
connections['Canva Mode A'] = { main: [[{ node: 'Build Slide Plan', type: 'main', index: 0 }], [{ node: 'No Canva', type: 'main', index: 0 }]] };
connections['Build Slide Plan'] = { main: [[{ node: 'Has Slide Plan', type: 'main', index: 0 }]] };
connections['Has Slide Plan'] = { main: [[{ node: 'Slide Loop', type: 'main', index: 0 }], [{ node: 'No Canva', type: 'main', index: 0 }]] };
connections['Slide Loop'] = { main: [[{ node: 'Prepare Merge', type: 'main', index: 0 }], [{ node: 'Generate Image', type: 'main', index: 0 }]] };
connections['Generate Image'] = { main: [[{ node: 'Import From Image', type: 'main', index: 0 }]] };
connections['Import From Image'] = { main: [[{ node: 'Collect Slide Designs', type: 'main', index: 0 }]] };
connections['Collect Slide Designs'] = { main: [[{ node: 'Slide Loop', type: 'main', index: 0 }]] };
connections['Prepare Merge'] = { main: [[{ node: 'Needs Merge', type: 'main', index: 0 }]] };
connections['Needs Merge'] = { main: [[{ node: 'Merge First', type: 'main', index: 0 }], [{ node: 'Final Design', type: 'main', index: 0 }]] };
connections['Merge First'] = { main: [[{ node: 'Set Merged', type: 'main', index: 0 }]] };
connections['Set Merged'] = { main: [[{ node: 'Prepare Remaining', type: 'main', index: 0 }]] };
connections['Prepare Remaining'] = { main: [[{ node: 'Merge Remaining', type: 'main', index: 0 }]] };
connections['Merge Remaining'] = { main: [[{ node: 'Final Design', type: 'main', index: 0 }], [{ node: 'Merge Context', type: 'main', index: 0 }]] };
connections['Merge Context'] = { main: [[{ node: 'Merge Next', type: 'main', index: 0 }]] };
connections['Merge Next'] = { main: [[{ node: 'Update Merged', type: 'main', index: 0 }]] };
connections['Update Merged'] = { main: [[{ node: 'Merge Remaining', type: 'main', index: 0 }]] };
connections['Final Design'] = { main: [[{ node: 'Clean Content', type: 'main', index: 0 }]] };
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
