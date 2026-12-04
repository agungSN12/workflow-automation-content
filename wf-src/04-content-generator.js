const L = require('./lib');
const PK = require('./product-knowledge');
const CG = require('./content-guides');

const pickTargets = String.raw`
const PRODUCT_KNOWLEDGE = ${JSON.stringify(PK.PRODUCT_KNOWLEDGE)};
const GROUNDING_RULES = ${JSON.stringify(PK.GROUNDING_RULES)};
const IG_CONTENT_GUIDE = ${JSON.stringify(CG.IG_CONTENT_GUIDE)};
const THREADS_CONTENT_GUIDE = ${JSON.stringify(CG.THREADS_CONTENT_GUIDE)};
const cfg = {};
$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });
const briefs = $('Read Briefs').all().map(function(i){ return i.json; });
const contents = $('Read Content').all().map(function(i){ return i.json; });
const guides = $('Read Guidelines').all().map(function(i){ return i.json; });
const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-5);
const latest = {};
guides.forEach(function(g){ var p = g.platform; var v = Number(g.version) || 1; if (!latest[p] || v > latest[p].version) latest[p] = { platform: p, version: v, max_chars: g.max_chars, hook_rules: g.hook_rules, structure: g.structure, caption_style: g.caption_style, hashtag_rules: g.hashtag_rules, cta_rules: g.cta_rules, visual_rules: g.visual_rules }; });
let trig = {};
try { trig = $('Execute Workflow Trigger').first().json || {}; } catch (e) { trig = {}; }
function parseJson(v, fb){ try { const o = JSON.parse(v); return o == null ? fb : o; } catch (e) { return fb; } }
function wib(){ return new Date(Date.now() + 7 * 3600 * 1000); }
function ymd(d){ return d.toISOString().slice(0, 10); }
function parseList(v){ if (v === undefined || v === null || v === '') return []; try { const a = JSON.parse(String(v)); if (Array.isArray(a)) return a.map(function(x){ return String(x).trim(); }).filter(Boolean); } catch (e) {} return String(v).split(/[\n,]+/).map(function(x){ return x.trim(); }).filter(Boolean); }
function templateList(fmt){ const raw = fmt === 'carousel' ? (cfg.canva_brand_template_carousel_ids || cfg.canva_brand_template_carousel_id || cfg.canva_template_carousel_id || '') : (cfg.canva_brand_template_single_ids || cfg.canva_brand_template_single_id || cfg.canva_template_single_id || ''); return parseList(raw); }
function chooseTemplate(fmt, explicit, ex, slot, rotate){
  const list = templateList(fmt);
  if (explicit) return explicit;
  const current = String((ex && ex.canva_template_id) || '').trim();
  if (!list.length) return current;
  if (!rotate) return current || list[0];
  if (list.length === 1) return list[0];
  const isRandom = String(cfg.canva_template_rotation || 'balanced').toLowerCase() === 'random';
  if (isRandom) return list[Math.abs(Number(slot) || 0) % list.length];
  const usage = {}; const last = {};
  contents.forEach(function(c){
    let f = String(c.format || '').toLowerCase();
    try { const bb = JSON.parse(c.brief_json || '{}'); if (bb && bb.format) f = String(bb.format).toLowerCase(); } catch (e) {}
    if (f !== fmt) return;
    const t = String(c.canva_template_id || '').trim();
    if (!t) return;
    usage[t] = (usage[t] || 0) + 1;
    const u = String(c.updated_at || c.created_at || '');
    if (!last[t] || u > last[t]) last[t] = u;
  });
  const sorted = list.slice().sort(function(a, b){
    const d = (usage[a] || 0) - (usage[b] || 0);
    if (d !== 0) return d;
    const la = String(last[a] || ''); const lb = String(last[b] || '');
    if (la !== lb) return la < lb ? -1 : 1;
    return list.indexOf(a) - list.indexOf(b);
  });
  const n = Math.max(0, Number(slot) || 0);
  return sorted[n % sorted.length] || '';
}
const todayStr = ymd(wib());
const instruction = String(trig.instruction || '');
const isRegen = !!trig.content_id && !!instruction.trim();
const trigTemplate = String(trig.template_id || '').trim();
const designOnly = !!trig.design_only && !!trig.content_id;
function contentFor(b){ return contents.find(function(c){ return String(c.idea_id) === String(b.idea_id); }) || contents.find(function(c){ return String(c.content_id) === String('CNT-' + (b.brief_id || '')); }) || null; }
let chosen = [];
if (Array.isArray(trig.brief_ids) && trig.brief_ids.length) {
  trig.brief_ids.forEach(function(id){ const b = briefs.find(function(x){ return String(x.brief_id) === String(id); }); if (b) chosen.push(b); });
} else if (trig.brief_id) {
  const b = briefs.find(function(x){ return String(x.brief_id) === String(trig.brief_id); }); if (b) chosen.push(b);
} else if (trig.content_id) {
  const c = contents.find(function(x){ return String(x.content_id) === String(trig.content_id); });
  const b = c ? (briefs.find(function(x){ return String(x.idea_id) === String(c.idea_id); }) || briefs.find(function(x){ return String(x.date) === String(c.date); })) : null;
  if (b) chosen.push(b);
} else {
  chosen = briefs.filter(function(b){ return b.status === 'approved'; });
}
const seen = {};
chosen = chosen.filter(function(b){ if (seen[b.brief_id]) return false; seen[b.brief_id] = true; return true; });
if (!chosen.length) { return []; }
const multiTarget = Array.isArray(trig.brief_ids) && trig.brief_ids.length > 0;
if (!multiTarget && chosen.length > 1) chosen = chosen.slice(0, 1);
const chatId = String(trig.chatId || cfg.telegram_chat_id || '');
return chosen.map(function(b, i){
  let brief = {}; try { brief = JSON.parse(b.brief_json || '{}'); } catch (e) { brief = {}; }
  const ex = contentFor(b) || (trig.content_id ? contents.find(function(x){ return String(x.content_id) === String(trig.content_id); }) : null);
  const contentId = (ex && ex.content_id) || ('CNT-' + (b.brief_id || b.idea_id));
  let fmt = String(brief.format || b.format || 'single').toLowerCase();
  if (['single','carousel','thread'].indexOf(fmt) < 0) fmt = 'single';
  const platforms = fmt === 'thread' ? 'threads' : 'instagram';
  const contentPlatform = platforms;
  const templateId = fmt === 'thread' ? '' : chooseTemplate(fmt, trigTemplate, ex, i, !isRegen && !designOnly);
  const current = { ig_caption: String((ex && ex.ig_caption) || ''), slides: parseJson(ex && ex.ig_slides_json, []), thread: parseJson(ex && ex.threads_json, []) };
  if (designOnly) {
    const base = Object.assign({}, ex || {}, {
      cfg: cfg, chatId: chatId, templateId: templateId, canva_template_id: templateId,
      design_only: true, status: 'pending_approval', prev_status: (ex && ex.status) || '',
      approved_at: '', error: '', updated_at: new Date().toISOString(),
      canvaTitle: 'IG ' + ((ex && ex.date) || todayStr) + ' - ' + String((ex && ex.topic) || b.topic || 'content').slice(0, 60),
      _changed: ['template']
    });
    return { json: base };
  }
  const thGuide = (latest.threads && Object.keys(latest.threads).length) ? latest.threads : { max_chars: 500, hook_rules: 'Post pertama harus opini/pertanyaan tajam', structure: 'Thread 3-6 post, tiap post 1 ide, gunakan penomoran 1/ 2/ 3/', caption_style: 'Gaya conversational, tanpa hashtag berlebihan', hashtag_rules: '0-2 hashtag, prioritaskan discoverability', cta_rules: 'CTA ajak balas pendapat', visual_rules: 'Teks saja atau 1 gambar pendukung' };
  const basePrompt = [
    'Kamu content writer senior untuk brand berikut.',
    'BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, offer: cfg.offer, cta_link: cfg.cta_link }),
    'TOPIK: ' + b.topic,
    'ANGLE: ' + (b.angle || brief.angle || ''),
    'BRIEF: ' + JSON.stringify(brief),
    'PRODUCT KNOWLEDGE (SUMBER KEBENARAN, jangan mengarang di luar ini):',
    PRODUCT_KNOWLEDGE,
    'ATURAN GROUNDING:',
    GROUNDING_RULES,
    'INSIGHTS TERAKHIR: ' + JSON.stringify(insights),
    'Teks polos, bahasa natural, tanpa emoji, tanpa *, _, backtick, ~, heading #. Boleh hashtag. Hindari tanda seru berlebihan.'
  ].join('\n');
  const tlMax = Number(cfg.title_line_max) || 15;
  const dMin = Number(cfg.desc_min) || 120;
  const dMax = Number(cfg.desc_max) || 160;
  const patchPrompt = [
    'Kamu editor data content JSON. JANGAN menulis ulang seluruh data.',
    'DATA SAAT INI:',
    JSON.stringify(current),
    '',
    'ARAH SUARA (WAJIB DIPATUHI SAAT MENGEDIT):',
    (contentPlatform === 'threads' ? THREADS_CONTENT_GUIDE : IG_CONTENT_GUIDE),
    'PRODUCT KNOWLEDGE (SUMBER KEBENARAN):',
    PRODUCT_KNOWLEDGE,
    '',
    'INSTRUKSI ADMIN:',
    (instruction || '(tidak ada)'),
    '',
    'Aturan:',
    '- Ubah HANYA bagian yang diminta instruksi. Field lain WAJIB tetap sama.',
    '- Balas HANYA JSON object patch berisi field yang berubah. Key harus sama dengan DATA.',
    '- Field yang boleh: ' + (contentPlatform === 'threads' ? 'thread' : 'ig_caption, slides') + '.',
    '- Untuk carousel, HOOK ada di slides[0].hook. Slide 1 tidak punya title/description. Slide 2-5 punya title dan description.',
    '- Untuk single, slide 1 hanya punya title dan description. Tidak ada hook.',
    '- Title WAJIB tepat 2 baris (pisahkan dengan newline), tiap baris maksimal ' + tlMax + ' karakter, total maksimal ' + (tlMax * 2) + ' karakter; description WAJIB 2-3 kalimat, total ' + dMin + '-' + dMax + ' karakter (tidak kurang dari ' + dMin + ', tidak lebih dari ' + dMax + ').',
    '- Untuk array slides/thread, kirim array lengkap hasil edit.',
    '- Tanpa penjelasan, tanpa markdown. Jika tidak ada perubahan, balas {}.'
  ].join('\n');
  return { json: { content_id: contentId, date: (ex && ex.date) || todayStr, idea_id: b.idea_id, brief_id: b.brief_id, topic: b.topic, angle: b.angle, format: fmt, platforms: platforms, contentPlatform: contentPlatform, brief: brief, templateId: templateId, canva_template_id: templateId, existing: ex || null, current: current, cfg: cfg, igGuide: latest.instagram || {}, thGuide: thGuide, insights: insights, instruction: instruction, isRegen: isRegen, basePrompt: basePrompt, patchPrompt: patchPrompt, slideCount: fmt === 'carousel' ? 5 : 1, chatId: chatId } };
});
`;

