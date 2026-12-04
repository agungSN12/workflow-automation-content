const L = require('./lib');

const pickTargets = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const briefs = $('Read Briefs').all().map(function(i){ return i.json; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "const guides = $('Read Guidelines').all().map(function(i){ return i.json; });",
  "const insights = $('Read Insights').all().map(function(i){ return i.json; }).slice(-5);",
  "const latest = {};",
  "guides.forEach(function(g){ var p = g.platform; var v = Number(g.version) || 1; if (!latest[p] || v > latest[p].version) latest[p] = { platform: p, version: v, max_chars: g.max_chars, hook_rules: g.hook_rules, structure: g.structure, caption_style: g.caption_style, hashtag_rules: g.hashtag_rules, cta_rules: g.cta_rules, visual_rules: g.visual_rules }; });",
  "let trig = {};",
  "try { trig = $('Execute Workflow Trigger').first().json || {}; } catch (e) { trig = {}; }",
  "function parseJson(v, fb){ try { const o = JSON.parse(v); return o == null ? fb : o; } catch (e) { return fb; } }",
  "function wib(){ return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function ymd(d){ return d.toISOString().slice(0, 10); }",
  "const todayStr = ymd(wib());",
  "const instruction = String(trig.instruction || '');",
  "const isRegen = !!trig.content_id && !!instruction.trim();",
  "function contentFor(b){ return contents.find(function(c){ return String(c.idea_id) === String(b.idea_id); }) || contents.find(function(c){ return String(c.content_id) === String('CNT-' + (b.brief_id || '')); }) || null; }",
  "let chosen = [];",
  "if (Array.isArray(trig.brief_ids) && trig.brief_ids.length) {",
  "  trig.brief_ids.forEach(function(id){ const b = briefs.find(function(x){ return String(x.brief_id) === String(id); }); if (b) chosen.push(b); });",
  "} else if (trig.brief_id) {",
  "  const b = briefs.find(function(x){ return String(x.brief_id) === String(trig.brief_id); }); if (b) chosen.push(b);",
  "} else if (trig.content_id) {",
  "  const c = contents.find(function(x){ return String(x.content_id) === String(trig.content_id); });",
  "  const b = c ? (briefs.find(function(x){ return String(x.idea_id) === String(c.idea_id); }) || briefs.find(function(x){ return String(x.date) === String(c.date); })) : null;",
  "  if (b) chosen.push(b);",
  "} else {",
  "  chosen = briefs.filter(function(b){ return b.status === 'approved'; });",
  "}",
  "const seen = {};",
  "chosen = chosen.filter(function(b){ if (seen[b.brief_id]) return false; seen[b.brief_id] = true; return true; });",
  "if (!chosen.length) { return []; }",
  "if (chosen.length > 1) chosen = chosen.slice(0, 1);",
  "const chatId = String(trig.chatId || cfg.telegram_chat_id || '');",
  "const carouselSlides = Number(cfg.carousel_slides) || 5;",
  "return chosen.map(function(b){",
  "  let brief = {}; try { brief = JSON.parse(b.brief_json || '{}'); } catch (e) { brief = {}; }",
  "  const ex = contentFor(b) || (trig.content_id ? contents.find(function(x){ return String(x.content_id) === String(trig.content_id); }) : null);",
  "  const contentId = (ex && ex.content_id) || ('CNT-' + (b.brief_id || b.idea_id));",
  "  let fmt = String(brief.format || b.format || 'single').toLowerCase();",
  "  if (['single','carousel','thread'].indexOf(fmt) < 0) fmt = 'single';",
  "  const platforms = fmt === 'thread' ? 'threads' : 'instagram';",
  "  const contentPlatform = platforms;",
  "  const current = { ig_caption: String((ex && ex.ig_caption) || ''), slides: parseJson(ex && ex.ig_slides_json, []), thread: parseJson(ex && ex.threads_json, []) };",
  "  const thGuide = (latest.threads && Object.keys(latest.threads).length) ? latest.threads : { max_chars: 500, hook_rules: 'Post pertama harus opini/pertanyaan tajam', structure: 'Thread 3-6 post, tiap post 1 ide, gunakan penomoran 1/ 2/ 3/', caption_style: 'Gaya conversational, tanpa hashtag berlebihan', hashtag_rules: '0-2 hashtag, prioritaskan discoverability', cta_rules: 'CTA ajak balas pendapat', visual_rules: 'Teks saja atau 1 gambar pendukung' };",
  "  const basePrompt = [",
  "    'Kamu content writer senior untuk brand berikut.',",
  "    'BRAND: ' + JSON.stringify({ brand_name: cfg.brand_name, niche: cfg.niche, audience: cfg.audience, tone: cfg.tone, offer: cfg.offer, cta_link: cfg.cta_link }),",
  "    'TOPIK: ' + b.topic,",
  "    'ANGLE: ' + (b.angle || brief.angle || ''),",
  "    'BRIEF: ' + JSON.stringify(brief),",
  "    'INSIGHTS TERAKHIR: ' + JSON.stringify(insights),",
  "    'Teks polos, bahasa natural, tanpa emoji, tanpa *, _, backtick, ~, heading #. Boleh hashtag. Hindari tanda seru berlebihan.'",
  "  ].join('\\n');",
  "  const patchPrompt = [",
  "    'Kamu editor data content JSON. JANGAN menulis ulang seluruh data.',",
  "    'DATA SAAT INI:',",
  "    JSON.stringify(current),",
  "    '',",
  "    'INSTRUKSI ADMIN:',",
  "    (instruction || '(tidak ada)'),",
  "    '',",
  "    'Aturan:',",
  "    '- Ubah HANYA bagian yang diminta instruksi. Field lain WAJIB tetap sama.',",
  "    '- Balas HANYA JSON object patch berisi field yang berubah. Key harus sama dengan DATA.',",
  "    '- Field yang boleh: ' + (contentPlatform === 'threads' ? 'thread' : 'ig_caption, slides') + '.',",
  "    '- HOOK pada content = slides[0].text. Jika instruksi minta ganti hook, ubah slides[0].text saja.',",
  "    '- Untuk array slides/thread, kirim array lengkap hasil edit.',",
  "    '- Tanpa penjelasan, tanpa markdown. Jika tidak ada perubahan, balas {}.'",
  "  ].join('\\n');",
  "  return { json: { content_id: contentId, date: (ex && ex.date) || todayStr, idea_id: b.idea_id, brief_id: b.brief_id, topic: b.topic, angle: b.angle, format: fmt, platforms: platforms, contentPlatform: contentPlatform, brief: brief, existing: ex || null, current: current, cfg: cfg, igGuide: latest.instagram || {}, thGuide: thGuide, insights: insights, instruction: instruction, isRegen: isRegen, basePrompt: basePrompt, patchPrompt: patchPrompt, slideCount: fmt === 'carousel' ? carouselSlides : 1, chatId: chatId } };",
  "});",
].join('\n');

const buildPrompts = [
  "const targets = $('Pick Targets').all().map(function(i){ return i.json; });",
  "return targets.map(function(t){",
  "  const common = t.basePrompt;",
  "  const platform = t.contentPlatform || 'instagram';",
  "  let prompt;",
  "  if (platform === 'threads') {",
  "    const g = t.thGuide || {};",
  "    const count = Math.max(1, Number(t.brief && t.brief.thread_count) || 4);",
  "    prompt = [common,'', 'PLATFORM: Threads', 'FORMAT: thread', 'GUIDELINE THREADS: ' + JSON.stringify(g), 'Jumlah post: ' + count + ' post.', 'Tiap post maksimal ' + (Number(g.max_chars) || 500) + ' karakter, satu ide per post.', 'Gaya conversational, hook tajam di post pertama, penomoran 1/ 2/ 3/, hashtag maksimal 2.', 'Balas HANYA JSON array string, tanpa penjelasan, tanpa markdown. Contoh: 1/ ... , 2/ ...'].join('\\n');",
  "  } else {",
  "    const g = t.igGuide || {};",
  "    prompt = [common,'', 'PLATFORM: Instagram', 'FORMAT: ' + String(t.format || 'single'), 'GUIDELINE INSTAGRAM: ' + JSON.stringify(g), 'Tulis caption Instagram dan ' + t.slideCount + ' slide.', 'Caption maksimal ' + (Number(g.max_chars) || 2200) + ' karakter, hook kuat di baris pertama.', 'Tiap slide maksimal 12 kata / 90 karakter, satu ide per slide. Detail panjang taruh di caption.', 'Field visual maksimal 1 kalimat, jelaskan komposisi/warna saja; tanpa mockup/ikon berlebihan.', 'Balas HANYA JSON valid: object dengan caption dan array slides berisi slide, text, visual.'].join('\\n');",
  "  }",
  "  return { json: Object.assign({}, t, { contentPrompt: prompt }) };",
  "});",
].join('\n');

const combine = [
  "function parseJson(text, fallback) { let s = String(text || '').trim(); s = s.replace(/^```(?:json)?/i, '').replace(/```$/,'').trim(); try { return JSON.parse(s); } catch (e) {} const o = s.match(/\\{[\\s\\S]*\\}/); if (o) { try { return JSON.parse(o[0]); } catch (e) {} } const a = s.match(/\\[[\\s\\S]*\\]/); if (a) { try { return JSON.parse(a[0]); } catch (e) {} } return fallback; }",
  "const targets = $('Pick Targets').all().map(function(i){ return i.json; });",
  "const outs = $input.all();",
  L.CLEAN,
  "const ts = new Date().toISOString();",
  "return targets.map(function(t, i){",
  "  const o = outs[i] || {};",
  "  const raw = String((o.json && o.json.text) || '');",
  "  const platform = t.contentPlatform || 'instagram';",
  "  let igCaption = '';",
  "  let slides = [];",
  "  let thread = [];",
  "  if (platform === 'threads') {",
  "    const parsed = parseJson(raw, []);",
  "    const arr = Array.isArray(parsed) ? parsed : ((parsed && Array.isArray(parsed.posts)) ? parsed.posts : []);",
  "    thread = (arr.length ? arr : [t.brief.hook || t.topic || '']).map(function(x){ return clean(typeof x === 'string' ? x : (x && x.text) || ''); });",
  "  } else {",
  "    const ig = parseJson(raw, {});",
  "    const igObj = Array.isArray(ig) ? { slides: ig } : (ig || {});",
  "    slides = (Array.isArray(igObj.slides) && igObj.slides.length ? igObj.slides : [{ slide: 1, text: t.brief.hook || t.topic || '', visual: t.brief.visual_direction || '' }]).map(function(x){ return { slide: Number(x.slide) || 0, text: clean(x.text), visual: clean(x.visual) }; });",
  "    const target = Math.max(Number(t.slideCount) || 1, 1);",
  "    for (let k = slides.length; k < target; k++) { const kp = (t.brief.key_points||[]); slides.push({ slide: k + 1, text: clean(k === 0 ? (t.brief.hook || t.topic || '') : (kp[(k - 1) % Math.max(1, kp.length)] || t.topic || '')), visual: '' }); }",
  "    slides = slides.slice(0, target).map(function(s, idx){ return { slide: idx + 1, text: s.text, visual: s.visual }; });",
  "    igCaption = clean(igObj.caption || t.brief.hook || (slides[0] && slides[0].text) || '');",
  "  }",
  "  const ex = t.existing || {};",
  "  return { json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format: t.format, platforms: t.platforms, brief_json: JSON.stringify(t.brief), ig_caption: igCaption, ig_slides_json: JSON.stringify(slides), threads_json: JSON.stringify(thread), canva_design_ids: ex.canva_design_ids || '', canva_edit_urls: ex.canva_edit_urls || '', canva_template_id: ex.canva_template_id || '', media_json: '', status: 'pending_approval', prev_status: ex.status || '', approved_at: '', postiz_post_ids: '', postiz_group_id: '', posted_at: '', error: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: ex.created_at || ts, updated_at: ts, slides: slides, thread: thread, cfg: t.cfg, chatId: t.chatId, canvaTitle: 'IG ' + t.date + ' - ' + String(t.topic || 'content').slice(0, 60), _changed: [] } };",
  "});",
].join('\n');

const applyPatch = [
  "function parseJson(text, fallback){ let s = String(text||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim(); try { return JSON.parse(s); } catch(e) {} const m = s.match(/\\{[\\s\\S]*\\}/); if (m) { try { return JSON.parse(m[0]); } catch(e) {} } return fallback; }",
  "const targets = $('Pick Targets').all().map(function(i){ return i.json; });",
  "const outs = $input.all();",
  L.CLEAN,
  "const ts = new Date().toISOString();",
  "return outs.map(function(o, i){",
  "  const t = targets[i] || targets[0] || {};",
  "  const ex = t.existing || {};",
  "  const platform = t.contentPlatform || 'instagram';",
  "  const base = { ig_caption: String((t.current && t.current.ig_caption) || ''), slides: Array.isArray(t.current && t.current.slides) ? t.current.slides.slice() : [], thread: Array.isArray(t.current && t.current.thread) ? t.current.thread.slice() : [] };",
  "  const patch = parseJson(o.json.text, {}) || {};",
  "  const changed = [];",
  "  if (platform === 'threads') {",
  "    if (Array.isArray(patch.thread)) { base.thread = patch.thread.map(function(x){ return clean(typeof x === 'string' ? x : (x && x.text) || ''); }); changed.push('thread'); }",
  "    base.ig_caption = '';",
  "    base.slides = [];",
  "  } else {",
  "    if (patch.ig_caption !== undefined && typeof patch.ig_caption === 'string' && patch.ig_caption !== base.ig_caption) { base.ig_caption = clean(patch.ig_caption); changed.push('ig_caption'); }",
  "    if (Array.isArray(patch.slides)) { base.slides = patch.slides.map(function(s, idx){ return { slide: Number(s.slide) || (idx + 1), text: clean(s.text), visual: clean(s.visual) }; }); changed.push('slides'); }",
  "    base.thread = [];",
  "  }",
  "  const caption = clean(base.ig_caption || (base.slides[0] && base.slides[0].text) || '');",
  "  return { json: { content_id: t.content_id, date: t.date, idea_id: t.idea_id, topic: t.topic, angle: t.angle, format: t.format, platforms: t.platforms, brief_json: JSON.stringify(t.brief || {}), ig_caption: caption, ig_slides_json: JSON.stringify(base.slides), threads_json: JSON.stringify(base.thread), canva_design_ids: ex.canva_design_ids || '', canva_edit_urls: ex.canva_edit_urls || '', canva_template_id: ex.canva_template_id || '', media_json: '', status: 'pending_approval', prev_status: ex.status || '', approved_at: '', postiz_post_ids: '', postiz_group_id: '', posted_at: '', error: '', deleted_at: '', delete_reason: '', restored_at: '', created_at: ex.created_at || ts, updated_at: ts, slides: base.slides, thread: base.thread, cfg: t.cfg, chatId: t.chatId, canvaTitle: 'IG ' + t.date + ' - ' + String(t.topic || 'content').slice(0, 60), _changed: changed } };",
  "});",
].join('\n');

const buildDesignPrompt = `
const base = $json || {};
const cfg = base.cfg || {};
const fmt = String(base.format || 'single').toLowerCase();
let brief = {};
try { brief = JSON.parse(base.brief_json || '{}'); } catch (e) { brief = {}; }
let slides = [];
try { slides = JSON.parse(base.ig_slides_json || '[]'); } catch (e) { slides = []; }
if (!Array.isArray(slides)) slides = [];
const kp = Array.isArray(brief.key_points) ? brief.key_points : [];
const carouselN = Math.max(1, Number(cfg.carousel_slides) || 5);
const n = fmt === 'carousel' ? Math.max(1, slides.length || carouselN) : 1;
const skip = fmt === 'thread' || String(cfg.canva_enabled || 'true').toLowerCase() === 'false';
if (skip) {
  return [{ json: Object.assign({}, base, { skip: true, designPrompt: '', slideCount: 0, design_error: '' }) }];
}
const slideText = [];
for (let i = 0; i < n; i++) {
  const s = slides[i] || {};
  let text = String(s.text || '').trim();
  if (!text) {
    if (i === 0) text = String(brief.hook || base.ig_caption || base.topic || '').trim();
    else text = String(kp[(i - 1) % Math.max(1, kp.length)] || base.topic || '').trim();
  }
  slideText.push('SLIDE ' + (i + 1) + ': ' + text);
}
const brand = {
  brand_name: cfg.brand_name || '',
  niche: cfg.niche || '',
  audience: cfg.audience || '',
  tone: cfg.tone || '',
  offer: cfg.offer || '',
  ig_handle: cfg.ig_handle || '',
  brand_colors: cfg.brand_colors || '#005A9C',
  brand_fonts: cfg.brand_fonts || 'Poppins',
  design_rules: cfg.design_rules || '',
  negative_prompt: cfg.negative_prompt || ''
};
const structure = fmt === 'carousel'
  ? 'Buat ' + n + ' halaman. Halaman 1 cover/hook. Halaman terakhir CTA. Halaman tengah berisi tips/poin dari brief. Jika poin lebih banyak dari halaman tengah, gabungkan 2 poin per halaman; jika lebih sedikit, beri satu poin per halaman dan tambahkan panel catatan/quote yang relevan.'
  : 'Buat 1 halaman Instagram feed yang memuat hook, ringkasan poin utama, dan CTA dalam komposisi yang rapi.';
const prompt = [
  'Kamu adalah art director senior untuk brand berikut.',
  'BRAND: ' + JSON.stringify(brand),
  'TOPIK: ' + String(base.topic || ''),
  'ANGLE: ' + String(base.angle || brief.angle || ''),
  'HOOK: ' + String(brief.hook || ''),
  'KEY POINTS: ' + JSON.stringify(kp),
  'CTA: ' + String(brief.cta || ''),
  'CAPTION: ' + String(base.ig_caption || ''),
  '',
  'TEKS SLIDE (gunakan sebagai acuan utama, jangan mengarang klaim baru):',
  slideText.join('\\n'),
  '',
  'FORMAT: ' + fmt,
  'STRUCTURE: ' + structure,
  '',
  'KANVAS: 1080x1350 px (4:5). Setiap halaman adalah satu section halaman penuh.',
  'BATAS FONT: cover maksimal 76px; CTA maksimal 72px; judul tips maksimal 56px; body maksimal 30px; label maksimal 24px.',
  'Gunakan <br> manual di headline. Jangan biarkan teks melewati x=984px.',
  'SAFE ZONE LOGO: kiri-atas, area x=48..280, y=32..240. Jangan taruh teks/penting di sana.',
  'SAFE ZONE CP: kanan-bawah, area x=764..1032, y=1140..1326. Jangan taruh teks/penting di sana.',
  'LOGO DAN CP AKAN DITEMPEL OTOMATIS OLEH SISTEM. Jangan menggambar logo/CP sendiri.',
  '',
  'GAYA:',
  '- Editorial, bold, modern, hierarki tipografi kuat, whitespace lega, kontras tinggi.',
  '- Gunakan brand colors sebagai palet utama. Boleh menurunkan tint/shade netral (putih, cream, navy) untuk keterbacaan.',
  '- Font: ' + String(cfg.brand_fonts || 'Poppins') + '. Gunakan weight 400/600/700.',
  '- Setiap halaman harus punya komposisi berbeda tetapi sistem visual yang konsisten (palet, font, grid, gaya nomor halaman).',
  '',
  'ATURAN TEKNIS (WAJIB):',
  '- Output hanya JSON valid, tanpa markdown, tanpa penjelasan.',
  '- Setiap item slides punya: label, html, logo_bg_color, cp_bg_color.',
  '- html adalah fragmen HTML untuk area konten, BUKAN dokumen penuh. Jangan sertakan <html>, <body>, <head>, <section data-document-role>, logo, atau CP.',
  '- Root fragmen harus <div style="position:absolute;left:0;top:0;width:1080px;height:1350px;overflow:hidden;">.',
  '- Gunakan inline style untuk semua elemen. Jangan memakai <style> block.',
  '- Hanya warna solid. Jangan memakai gradient, shadow, filter, blend mode, pseudo-element, border CSS, transform, animasi, JavaScript, iframe, atau resource eksternal.',
  '- Garis dibuat dari div dengan background solid, bukan border.',
  '- Jangan memakai gambar/foto. Gunakan tipografi dan shape CSS.',
  '- Tidak ada teks lebih kecil dari 20px. Pastikan teks tidak overflow.',
  '- logo_bg_color dan cp_bg_color adalah warna hex background tepat di area logo/CP pada halaman itu.',
  '',
  'LARANGAN: ' + String(cfg.negative_prompt || ''),
  '',
  'CONTOH OUTPUT:',
  '{"slides":[{"label":"Slide 1 - Cover","html":"<div style=\\"position:absolute;left:0;top:0;width:1080px;height:1350px;overflow:hidden;background:#F7F3EA;\\">...</div>","logo_bg_color":"#F7F3EA","cp_bg_color":"#F7F3EA"}]}'
].join('\\n');
return [{ json: Object.assign({}, base, { skip: false, designPrompt: prompt, slideCount: n, design_error: '' }) }];
`;

const parseDesign = `
function parseJson(text, fallback) {
  let s = String(text || '').trim();
  s = s.replace(/^\`\`\`(?:json)?/i, '').replace(/\`\`\`$/, '').trim();
  try { return JSON.parse(s); } catch (e) {}
  const o = s.match(/\\{[\\s\\S]*\\}/);
  if (o) { try { return JSON.parse(o[0]); } catch (e) {} }
  return fallback;
}
function sanitizeHtml(html) {
  let h = String(html || '');
  h = h.replace(/<script[\\s\\S]*?<\\/script>/gi, '');
  h = h.replace(/<iframe[\\s\\S]*?<\\/iframe>/gi, '');
  h = h.replace(/<object[\\s\\S]*?<\\/object>/gi, '');
  h = h.replace(/<embed[^>]*>/gi, '');
  h = h.replace(/\\son[a-z]+\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)/gi, '');
  h = h.replace(/javascript\\s*:/gi, '');
  h = h.replace(/<img[^>]*src\\s*=\\s*["'](?!data:)[^"']*["'][^>]*>/gi, '');
  h = h.replace(/<link[^>]*>/gi, '');
  return h;
}
const base = ($('Build Design Prompt').first().json) || {};
const cfg = base.cfg || {};
const raw = String(($input.first().json || {}).text || '');
const parsed = parseJson(raw, {});
let slides = Array.isArray(parsed.slides) ? parsed.slides : (Array.isArray(parsed) ? parsed : []);
const expected = Number(base.slideCount) || (String(base.format || '').toLowerCase() === 'carousel' ? Math.max(1, Number(cfg.carousel_slides) || 5) : 1);
if (!slides.length) {
  return [{ json: Object.assign({}, base, { slides: [], slideCount: expected, design_error: 'Design LLM tidak mengembalikan slides valid' }) }];
}
slides = slides.map(function(s, i){
  return {
    label: String((s && s.label) || ('Slide ' + (i + 1))),
    html: sanitizeHtml(s && s.html),
    logo_bg_color: String((s && s.logo_bg_color) || '#F3EDE3'),
    cp_bg_color: String((s && s.cp_bg_color) || '#F3EDE3')
  };
}).filter(function(s){ return s.html && s.html.length > 40; });
if (slides.length !== expected) {
  return [{ json: Object.assign({}, base, { slides: slides, slideCount: slides.length, design_error: 'Jumlah slide tidak sesuai: ' + slides.length + '/' + expected }) }];
}
return [{ json: Object.assign({}, base, { slides: slides, slideCount: slides.length, design_error: '' }) }];
`;

const composeHtml = `
function normHex(v) { let s = String(v || '').trim(); if (!/^#[0-9a-f]{6}$/i.test(s)) s = '#F3EDE3'; return s; }
function rgb(hex) { const h = normHex(hex).slice(1); return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)]; }
function lin(c) { c = c / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function lum(hex) { const c = rgb(hex); return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
function contrast(a, b) { const l1 = lum(a), l2 = lum(b); const hi = Math.max(l1,l2), lo = Math.min(l1,l2); return (hi + 0.05) / (lo + 0.05); }
function pickPlate(assetColor, bgColor) {
  const a = normHex(assetColor), b = normHex(bgColor);
  if (contrast(a, b) >= 3) return null;
  const candidates = ['#F7F3EA', '#0B1F33', '#FFFFFF', '#005A9C', '#E4D6C3'];
  let best = null, bestScore = -1;
  candidates.forEach(function(c){
    const ca = contrast(a, c), cb = contrast(c, b);
    const ok = ca >= 4.5 && cb >= 3;
    const score = Math.min(ca, cb);
    if (ok && score > bestScore) { best = { color: c, warning: '' }; bestScore = score; }
    if (!best && score > bestScore) { best = { color: c, warning: 'kontras plate di bawah target' }; bestScore = score; }
  });
  return best;
}
function escAttr(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
const base = ($('Parse Design').first().json) || {};
const cfg = base.cfg || {};
const logoB64 = ($('Logo Base64').first().json || {}).logoBase64 || '';
const cpB64 = ($('CP Base64').first().json || {}).cpBase64 || '';
if (!logoB64 || !cpB64) {
  return [{ json: Object.assign({}, base, { design_error: 'Logo/CP tidak berhasil diambil dari R2' }) }];
}
const logoUri = 'data:image/png;base64,' + logoB64;
const cpUri = 'data:image/png;base64,' + cpB64;
const logoAsset = cfg.logo_asset_color || '#005A9C';
const cpAsset = cfg.cp_asset_color || '#0B1F33';
const slides = Array.isArray(base.slides) ? base.slides : [];
const warnings = [];
const pages = slides.map(function(s, i){
  const logoPlate = pickPlate(logoAsset, s.logo_bg_color);
  const cpPlate = pickPlate(cpAsset, s.cp_bg_color);
  if (logoPlate && logoPlate.warning) warnings.push('slide ' + (i+1) + ' logo: ' + logoPlate.warning);
  if (cpPlate && cpPlate.warning) warnings.push('slide ' + (i+1) + ' cp: ' + cpPlate.warning);
  const logoPlateHtml = logoPlate ? '<div class="brand-plate" style="left:58px;top:42px;width:188px;height:188px;background:' + logoPlate.color + ';"></div>' : '';
  const cpPlateHtml = cpPlate ? '<div class="brand-plate" style="right:56px;bottom:32px;width:252px;height:148px;background:' + cpPlate.color + ';"></div>' : '';
  return '<section class="page" data-document-role="page" data-label="' + escAttr(s.label) + '">' +
    '<div class="slide-content">' + String(s.html || '') + '</div>' +
    logoPlateHtml +
    '<img class="brand-logo" src="' + logoUri + '" alt="logo">' +
    cpPlateHtml +
    '<img class="brand-cp" src="' + cpUri + '" alt="cp">' +
    '</section>';
}).join('\\n');
const html = '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><style>' +
  '*{box-sizing:border-box;margin:0;padding:0}' +
  'body{margin:0;background:#d9d9d9}' +
  'section.page{position:relative;width:1080px;height:1350px;overflow:hidden;font-family:Poppins,Arial,sans-serif;page-break-after:always}' +
  'section.page:last-child{page-break-after:auto}' +
  '.slide-content{position:absolute;left:0;top:0;width:1080px;height:1350px;overflow:hidden}' +
  '.brand-logo{position:absolute;left:72px;top:56px;width:160px;height:160px;z-index:9999}' +
  '.brand-cp{position:absolute;right:72px;bottom:48px;width:220px;height:116px;z-index:9999}' +
  '.brand-plate{position:absolute;z-index:9998;border-radius:18px}' +
  '</style></head><body>' + pages + '</body></html>';
const token = String(base.content_id || 'run').replace(/[^A-Za-z0-9_-]/g, '') + '-' + Math.random().toString(16).slice(2, 8);
const baseUrl = String(cfg.design_asset_base_url || 'https://n8n.sukajadisumedang.site/webhook/wf04-asset');
const assetUrl = baseUrl + '?id=' + encodeURIComponent(token);
const filePath = '/home/node/.n8n-files/wf04-' + token + '.html';
const canvaTitle = String(base.canvaTitle || ('IG ' + base.date + ' - ' + base.topic)).slice(0, 50);
return [{ json: Object.assign({}, base, { html: html, token: token, assetUrl: assetUrl, filePath: filePath, canvaTitle: canvaTitle, page_count: slides.length, folderId: String((cfg.canva_folder_id || '')), plate_warnings: warnings, design_error: '' }) }];
`;

const finalDesign = `
const base = ($('Compose HTML').first().json) || {};
const j = $input.first().json || {};
const job = j.job || j;
const designs = (job && job.result && Array.isArray(job.result.designs)) ? job.result.designs : [];
const d = designs[0] || {};
let error = '';
if (!d.id) {
  const e = (job && job.error) || j.error || {};
  error = 'Canva import gagal: ' + String(e.code || e.message || JSON.stringify(j).slice(0, 300));
}
return [{ json: Object.assign({}, base, {
  canva_design_ids: d.id || '',
  canva_edit_urls: (d.urls && d.urls.edit_url) || '',
  canva_page_count: d.page_count || 0,
  error: error
}) }];
`;

const noCanva = `
const base = ($('Build Design Prompt').first().json) || {};
const err = String(($json && $json.design_error) || '');
return [{ json: Object.assign({}, base, { canva_design_ids: '', canva_edit_urls: '', error: err }) }];
`;


const cleanContent = [
  "const allowed = ['content_id','date','idea_id','format','platforms','brief_json','ig_caption','ig_slides_json','threads_json','canva_design_ids','canva_edit_urls','canva_template_id','media_json','status','prev_status','approved_at','postiz_post_ids','postiz_group_id','posted_at','error','deleted_at','delete_reason','restored_at','created_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const buildTg = [
  "const rows = $('Clean Content').all().map(function(i){ return i.json; });",
  "const t0 = $('Pick Targets').first().json || {};",
  "const cfg = t0.cfg || {};",
  "const chatId = t0.chatId || cfg.telegram_chat_id || '';",
  "let patchMap = {};",
  "try { $('Apply Content Patch').all().forEach(function(i){ patchMap[i.json.content_id] = i.json._changed || []; }); } catch (e) {}",
  L.CLEAN,
  "return rows.map(function(r){",
  "  let slides = []; let thread = [];",
  "  try { slides = JSON.parse(r.ig_slides_json || '[]'); } catch (e) {}",
  "  try { thread = JSON.parse(r.threads_json || '[]'); } catch (e) {}",
  "  let b = {}; try { b = JSON.parse(r.brief_json || '{}'); } catch (e) { b = {}; }",
  "  const isEdit = !!t0.isRegen;",
  "  let t = isEdit ? '<b>CONTENT DIEDIT</b>' : '<b>CONTENT SIAP REVIEW</b>';",
  "  t += '\\n';",
  "  t += '<b>ID</b> <code>' + esc(r.content_id || '') + '</code>\\n';",
  "  t += '<b>Tanggal</b> ' + esc(r.date || '') + ' | <b>Format</b> ' + esc(r.format || '') + '\\n';",
  "  if (t0.topic) t += '<b>Topik</b> ' + esc(clean(t0.topic)) + '\\n';",
  "  if (b.hook) t += '<b>Hook</b> ' + esc(clean(b.hook)) + '\\n';",
  "  t += '<b>Caption</b>\\n' + esc(cut(clean(r.ig_caption || ''), 300)) + '\\n';",
  "  const fmt = String(b.format || r.format || 'single').toLowerCase();",
  "  if (fmt === 'carousel') { t += '<b>Slide</b> ' + slides.length + '\\n'; }",
  "  else if (fmt === 'thread') { t += '<b>Thread</b> ' + thread.length + '\\n'; }",
  "  else if (fmt === 'single') { t += '<b>Slide</b> 1\\n'; }",
  "  else { t += '<b>Slide</b> ' + slides.length + ' | <b>Thread</b> ' + thread.length + '\\n'; }",
  "  if (r.canva_edit_urls) t += '<b>Canva</b>\\n' + r.canva_edit_urls + '\\n';",
  "  if (r.error) t += '<b>Catatan</b> ' + esc(clean(r.error)) + '\\n';",
  "  if (isEdit) { const changed = patchMap[r.content_id] || []; t += '<b>Diubah</b> ' + esc(changed.length ? changed.join(', ') : 'tidak ada') + '\\n'; }",
  "  t += '\\n<b>Aksi</b>\\n';",
  "  t += '<code>/acc ' + esc(r.content_id || '') + '</code>\\n';",
  "  t += '<code>/regen ' + esc(r.content_id || '') + ' &lt;instruksi&gt;</code>\\n';",
  "  t += 'Semua perintah: /help';",
  "  return { json: { chatId: chatId, text: t } };",
  "});",
].join('\n');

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
  boolIf('n_ifregen', 'Is Regen', [1720, 0], '={{ $json.isRegen }}'),
  L.chain('n_patch', 'Patch Editor', [1940, -200], '={{ $json.patchPrompt }}'),
  L.model('n_mp', 'Patch Model', [1940, 0]),
  L.codeNode('n_apply', 'Apply Content Patch', [2160, -200], applyPatch),
  L.codeNode('n_prompts', 'Build Prompts', [1940, 220], buildPrompts),
  L.chain('n_ig', 'Content LLM', [2160, 220], '={{ $json.contentPrompt }}'),
  L.model('n_m1', 'Content Model', [2160, 440]),
  L.codeNode('n_comb', 'Parse Content', [2380, 220], combine),
  L.codeNode('n_dprompt', 'Build Design Prompt', [2600, 220], buildDesignPrompt),
  boolIf('n_hasdesign', 'Has Design', [2820, 220], '={{ !$json.skip && !$json.design_error && String($json.designPrompt || "") !== "" }}'),
  L.chain('n_design', 'Design LLM', [3040, 120], '={{ $json.designPrompt }}'),
  L.openRouterModel('n_dmodel', 'Design Model', [3040, 340], 'anthropic/claude-haiku-5.5', { maxTokens: 16000, temperature: 0.6 }),
  L.codeNode('n_parsed', 'Parse Design', [3260, 120], parseDesign),
  boolIf('n_hasparsed', 'Has Parsed Design', [3480, 120], '={{ !$json.skip && !$json.design_error && Array.isArray($json.slides) && $json.slides.length > 0 }}'),
  L.httpFile('n_logo', 'Fetch Logo', [3700, 20], '={{ $(\'Parse Design\').first().json.cfg.brand_logo_url }}'),
  L.binaryToJson('n_logo64', 'Logo Base64', [3920, 20], 'logoBase64'),
  L.httpFile('n_cp', 'Fetch CP', [4140, 20], '={{ $(\'Parse Design\').first().json.cfg.brand_cp_image_url }}'),
  L.binaryToJson('n_cp64', 'CP Base64', [4360, 20], 'cpBase64'),
  L.codeNode('n_compose', 'Compose HTML', [4580, 20], composeHtml),
  L.jsonToBinary('n_tobin', 'To Binary HTML', [4800, 20], 'html', 'data'),
  L.writeFile('n_write', 'Write HTML', [5020, 20], '={{ $json.filePath }}', 'data'),
  L.codeNode('n_asset', 'Build Asset URL', [5240, 20], 'const base = ($(\'Compose HTML\').first().json) || {}; return [{ json: Object.assign({}, base) }];'),
  L.canvaNode('n_import', 'Canva URL Import', [5460, 20], { resource: 'designImport', operation: 'createImport', url: '={{ $json.assetUrl }}', title: '={{ $json.canvaTitle }}', pollInterval: 3000, maxWait: 240 }, { onError: 'continueRegularOutput' }),
  L.codeNode('n_final', 'Final Design', [5680, 20], finalDesign),
  L.codeNode('n_nocanva', 'No Canva', [3700, 320], noCanva),
  ifNode('n_ifolder', 'Has Folder', [5900, 80], "={{ (String($json.canva_design_ids || '') !== '' && String($json.folderId || '') !== '') ? '1' : '' }}", { type: 'string', operation: 'notEmpty', singleValue: true }, ''),
  L.canvaNode('n_move', 'Move To Folder', [6120, 0], { resource: 'folder', operation: 'moveItem', itemId: '={{ $json.canva_design_ids }}', toFolderId: '={{ $json.folderId }}' }, { onError: 'continueRegularOutput' }),
  L.codeNode('n_clean', 'Clean Content', [5900, 240], cleanContent),
  L.gsWrite('n_save', 'Upsert Content', [6120, 240], 'Content', 'appendOrUpdate', 'content_id'),
  L.codeNode('n_tg', 'Build Telegram', [6340, 240], buildTg),
  L.telegram('n_send', 'Send Telegram', [6560, 240]),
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
connections['Pick Targets'] = { main: [[{ node: 'Is Regen', type: 'main', index: 0 }]] };
connections['Is Regen'] = { main: [[{ node: 'Patch Editor', type: 'main', index: 0 }], [{ node: 'Build Prompts', type: 'main', index: 0 }]] };
connections['Patch Model'] = { ai_languageModel: [[{ node: 'Patch Editor', type: 'ai_languageModel', index: 0 }]] };
connections['Patch Editor'] = { main: [[{ node: 'Apply Content Patch', type: 'main', index: 0 }]] };
connections['Apply Content Patch'] = { main: [[{ node: 'Build Design Prompt', type: 'main', index: 0 }]] };
connections['Build Prompts'] = { main: [[{ node: 'Content LLM', type: 'main', index: 0 }]] };
connections['Content Model'] = { ai_languageModel: [[{ node: 'Content LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Content LLM'] = { main: [[{ node: 'Parse Content', type: 'main', index: 0 }]] };
connections['Parse Content'] = { main: [[{ node: 'Build Design Prompt', type: 'main', index: 0 }]] };
connections['Build Design Prompt'] = { main: [[{ node: 'Has Design', type: 'main', index: 0 }]] };
connections['Has Design'] = { main: [[{ node: 'Design LLM', type: 'main', index: 0 }], [{ node: 'No Canva', type: 'main', index: 0 }]] };
connections['Design Model'] = { ai_languageModel: [[{ node: 'Design LLM', type: 'ai_languageModel', index: 0 }]] };
connections['Design LLM'] = { main: [[{ node: 'Parse Design', type: 'main', index: 0 }]] };
connections['Parse Design'] = { main: [[{ node: 'Has Parsed Design', type: 'main', index: 0 }]] };
connections['Has Parsed Design'] = { main: [[{ node: 'Fetch Logo', type: 'main', index: 0 }], [{ node: 'No Canva', type: 'main', index: 0 }]] };
connections['Fetch Logo'] = { main: [[{ node: 'Logo Base64', type: 'main', index: 0 }]] };
connections['Logo Base64'] = { main: [[{ node: 'Fetch CP', type: 'main', index: 0 }]] };
connections['Fetch CP'] = { main: [[{ node: 'CP Base64', type: 'main', index: 0 }]] };
connections['CP Base64'] = { main: [[{ node: 'Compose HTML', type: 'main', index: 0 }]] };
connections['Compose HTML'] = { main: [[{ node: 'To Binary HTML', type: 'main', index: 0 }]] };
connections['To Binary HTML'] = { main: [[{ node: 'Write HTML', type: 'main', index: 0 }]] };
connections['Write HTML'] = { main: [[{ node: 'Build Asset URL', type: 'main', index: 0 }]] };
connections['Build Asset URL'] = { main: [[{ node: 'Canva URL Import', type: 'main', index: 0 }]] };
connections['Canva URL Import'] = { main: [[{ node: 'Final Design', type: 'main', index: 0 }]] };
connections['Final Design'] = { main: [[{ node: 'Has Folder', type: 'main', index: 0 }, { node: 'Clean Content', type: 'main', index: 0 }]] };
connections['Has Folder'] = { main: [[{ node: 'Move To Folder', type: 'main', index: 0 }], []] };
connections['No Canva'] = { main: [[{ node: 'Clean Content', type: 'main', index: 0 }]] };
connections['Clean Content'] = { main: [[{ node: 'Upsert Content', type: 'main', index: 0 }]] };
connections['Upsert Content'] = { main: [[{ node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('04b-content-generator-html.json', {
  name: '04b - Content Generator (HTML)',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 04b-content-generator-html');
