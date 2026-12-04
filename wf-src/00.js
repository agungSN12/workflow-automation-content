const L = require('./lib');

const headers = {
  Config: ['key', 'value'],
  Ideas: ['idea_id', 'week', 'day', 'topic', 'angle', 'format_hint', 'platforms', 'hook', 'rationale', 'status', 'prev_status', 'admin_note', 'deleted_at', 'delete_reason', 'restored_at', 'approved_at', 'created_at', 'updated_at'],
  Briefs: ['brief_id', 'week', 'day', 'date', 'idea_id', 'topic', 'angle', 'format', 'platforms', 'brief_json', 'status', 'prev_status', 'approved_at', 'created_at', 'updated_at'],
  Schedule: ['schedule_id', 'week', 'date', 'day', 'idea_id', 'topic', 'angle', 'format_plan', 'platforms', 'post_time_ig', 'post_time_threads', 'status', 'content_id', 'postiz_group_id', 'approved_at', 'publish_at', 'posted_at', 'reminder_sent', 'missed_reason', 'notes', 'created_at', 'updated_at'],
  Guidelines: ['guideline_id', 'platform', 'version', 'active', 'max_chars', 'hook_rules', 'structure', 'caption_style', 'hashtag_rules', 'cta_rules', 'visual_rules', 'notes', 'created_at'],
  Content: ['content_id', 'date', 'idea_id', 'format', 'platforms', 'brief_json', 'ig_caption', 'ig_slides_json', 'threads_json', 'canva_design_ids', 'canva_edit_urls', 'canva_template_id', 'media_json', 'status', 'prev_status', 'approved_at', 'postiz_post_ids', 'postiz_group_id', 'posted_at', 'error', 'deleted_at', 'delete_reason', 'restored_at', 'created_at', 'updated_at'],
  Analytics: ['date', 'platform', 'post_id', 'content_id', 'impressions', 'likes', 'comments', 'shares', 'saves', 'followers', 'engagement_rate', 'raw_json', 'created_at'],
  Insights: ['week', 'summary', 'top_content', 'patterns_json', 'recommendations_json', 'applied', 'created_at'],
};