const buildPrompts = String.raw`
const IG_CONTENT_GUIDE = ${JSON.stringify(CG.IG_CONTENT_GUIDE)};
const THREADS_CONTENT_GUIDE = ${JSON.stringify(CG.THREADS_CONTENT_GUIDE)};
const targets = $('Pick Targets').all().map(function(i){ return i.json; });
return targets.map(function(t){
  const cfg = t.cfg || {};
  const igGuide = String(cfg.ig_content_guide || '').trim() || IG_CONTENT_GUIDE;
  const threadsGuide = String(cfg.threads_content_guide || '').trim() || THREADS_CONTENT_GUIDE;
  const common = t.basePrompt;
  const platform = t.contentPlatform || 'instagram';
  const brief = t.brief || {};
  let prompt;
  if (platform === 'threads') {
    const g = t.thGuide || {};
    const count = Math.max(1, Number(brief.thread_count) || 4);
    prompt = [common,'', 'PLATFORM: Threads', 'FORMAT: thread', 'PANDUAN KONTEN THREADS (arah suara dan isi):', threadsGuide, 'GUIDELINE THREADS: ' + JSON.stringify(g), 'Jumlah post: ' + count + ' post.', 'Tiap post maksimal ' + (Number(g.max_chars) || 500) + ' karakter, satu ide per post.', 'Post pertama harus berdiri sendiri sebagai hook. Pakai penomoran 1/ 2/ 3/. Maksimal 1 topic tag, tanpa engagement bait.', 'ATURAN: ikuti PANDUAN KONTEN THREADS untuk suara dan isi, tetapi format output wajib JSON array string.', 'Balas HANYA JSON array string, tanpa penjelasan, tanpa markdown. Contoh: 1/ ... , 2/ ...'].join('\n');
  } else {
    const g = t.igGuide || {};
    const fmt = String(t.format || 'single').toLowerCase();
    const tlMax = Number(t.cfg && t.cfg.title_line_max) || 15;
    const dMin = Number(t.cfg && t.cfg.desc_min) || 120;
    const dMax = Number(t.cfg && t.cfg.desc_max) || 160;
    const visualMode = String(brief.visual_mode || '').toLowerCase();
    const singleVisual = visualMode === 'problem_product'
      ? 'Arah visual single: tampilkan masalah nyata lebih dulu, lalu MAJOLIO menyelesaikannya.'
      : (visualMode === 'flow_diagram'
        ? 'Arah visual single: tampilkan alur singkat Sales -> Projects -> Finance -> Books -> Reports.'
        : 'Arah visual single: pilih komposisi paling cepat dipahami untuk satu masalah dan satu manfaat.');
    const slideRules = fmt === 'carousel'
      ? [
          'SLIDE 1 (Hook): hanya hook. Maksimal 50 karakter, 1 kalimat singkat, wajib mengandung tepat 1 pertanyaan. Jangan clickbait dan jangan mengulang description.',
          'SLIDE 2 (Empati): validasi perasaan audiens dan tunjukkan kita paham momennya. Jangan jualan fitur. Title WAJIB tepat 2 baris (pisahkan dengan newline), tiap baris maksimal ' + tlMax + ' karakter, total maksimal ' + (tlMax * 2) + ' karakter; description WAJIB 2-3 kalimat, total ' + dMin + '-' + dMax + ' karakter.',
          'SLIDE 3 (Ide): satu gagasan kunci yang mengedukasi atau menginspirasi, tanpa bertele-tele. Title WAJIB tepat 2 baris, tiap baris maksimal ' + tlMax + ' karakter; description WAJIB 2-3 kalimat, total ' + dMin + '-' + dMax + ' karakter.',
          'SLIDE 4 (Lanjutan ide): perdalam gagasan slide 3 dengan contoh konkret atau alur MAJOLIO. Title WAJIB tepat 2 baris, tiap baris maksimal ' + tlMax + ' karakter; description WAJIB 2-3 kalimat, total ' + dMin + '-' + dMax + ' karakter.',
          'SLIDE 5 (CTA): satu aksi jelas. Title WAJIB tepat 2 baris, tiap baris maksimal ' + tlMax + ' karakter; description WAJIB 2-3 kalimat, total ' + dMin + '-' + dMax + ' karakter.'
        ]
      : [
          singleVisual,
          'SLIDE 1: title WAJIB tepat 2 baris (pisahkan dengan newline), tiap baris maksimal ' + tlMax + ' karakter, total maksimal ' + (tlMax * 2) + ' karakter; description WAJIB 2-3 kalimat, total ' + dMin + '-' + dMax + ' karakter (jangan kurang dari ' + dMin + ', jangan lebih dari ' + dMax + '). Tidak perlu hook.'
        ];
    const schema = fmt === 'carousel'
      ? 'Balas HANYA JSON valid: object dengan caption dan array slides berisi tepat 5 item. Slide 1 hanya punya field hook. Slide 2-5 punya field title (2 baris dipisah newline) dan description.'
      : 'Balas HANYA JSON valid: object dengan caption dan array slides berisi tepat 1 item dengan field title dan description.';
    prompt = [common,'', 'PLATFORM: Instagram', 'FORMAT: ' + fmt, 'PANDUAN KONTEN INSTAGRAM (arah suara dan isi):', igGuide, 'GUIDELINE INSTAGRAM: ' + JSON.stringify(g), 'Tulis caption Instagram dan ' + (fmt === 'carousel' ? '5 slide' : '1 slide') + '.', 'Caption maksimal ' + (Number(g.max_chars) || 2200) + ' karakter, hook kuat di baris pertama.'].concat(slideRules).concat(['ATURAN: ikuti PANDUAN KONTEN INSTAGRAM untuk suara dan isi, tetapi format output dan batas karakter di bawah wajib.', 'Hitung termasuk spasi. Ringkas, padat, jangan melebihi batas, jangan memotong kata.', 'Jangan menambahkan field lain.', 'Teks polos, tanpa emoji, tanpa markdown.', schema]).join('\n');
  }
  return { json: Object.assign({}, t, { contentPrompt: prompt }) };
});
`;

const combine = String.raw`
function parseJson(text, fallback) { const bt = String.fromCharCode(96); let s = String(text || '').trim(); s = s.replace(new RegExp('^' + bt + bt + bt + '(?:json)?', 'i'), '').replace(new RegExp(bt + bt + bt + '$'), '').trim(); try { return JSON.parse(s); } catch (e) {} const o = s.match(/\{[\s\S]*\}/); if (o) { try { return JSON.parse(o[0]); } catch (e) {} } const a = s.match(/\[[\s\S]*\]/); if (a) { try { return JSON.parse(a[0]); } catch (e) {} } return fallback; }
const targets = $('Pick Targets').all().map(function(i){ return i.json; });
const outs = $input.all();
${L.CLEAN}
const ts = new Date().toISOString();
function clip(text, max){ const s = String(text || '').trim().replace(/\s+/g, ' '); if (s.length <= max) return s; const limit = Math.max(1, max - 3); const part = s.slice(0, limit); const cut = part.lastIndexOf(' '); const base = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim(); return base + '...'; }
function hookText(text){ let s = String(text || '').trim(); if (s.indexOf('?') < 0) s = clip(s, 180) + ' Sudah cek?'; else s = clip(s, 200); return s; }
function clampLine(v, max){ v = String(v || '').replace(/\s+/g, ' ').trim(); if (v.length <= max) return v; const lim = Math.max(1, max - 1); const part = v.slice(0, lim); const cut = part.lastIndexOf(' '); const out = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim(); return out || v.slice(0, max); }
function twoLineTitle(text, maxLine){
  const max = Math.max(8, Number(maxLine) || 15);
  const s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const words = s.split(' ');
  if (words.length < 2) return s;
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '); const b = words.slice(k).join(' ');
    const over = Math.max(0, a.length - max) + Math.max(0, b.length - max);
    const score = over * 1000 + Math.abs(a.length - b.length);
    if (!best || score < best.score) best = { a: a, b: b, score: score };
  }
  const line1 = clampLine(best ? best.a : words.slice(0, 1).join(' '), max);
  const line2 = clampLine(best ? best.b : words.slice(1).join(' '), max);
  return line2 ? line1 + '\n' + line2 : line1;
}
function descText(text, fallback, min, max){
  min = Math.max(1, Number(min) || 120);
  max = Math.max(min, Number(max) || 160);
  function norm(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function fit(s, lim){
    s = norm(s);
    if (s.length <= lim) return s;
    const part = s.slice(0, Math.max(1, lim - 1));
    const cut = part.lastIndexOf(' ');
    const out = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim();
    return out || part;
  }
  let s = norm(text);
  const fb = norm(fallback);
  if (!s) s = fb;
  if (!s) return '';
  if (s.length > max) s = fit(s, max);
  if (s.length < min && fb) {
    const parts = fb.split(/[.!?]+/).map(function(x){ return x.trim(); }).filter(Boolean);
    for (let i = 0; i < parts.length && s.length < min; i++) {
      s = fit((s + (/[.!?]$/.test(s) ? ' ' : '. ') + parts[i]).replace(/\s+/g, ' ').trim(), max);
    }
  }
  if (s.length > max) s = fit(s, max);
  if (!/[.!?]$/.test(s)) s = fit(s + '.', max);
  return s;
}
return targets.map(function(t, i){
  const o = outs[i] || {};
  const raw = String((o.json && o.json.text) || '');
  const platform = t.contentPlatform || 'instagram';
  let igCaption = '';
  let slides = [];
  let thread = [];
  if (platform === 'threads') {
    const parsed = parseJson(raw, []);
    const arr = Array.isArray(parsed) ? parsed : ((parsed && Array.isArray(parsed.posts)) ? parsed.posts : []);
    thread = (arr.length ? arr : [t.brief.hook || t.topic || '']).map(function(x){ return clean(typeof x === 'string' ? x : (x && x.text) || ''); });
  } else {
    const ig = parseJson(raw, {});
    const igObj = Array.isArray(ig) ? { slides: ig } : (ig || {});
    const rawSlides = Array.isArray(igObj.slides) ? igObj.slides : [];
    const fmt = String(t.format || 'single').toLowerCase();
    const kp = Array.isArray(t.brief && t.brief.key_points) ? t.brief.key_points : [];
    const dMin = Number(t.cfg && t.cfg.desc_min) || 120;
    const dMax = Number(t.cfg && t.cfg.desc_max) || 160;
    const dFb = [t.brief.objective, t.brief.angle, t.topic].filter(Boolean).join(' ');
    if (fmt === 'carousel') {
      for (let k = 0; k < 5; k++) {
        const s = rawSlides[k] || {};
        if (k === 0) {
          slides.push({ slide: 1, hook: hookText(clean(s.hook || s.text || t.brief.hook || t.topic || '')) });
        } else {
          const title = clean(s.title || s.text || kp[(k - 1) % Math.max(1, kp.length)] || t.topic || '');
          const desc = clean(s.description || s.visual || t.brief.angle || t.brief.objective || t.topic || '');
          slides.push({ slide: k + 1, title: twoLineTitle(title, Number(t.cfg && t.cfg.title_line_max) || 15), description: descText(desc, dFb, dMin, dMax) });
        }
      }
    } else {
      const s = rawSlides[0] || {};
      const title = clean(s.title || s.text || t.brief.hook || t.topic || '');
      const desc = clean(s.description || s.visual || t.brief.angle || t.brief.objective || t.topic || '');
      slides = [{ slide: 1, title: twoLineTitle(title, Number(t.cfg && t.cfg.title_line_max) || 15), description: descText(desc, dFb, dMin, dMax) }];
    }
    igCaption = clean(igObj.caption || t.brief.hook || (slides[0] && (slides[0].hook || slides[0].title)) || '');
  }
  const ex = t.existing || {};
  return { json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format: t.format, platforms: t.platforms, brief_json: JSON.stringify(t.brief), ig_caption: igCaption, ig_slides_json: JSON.stringify(slides), threads_json: JSON.stringify(thread), canva_design_ids: ex.canva_design_ids || '', canva_edit_urls: ex.canva_edit_urls || '', canva_template_id: t.templateId || ex.canva_template_id || '', templateId: t.templateId || ex.canva_template_id || '', media_json: '', status: 'pending_approval', prev_status: ex.status || '', approved_at: '', postiz_post_ids: '', postiz_group_id: '', posted_at: '', error: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: ex.created_at || ts, updated_at: ts, slides: slides, thread: thread, cfg: t.cfg, chatId: t.chatId, canvaTitle: 'IG ' + t.date + ' - ' + String(t.topic || 'content').slice(0, 60), _changed: [] } };
});
`;