const configSeed = [
  ['brand_name', 'GANTI_NAMA_BRAND'],
  ['niche', 'GANTI_NICHE'],
  ['audience', 'GANTI_TARGET_AUDIENS'],
  ['tone', 'ramah, santai, edukatif'],
  ['language', 'id'],
  ['offer', 'GANTI_PENAWARAN'],
  ['cta_link', 'GANTI_LINK_CTA'],
  ['ig_handle', '@ganti_ig'],
  ['threads_handle', '@ganti_threads'],
  ['telegram_chat_id', ''],
  ['telegram_admin_id', ''],
  ['postiz_base_url', 'https://GANTI-POSTIZ/api/public/v1'],
  ['postiz_api_configured', 'FALSE'],
  ['canva_api_base', 'https://api.canva.com/rest/v1'],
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
  ['timezone', 'Asia/Jakarta'],
  ['posting_time', '10:00'],
  ['approval_cutoff', '09:45'],
  ['publisher_window', '09:45-10:15'],
  ['manual_post_hours', '06:00-23:00'],
  ['image_style', 'clean, modern, bold typography'],
  ['brand_colors', '#005A9C,#F7F3EA,#111111'],
  ['color_usage', '60% background, 30% teks, 10% aksen'],
  ['brand_fonts', ''],
  ['layout_style', 'clean, modern, bold typography, margin lega, teks besar'],
  ['design_rules', 'Gunakan palet, font, dan layout yang sama di semua slide; konsisten dengan brand.'],
  ['negative_prompt', 'Jangan memakai warna di luar palet brand, jangan menambah teks/angka yang tidak ada di brief, tanpa watermark/logo palsu.'],
  ['hashtag_policy', '3-5 hashtag relevan'],
  ['instagram_integration_id', ''],
  ['threads_integration_id', ''],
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

const now = '2026-01-01T00:00:00.000Z';
const guideSeed = [
  ['GUIDE-IG-v1', 'instagram', 1, 'TRUE', 2200, 'Hook 1 baris pertama harus menahan scroll, pakai angka/pertanyaan', '1 caption + 1 carousel 5-10 slide. Slide 1 hook, slide 2-8 isi, slide terakhir CTA.', 'Caption ringkas, baris pendek, emoji secukupnya, CTA jelas', '3-5 hashtag relevan di akhir caption', 'CTA ajak simpan/share/komen', 'Visual bold, kontras tinggi, teks besar, konsisten brand', 'Baseline guideline Instagram', now],
  ['GUIDE-TH-v1', 'threads', 1, 'TRUE', 500, 'Post pertama harus opini/pertanyaan tajam', 'Thread 3-6 post, tiap post 1 ide, gunakan penomoran 1/ 2/ 3/', 'Gaya conversational, tanpa hashtag berlebihan', '0-2 hashtag, prioritaskan discoverability', 'CTA ajak balas pendapat', 'Teks saja atau 1 gambar pendukung', 'Baseline guideline Threads', now],
];

const createCode = [
  "const title = $json.spreadsheetTitle || 'Content OS';",
  "const titles = ['Config','Ideas','Briefs','Schedule','Guidelines','Content','Analytics','Insights'];",
  "const body = { properties: { title }, sheets: titles.map(function(t,i){ return { properties: { title: t, index: i } }; }) };",
  "return [{ json: { body } }];",
].join('\n');

const extractCode = [
  "const headers = " + JSON.stringify(headers) + ";",
  "const configSeed = " + JSON.stringify(configSeed) + ";",
  "const guideSeed = " + JSON.stringify(guideSeed) + ";",
  "const ss = $json.spreadsheetId;",
  "const url = $json.spreadsheetUrl;",
  "if (!ss) { throw new Error('Gagal membuat spreadsheet: ' + JSON.stringify($json)); }",
  "const data = Object.keys(headers).map(function(t){ return { range: t + '!A1', majorDimension: 'ROWS', values: [headers[t]] }; });",
  "const cfgRange = data.find(function(d){ return d.range === 'Config!A1'; });",
  "configSeed.forEach(function(r){ cfgRange.values.push(r); });",
  "const gRange = data.find(function(d){ return d.range === 'Guidelines!A1'; });",
  "guideSeed.forEach(function(r){ gRange.values.push(r); });",
  "return [{ json: { spreadsheetId: ss, spreadsheetUrl: url, body: { valueInputOption: 'RAW', data: data } } }];",
].join('\n');

const summaryCode = [
  "const id = $('Extract IDs').first().json.spreadsheetId;",
  "const url = $('Extract IDs').first().json.spreadsheetUrl;",
  "const text = ['Spreadsheet berhasil dibuat.', 'ID: ' + id, 'URL: ' + url, '', 'Tempel ID di node Settings workflow 01-05, lalu isi tab Config dan Guidelines.'].join('\\n');",
  "return [{ json: { spreadsheetId: id, spreadsheetUrl: url, summary: text } }];",
].join('\n');

const nodes = [
  L.manual('n_manual', 'Manual Start', [0, 0]),
  L.setNode('n_set', 'Settings', [220, 0], [
    { id: 'a1', name: 'spreadsheetTitle', value: 'Content OS', type: 'string' },
  ]),
  L.codeNode('n_body', 'Build Create Body', [440, 0], createCode),
  L.httpJson('n_create', 'Create Spreadsheet', [660, 0], 'POST', 'https://sheets.googleapis.com/v4/spreadsheets', {
    sheetsAuth: true,
    body: '={{ JSON.stringify($json.body) }}',
  }),
  L.codeNode('n_extract', 'Extract IDs', [880, 0], extractCode),
  L.httpJson('n_seed', 'Seed Headers', [1100, 0], 'POST', '=https://sheets.googleapis.com/v4/spreadsheets/{{ $json.spreadsheetId }}/values:batchUpdate', {
    sheetsAuth: true,
    body: '={{ JSON.stringify($json.body) }}',
  }),
  L.codeNode('n_summary', 'Summary', [1320, 0], summaryCode),
];

const connections = L.connect(nodes.map(function(n){ return n.name; }));

L.save('00-sheet-setup.json', {
  name: '00 - Sheet Setup',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});