const applyPatch = String.raw`
function parseJson(text, fallback){ const bt = String.fromCharCode(96); let s = String(text||'').trim().replace(new RegExp('^' + bt + bt + bt + '(?:json)?', 'i'), '').replace(new RegExp(bt + bt + bt + '$'), '').trim(); try { return JSON.parse(s); } catch(e) {} const m = s.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch(e) {} } return fallback; }
const targets = $('Pick Targets').all().map(function(i){ return i.json; });
const outs = $input.all();
${L.CLEAN}
const ts = new Date().toISOString();
function clip(text, max){ const s = String(text || '').trim().replace(/\s+/g, ' '); if (s.length <= max) return s; const limit = Math.max(1, max - 3); const part = s.slice(0, limit); const cut = part.lastIndexOf(' '); const base = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim(); return base + '...'; }
function hookText(text){ let s = String(text || '').trim(); if (s.indexOf('?') < 0) s = clip(s, 180) + ' Sudah cek?'; else s = clip(s, 200); return s; }
function clampLine(v, max){ v = String(v || '').replace(/\s+/g, ' ').trim(); if (v.length <= max) return v; const lim = Math.max(1, max - 1); const part = v.slice(0, lim); const cut = part.lastIndexOf(' '); const out = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim(); return out || v.slice(0, max); }
function twoLineTitle(text, maxLine){
  const max = Math.max(8, Number(maxLine) || 15);
  const s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const words = s.split(' ');
  if (words.length < 2) return s;
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '); const b = words.slice(k).join(' ');
    const over = Math.max(0, a.length - max) + Math.max(0, b.length - max);
    const score = over * 1000 + Math.abs(a.length - b.length);
    if (!best || score < best.score) best = { a: a, b: b, score: score };
  }
  const line1 = clampLine(best ? best.a : words.slice(0, 1).join(' '), max);
  const line2 = clampLine(best ? best.b : words.slice(1).join(' '), max);
  return line2 ? line1 + '\n' + line2 : line1;
}
function descText(text, fallback, min, max){
  min = Math.max(1, Number(min) || 120);
  max = Math.max(min, Number(max) || 160);
  function norm(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function fit(s, lim){
    s = norm(s);
    if (s.length <= lim) return s;
    const part = s.slice(0, Math.max(1, lim - 1));
    const cut = part.lastIndexOf(' ');
    const out = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim();
    return out || part;
  }
  let s = norm(text);
  const fb = norm(fallback);
  if (!s) s = fb;
  if (!s) return '';
  if (s.length > max) s = fit(s, max);
  if (s.length < min && fb) {
    const parts = fb.split(/[.!?]+/).map(function(x){ return x.trim(); }).filter(Boolean);
    for (let i = 0; i < parts.length && s.length < min; i++) {
      s = fit((s + (/[.!?]$/.test(s) ? ' ' : '. ') + parts[i]).replace(/\s+/g, ' ').trim(), max);
    }
  }
  if (s.length > max) s = fit(s, max);
  if (!/[.!?]$/.test(s)) s = fit(s + '.', max);
  return s;
}
return outs.map(function(o, i){
  const t = targets[i] || targets[0] || {};
  const ex = t.existing || {};
  const platform = t.contentPlatform || 'instagram';
  const base = { ig_caption: String((t.current && t.current.ig_caption) || ''), slides: Array.isArray(t.current && t.current.slides) ? t.current.slides.slice() : [], thread: Array.isArray(t.current && t.current.thread) ? t.current.thread.slice() : [] };
  const patch = parseJson(o.json.text, {}) || {};
  const changed = [];
  if (platform === 'threads') {
    if (Array.isArray(patch.thread)) { base.thread = patch.thread.map(function(x){ return clean(typeof x === 'string' ? x : (x && x.text) || ''); }); changed.push('thread'); }
    base.ig_caption = '';
    base.slides = [];
  } else {
    if (patch.ig_caption !== undefined && typeof patch.ig_caption === 'string' && patch.ig_caption !== base.ig_caption) { base.ig_caption = clean(patch.ig_caption); changed.push('ig_caption'); }
    if (Array.isArray(patch.slides)) {
      const fmt = String(t.format || 'single').toLowerCase();
      const kp = Array.isArray(t.brief && t.brief.key_points) ? t.brief.key_points : [];
      const dMin = Number(t.cfg && t.cfg.desc_min) || 120;
      const dMax = Number(t.cfg && t.cfg.desc_max) || 160;
      const dFb = [t.brief.objective, t.brief.angle, t.topic].filter(Boolean).join(' ');
      if (fmt === 'carousel') {
        const next = [];
        for (let k = 0; k < 5; k++) {
          const s = patch.slides[k] || {};
          if (k === 0) next.push({ slide: 1, hook: hookText(clean(s.hook || s.text || t.brief.hook || t.topic || '')) });
          else next.push({ slide: k + 1, title: twoLineTitle(clean(s.title || s.text || kp[(k - 1) % Math.max(1, kp.length)] || t.topic || ''), Number(t.cfg && t.cfg.title_line_max) || 15), description: descText(clean(s.description || s.visual || t.brief.angle || t.topic || ''), dFb, dMin, dMax) });
        }
        base.slides = next;
      } else {
        const s = patch.slides[0] || {};
        base.slides = [{ slide: 1, title: twoLineTitle(clean(s.title || s.text || t.brief.hook || t.topic || ''), Number(t.cfg && t.cfg.title_line_max) || 15), description: descText(clean(s.description || s.visual || t.brief.angle || t.topic || ''), dFb, dMin, dMax) }];
      }
      changed.push('slides');
    }
    base.thread = [];
  }
  const caption = clean(base.ig_caption || (base.slides[0] && (base.slides[0].hook || base.slides[0].title)) || '');
  return { json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format: t.format, platforms: t.platforms, brief_json: JSON.stringify(t.brief || {}), ig_caption: caption, ig_slides_json: JSON.stringify(base.slides), threads_json: JSON.stringify(base.thread), canva_design_ids: ex.canva_design_ids || '', canva_edit_urls: ex.canva_edit_urls || '', canva_template_id: t.templateId || ex.canva_template_id || '', templateId: t.templateId || ex.canva_template_id || '', media_json: '', status: 'pending_approval', prev_status: ex.status || '', approved_at: '', postiz_post_ids: '', postiz_group_id: '', posted_at: '', error: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: ex.created_at || ts, updated_at: ts, slides: base.slides, thread: base.thread, cfg: t.cfg, chatId: t.chatId, canvaTitle: 'IG ' + t.date + ' - ' + String(t.topic || 'content').slice(0, 60), _changed: changed } };
});
`;

const buildAutofillData = String.raw`
function parseJson(v, fb){ try { const o = JSON.parse(v); return o == null ? fb : o; } catch (e) { return fb; } }
function clip(text, max){ const s = String(text || '').trim().replace(/\s+/g, ' '); if (s.length <= max) return s; const limit = Math.max(1, max - 3); const part = s.slice(0, limit); const cut = part.lastIndexOf(' '); const base = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim(); return base + '...'; }
function hookText(text){ let s = String(text || '').trim(); if (s.indexOf('?') < 0) s = clip(s, 180) + ' Sudah cek?'; else s = clip(s, 200); return s; }
function clampLine(v, max){ v = String(v || '').replace(/\s+/g, ' ').trim(); if (v.length <= max) return v; const lim = Math.max(1, max - 1); const part = v.slice(0, lim); const cut = part.lastIndexOf(' '); const out = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim(); return out || v.slice(0, max); }
function twoLineTitle(text, maxLine){
  const max = Math.max(8, Number(maxLine) || 15);
  const s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const words = s.split(' ');
  if (words.length < 2) return s;
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(' '); const b = words.slice(k).join(' ');
    const over = Math.max(0, a.length - max) + Math.max(0, b.length - max);
    const score = over * 1000 + Math.abs(a.length - b.length);
    if (!best || score < best.score) best = { a: a, b: b, score: score };
  }
  const line1 = clampLine(best ? best.a : words.slice(0, 1).join(' '), max);
  const line2 = clampLine(best ? best.b : words.slice(1).join(' '), max);
  return line2 ? line1 + '\n' + line2 : line1;
}
function descText(text, fallback, min, max){
  min = Math.max(1, Number(min) || 120);
  max = Math.max(min, Number(max) || 160);
  function norm(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function fit(s, lim){
    s = norm(s);
    if (s.length <= lim) return s;
    const part = s.slice(0, Math.max(1, lim - 1));
    const cut = part.lastIndexOf(' ');
    const out = (cut > 0 ? part.slice(0, cut) : part).replace(/[.,;:!?-]+$/, '').trim();
    return out || part;
  }
  let s = norm(text);
  const fb = norm(fallback);
  if (!s) s = fb;
  if (!s) return '';
  if (s.length > max) s = fit(s, max);
  if (s.length < min && fb) {
    const parts = fb.split(/[.!?]+/).map(function(x){ return x.trim(); }).filter(Boolean);
    for (let i = 0; i < parts.length && s.length < min; i++) {
      s = fit((s + (/[.!?]$/.test(s) ? ' ' : '. ') + parts[i]).replace(/\s+/g, ' ').trim(), max);
    }
  }
  if (s.length > max) s = fit(s, max);
  if (!/[.!?]$/.test(s)) s = fit(s + '.', max);
  return s;
}
function buildOne(base){
  const cfg = base.cfg || {};
  const fmt = String(base.format || 'single').toLowerCase();
  const slides = parseJson(base.ig_slides_json, []);
  const brief = parseJson(base.brief_json, {});
  const dMin = Number(cfg.desc_min) || 120;
  const dMax = Number(cfg.desc_max) || 160;
  const dFb = [brief.objective, brief.angle, base.topic].filter(Boolean).join(' ');
  const canvaEnabled = String(cfg.canva_enabled || 'true').toLowerCase() !== 'false';
  if (!canvaEnabled || fmt === 'thread') {
    return Object.assign({}, base, { skip: true, design_error: '', canva_template_id: '' });
  }
  function poolFirst(v){ if (!v) return ''; try { const a = JSON.parse(String(v)); if (Array.isArray(a)) return String(a[0] || '').trim(); } catch (e) {} return String(v).split(/[\n,]+/).map(function(x){ return x.trim(); }).filter(Boolean)[0] || ''; }
  const templateId = String(base.templateId || '').trim() || poolFirst(fmt === 'carousel'
    ? (cfg.canva_brand_template_carousel_ids || cfg.canva_brand_template_carousel_id || cfg.canva_template_carousel_id || '')
    : (cfg.canva_brand_template_single_ids || cfg.canva_brand_template_single_id || cfg.canva_template_single_id || ''));
  if (!templateId) {
    return Object.assign({}, base, { skip: true, design_error: 'Template Canva belum diisi di Config (' + (fmt === 'carousel' ? 'canva_brand_template_carousel_ids' : 'canva_brand_template_single_ids') + ')' });
  }
  const kp = Array.isArray(brief.key_points) ? brief.key_points : [];
  const data = {};
  if (fmt === 'carousel') {
    const s1 = slides[0] || {};
    data.S1_HOOK = { type: 'text', text: hookText(s1.hook || s1.text || brief.hook || base.topic || '') };
    for (let k = 1; k < 5; k++) {
      const s = slides[k] || {};
      const title = twoLineTitle(s.title || s.text || kp[(k - 1) % Math.max(1, kp.length)] || base.topic || '', Number(cfg.title_line_max) || 15);
      const desc = descText(s.description || s.visual || brief.angle || brief.objective || base.topic || '', dFb, dMin, dMax);
      data['S' + (k + 1) + '_TITLE'] = { type: 'text', text: title };
      data['S' + (k + 1) + '_DESCRIPTION'] = { type: 'text', text: desc };
    }
  } else {
    const s = slides[0] || {};
    const title = twoLineTitle(s.title || s.text || brief.hook || base.topic || '', Number(cfg.title_line_max) || 15);
    const desc = descText(s.description || s.visual || brief.angle || brief.objective || base.topic || '', dFb, dMin, dMax);
    data.S1_TITLE = { type: 'text', text: title };
    data.S1_DESCRIPTION = { type: 'text', text: desc };
  }
  return Object.assign({}, base, { skip: false, brandTemplateId: templateId, canva_template_id: templateId, title: String(base.canvaTitle || ('IG ' + base.date + ' - ' + base.topic)).slice(0, 255), data: data, design_error: '' });
}
return $input.all().map(function(i){ return { json: buildOne(i.json || {}) }; });
`;

const finalDesign = String.raw`
const bases = $('Build Autofill Data').all().map(function(i){ return i.json || {}; }).filter(function(b){ return !b.skip; });
const outs = $input.all();
return outs.map(function(o, idx){
  const base = Object.assign({}, bases[idx] || {});
  const j = (o && o.json) || {};
  const job = j.job || j;
  const design = (job && job.result && job.result.design) ? job.result.design : {};
  const url = String(design.url || '');
  let id = String(design.id || '');
  if (!id && url) { const m = url.match(/design\/([^/]+)/); if (m) id = m[1]; }
  let error = '';
  if (!url) {
    const e = (job && job.error) || j.error || {};
    error = 'Autofill gagal: ' + String(e.code || e.message || JSON.stringify(j).slice(0, 300));
  }
  return { json: Object.assign({}, base, { canva_design_ids: id, canva_edit_urls: url, error: error }) };
});
`;

const noCanva = String.raw`
return $input.all().map(function(i){
  const base = Object.assign({}, i.json || {});
  const err = String(base.design_error || (i.json && i.json.design_error) || '');
  return { json: Object.assign({}, base, { canva_design_ids: '', canva_edit_urls: '', error: err }) };
});
`;

const cleanContent = String.raw`
const allowed = ['content_id','date','idea_id','format','platforms','brief_json','ig_caption','ig_slides_json','threads_json','canva_design_ids','canva_edit_urls','canva_template_id','media_json','status','prev_status','approved_at','postiz_post_ids','postiz_group_id','posted_at','error','deleted_at','delete_reason','restored_at','created_at','updated_at'];
return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });
`;

const buildTg = String.raw`
const rows = $('Clean Content').all().map(function(i){ return i.json; });
const targets = $('Pick Targets').all().map(function(i){ return i.json; });
const targetById = {};
targets.forEach(function(t){ targetById[String(t.content_id || '')] = t; });
const t0 = targets[0] || {};
const defaultCfg = t0.cfg || {};
const defaultChatId = t0.chatId || defaultCfg.telegram_chat_id || '';
let patchMap = {};
try { $('Apply Content Patch').all().forEach(function(i){ patchMap[i.json.content_id] = i.json._changed || []; }); } catch (e) {}
${L.CLEAN}
return rows.map(function(r){
  const tt = targetById[String(r.content_id || '')] || {};
  const cfg = tt.cfg || defaultCfg;
  const chatId = tt.chatId || defaultChatId;
  const templateId = tt.templateId || r.canva_template_id || '';
  const topic = tt.topic || '';
  let slides = []; let thread = [];
  try { slides = JSON.parse(r.ig_slides_json || '[]'); } catch (e) {}
  try { thread = JSON.parse(r.threads_json || '[]'); } catch (e) {}
  let b = {}; try { b = JSON.parse(r.brief_json || '{}'); } catch (e) { b = {}; }
  const isEdit = !!tt.isRegen;
  const isDesignOnly = !!tt.design_only;
  let t = isDesignOnly ? '<b>DESAIN DIPERBARUI</b>' : (isEdit ? '<b>CONTENT DIEDIT</b>' : '<b>CONTENT SIAP REVIEW</b>');
  t += '\n';
  t += '<b>ID</b> <code>' + esc(r.content_id || '') + '</code>\n';
  t += '<b>Tanggal</b> ' + esc(r.date || '') + ' | <b>Format</b> ' + esc(r.format || '') + '\n';
  if (templateId) t += '<b>Template</b> <code>' + esc(templateId) + '</code>\n';
  if (topic) t += '<b>Topik</b> ' + esc(clean(topic)) + '\n';
  const hook = (slides[0] && slides[0].hook) || b.hook || '';
  if (hook) t += '<b>Hook</b> ' + esc(cut(clean(hook), 220)) + '\n';
  t += '<b>Caption</b>\n' + esc(cut(clean(r.ig_caption || ''), 300)) + '\n';
  const fmt = String(b.format || r.format || 'single').toLowerCase();
  if (fmt === 'carousel') { t += '<b>Slide</b> ' + slides.length + '\n'; }
  else if (fmt === 'thread') { t += '<b>Thread</b> ' + thread.length + '\n'; }
  else if (fmt === 'single') { t += '<b>Slide</b> 1\n'; }
  else { t += '<b>Slide</b> ' + slides.length + ' | <b>Thread</b> ' + thread.length + '\n'; }
  if (r.canva_edit_urls) t += '<b>Canva</b>\n' + r.canva_edit_urls + '\n';
  if (r.error) t += '<b>Catatan</b> ' + esc(clean(r.error)) + '\n';
  if (isEdit) { const changed = patchMap[r.content_id] || []; t += '<b>Diubah</b> ' + esc(changed.length ? changed.join(', ') : 'tidak ada') + '\n'; }
  t += '\n<b>Aksi</b>\n';
  t += '<code>/acc ' + esc(r.content_id || '') + '</code>\n';
  t += '<code>/regen ' + esc(r.content_id || '') + ' &lt;instruksi&gt;</code>\n';
  t += 'Semua perintah: /help';
  return { json: { chatId: chatId, text: t } };
});
`;

function ifNode(id, name, pos, left, op, right) {
  return {
    id,
    name,
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: pos,
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
        conditions: [{ id: 'c' + id, leftValue: left, rightValue: right, operator: op }],
        combinator: 'and',
      },
      options: {},
    },
  };
}

const boolIf = (id, name, pos, left) => ifNode(id, name, pos, left, { type: 'boolean', operation: 'true', singleValue: true }, true);

const nodes = [
  { id: 'n_ewt', name: 'Execute Workflow Trigger', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [-40, 0], parameters: { inputSource: 'passthrough' } },
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Briefs', 'Content', 'Guidelines', 'Insights']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_briefs', 'Read Briefs', [620, 0], 'Briefs'),
  L.codeExtract('n_content', 'Read Content', [840, 0], 'Content'),
  L.codeExtract('n_guide', 'Read Guidelines', [1060, 0], 'Guidelines'),
  L.codeExtract('n_ins', 'Read Insights', [1280, 0], 'Insights'),
  L.codeNode('n_pick', 'Pick Targets', [1500, 0], pickTargets),
  boolIf('n_ifdesign', 'Design Only', [1720, 0], '={{ !!$json.design_only }}'),
  boolIf('n_ifregen', 'Is Regen', [1720, 220], '={{ $json.isRegen }}'),
  L.chain('n_patch', 'Patch Editor', [1940, -200], '={{ $json.patchPrompt }}'),
  L.model('n_mp', 'Patch Model', [1940, 0]),
  L.codeNode('n_apply', 'Apply Content Patch', [2160, -200], applyPatch),
  L.codeNode('n_prompts', 'Build Prompts', [1940, 220], buildPrompts),
  L.chain('n_ig', 'Content LLM', [2160, 220], '={{ $json.contentPrompt }}'),
  L.model('n_m1', 'Content Model', [2160, 440]),
  L.codeNode('n_comb', 'Parse Content', [2380, 220], combine),
  L.codeNode('n_autofilldata', 'Build Autofill Data', [2600, 220], buildAutofillData),
  boolIf('n_hasdesign', 'Has Design', [2820, 220], '={{ !$json.skip && String($json.brandTemplateId || \'\') !== \'\' && String($json.design_error || \'\') === \'\' }}'),
  L.canvaNode('n_autofill', 'Canva Autofill', [3040, 120], { resource: 'autofill', operation: 'create', brandTemplateId: '={{ $json.brandTemplateId }}', data: '={{ JSON.stringify($json.data) }}', title: '={{ $json.title }}', pollInterval: 2000, maxWait: 120 }, { onError: 'continueRegularOutput' }),
  L.codeNode('n_final', 'Final Design', [3260, 120], finalDesign),
  L.codeNode('n_nocanva', 'No Canva', [3040, 320], noCanva),
  L.codeNode('n_clean', 'Clean Content', [3480, 220], cleanContent),
  L.gsWrite('n_save', 'Upsert Content', [3700, 220], 'Content', 'appendOrUpdate', 'content_id'),
  L.codeNode('n_tg', 'Build Telegram', [3920, 220], buildTg),
  L.telegram('n_send', 'Send Telegram', [4140, 220]),
];

const connections = {};
connections['Execute Workflow Trigger'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Briefs', type: 'main', index: 0 }]] };
connections['Read Briefs'] = { main: [[{ node: 'Read Content', type: 'main', index: 0 }]] };
connections['Read Content'] = { main: [[{ node: 'Read Guidelines', type: 'main', index: 0 }]] };
connections['Read Guidelines'] = { main: [[{ node: 'Read Insights', type: 'main', index: 0 }]] };
connections['Read Insights'] = { main: [[{ node: 'Pick Targets', type: 'main', index: 0 }]] };
connections['Pick Targets'] = { main: [[{ node: 'Design Only', type: 'main', index: 0 }]] };
connections['Design Only'] = { main: [[{ node: 'Build Autofill Data', type: 'main', index: 0 }], [{ node: 'Is Regen', type: 'main', index: 0 }]] };
connections['Is Regen'] = { main: [[{ node: 'Patch Editor', type: 'main', index: 0 }], [{ node: 'Build Prompts', type: 'main', index: 0 }]] };
connections['Patch Model'] = { ai_languageModel: [[{ node: 'Patch Editor', type: 'ai_languageModel', index: 0 }]] };
connections['Patch Editor'] = { main: [[{ node: 'Apply Content Patch', type: 'main', index: 0 }]] };
connections['Apply Content Patch'] = { main: [[{ node: 'Build Autofill Data', type: 'main', index: 0 }]] };
connections['Build Prompts'] = { main: [[{ node: 'Content LLM', type: 'main', index: 0 }]] };
connections['Content Model'] = { ai_languageModel: [[{ node: 'Content LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Content LLM'] = { main: [[{ node: 'Parse Content', type: 'main', index: 0 }]] };
connections['Parse Content'] = { main: [[{ node: 'Build Autofill Data', type: 'main', index: 0 }]] };
connections['Build Autofill Data'] = { main: [[{ node: 'Has Design', type: 'main', index: 0 }]] };
connections['Has Design'] = { main: [[{ node: 'Canva Autofill', type: 'main', index: 0 }], [{ node: 'No Canva', type: 'main', index: 0 }]] };
connections['Canva Autofill'] = { main: [[{ node: 'Final Design', type: 'main', index: 0 }]] };
connections['Final Design'] = { main: [[{ node: 'Clean Content', type: 'main', index: 0 }]] };
connections['No Canva'] = { main: [[{ node: 'Clean Content', type: 'main', index: 0 }]] };
connections['Clean Content'] = { main: [[{ node: 'Upsert Content', type: 'main', index: 0 }]] };
connections['Upsert Content'] = { main: [[{ node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('04-content-generator.json', {
  name: '04 - Content Generator',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 04-content-generator');
