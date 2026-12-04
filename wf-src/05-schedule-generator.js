const L = require('./lib');

const pickTargets = [
  "const cfg = {};",
  "$('Read Config').all().forEach(function(i){ if (i.json.key) cfg[String(i.json.key).trim()] = i.json.value; });",
  "const contents = $('Read Content').all().map(function(i){ return i.json; });",
  "const schedules = $('Read Schedule').all().map(function(i){ return i.json; });",
  "const ideas = $('Read Ideas').all().map(function(i){ return i.json; });",
  "let trig = {};",
  "try { trig = $('Execute Workflow Trigger').first().json || {}; } catch (e) { trig = {}; }",
  "function wib(){ return new Date(Date.now() + 7 * 3600 * 1000); }",
  "function ymd(d){ return d.toISOString().slice(0, 10); }",
  "function addDays(dateStr, n){ const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }",
  "function hhmmToMin(t){ const m = String(t).match(/(\\d{1,2}):(\\d{2})/); return m ? (Number(m[1]) * 60 + Number(m[2])) : 0; }",
  "function dayName(dateStr){ try { return ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(dateStr + 'T00:00:00Z').getUTCDay()]; } catch (e) { return ''; } }",
  "let chosen = [];",
  "if (Array.isArray(trig.content_ids) && trig.content_ids.length) {",
  "  trig.content_ids.forEach(function(id){ const c = contents.find(function(x){ return String(x.content_id) === String(id); }); if (c) chosen.push(c); });",
  "} else if (trig.content_id) {",
  "  const c = contents.find(function(x){ return String(x.content_id) === String(trig.content_id); }); if (c) chosen.push(c);",
  "} else {",
  "  chosen = contents.filter(function(c){ return c.status === 'approved'; });",
  "}",
  "if (!chosen.length) { return []; }",
  "const chatId = String(trig.chatId || cfg.telegram_chat_id || '');",
  "const ts = new Date().toISOString();",
  "const slots = String(cfg.posting_times || cfg.posting_time || '12:00,19:30').split(',').map(function(s){ return s.trim(); }).filter(Boolean);",
  "if (!slots.length) slots.push('12:00');",
  "const now = wib();",
  "const nowDate = ymd(now);",
  "const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();",
  "const occupied = {};",
  "schedules.forEach(function(s){ if (!s.publish_at) return; const st = String(s.status || ''); if (st === 'deleted' || st === 'superseded') return; occupied[String(s.publish_at).slice(0, 16)] = true; });",
  "function nextSlot(){",
  "  for (let d = 0; d < 30; d++) {",
  "    const date = addDays(nowDate, d);",
  "    for (let i = 0; i < slots.length; i++) {",
  "      const slot = slots[i];",
  "      const min = hhmmToMin(slot);",
  "      if (d === 0 && min <= nowMin) continue;",
  "      const key = date + 'T' + slot;",
  "      if (occupied[key]) continue;",
  "      occupied[key] = true;",
  "      return { date: date, slot: slot };",
  "    }",
  "  }",
  "  return null;",
  "}",
  "return chosen.map(function(c){",
  "  const idea = ideas.find(function(i){ return String(i.idea_id) === String(c.idea_id); }) || {};",
  "  const ex = schedules.find(function(s){ return String(s.content_id) === String(c.content_id); }) || null;",
  "  let date = '';",
  "  let slot = '';",
  "  if (ex && ex.date && ex.post_time_ig) { date = ex.date; slot = ex.post_time_ig; }",
  "  else { const ns = nextSlot(); date = ns ? ns.date : nowDate; slot = ns ? ns.slot : slots[0]; }",
  "  const publishAt = date + 'T' + slot + ':00+07:00';",
  "  const fmt = String(c.format || (ex && ex.format_plan) || 'single').toLowerCase();",
  "  const platforms = fmt === 'thread' ? 'threads' : 'instagram';",
  "  return { json: { schedule_id: (ex && ex.schedule_id) || ('SCH-' + c.content_id), week: idea.week || (ex && ex.week) || '', date: date, day: dayName(date), idea_id: c.idea_id, topic: idea.topic || (ex && ex.topic) || '', angle: idea.angle || (ex && ex.angle) || '', format_plan: fmt, platforms: platforms, post_time_ig: slot, post_time_threads: slot, status: 'pending_approval', content_id: c.content_id, postiz_group_id: (ex && ex.postiz_group_id) || '', approved_at: '', publish_at: publishAt, posted_at: (ex && ex.posted_at) || '', reminder_sent: (ex && ex.reminder_sent) || false, missed_reason: '', notes: (ex && ex.notes) || '', created_at: (ex && ex.created_at) || ts, updated_at: ts, cfg: cfg, chatId: chatId } };",
  "});",
].join('\n');

const cleanSchedule = [
  "const allowed = ['schedule_id','week','date','day','idea_id','topic','angle','format_plan','platforms','post_time_ig','post_time_threads','status','content_id','postiz_group_id','approved_at','publish_at','posted_at','reminder_sent','missed_reason','notes','created_at','updated_at'];",
  "return $input.all().map(function(i){ const o = {}; allowed.forEach(function(k){ if (i.json[k] !== undefined) o[k] = i.json[k]; }); return { json: o }; });",
].join('\n');

const buildTg = [
  "const rows = $('Clean Schedule').all().map(function(i){ return i.json; });",
  "const t0 = $('Pick Targets').first().json || {};",
  "const cfg = t0.cfg || {};",
  "const chatId = t0.chatId || cfg.telegram_chat_id || '';",
  L.CLEAN,
  "return rows.map(function(r){",
  "  let t = '<b>JADWAL SIAP REVIEW</b>\\n';",
  "  t += '<b>ID</b> <code>' + esc(r.schedule_id || '') + '</code>\\n';",
  "  t += '<b>Konten</b> <code>' + esc(r.content_id || '') + '</code>\\n';",
  "  t += '<b>Tanggal</b> ' + esc(r.date || '') + '\\n';",
  "  t += '<b>Jam</b> ' + esc(r.post_time_ig || '') + ' WIB\\n';",
  "  t += '<b>Publish</b> ' + esc(r.publish_at || '') + '\\n';",
  "  t += '<b>Topik</b> ' + esc(clean(r.topic)) + '\\n';",
  "  t += '<b>Format</b> ' + esc(r.format_plan || '') + '\\n';",
  "  t += '\\n<b>Aksi</b>\\n';",
  "  t += '<code>/acc ' + esc(r.schedule_id || '') + '</code>\\n';",
  "  t += '<code>/acc schedule all</code>\\n';",
  "  t += '<code>/regen ' + esc(r.schedule_id || '') + ' YYYY-MM-DD HH:MM</code>\\n';",
  "  t += 'Semua perintah: /help';",
  "  return { json: { chatId: chatId, text: t } };",
  "});",
].join('\n');

const nodes = [
  { id: 'n_ewt', name: 'Execute Workflow Trigger', type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, position: [-40, 0], parameters: { inputSource: 'passthrough' } },
  L.manual('n_manual', 'Manual Start', [-40, 200]),
  L.setNode('n_set', 'Settings', [180, 0], [{ id: 'a1', name: 'spreadsheetId', value: L.SS, type: 'string' }]),
  L.gsBatch('n_sheets', 'Read Sheets', [400, 0], ['Config', 'Content', 'Schedule', 'Ideas']),
  L.codeExtract('n_cfg', 'Read Config', [620, 0], 'Config'),
  L.codeExtract('n_content', 'Read Content', [620, 0], 'Content'),
  L.codeExtract('n_sched', 'Read Schedule', [840, 0], 'Schedule'),
  L.codeExtract('n_ideas', 'Read Ideas', [1060, 0], 'Ideas'),
  L.codeNode('n_pick', 'Pick Targets', [1280, 0], pickTargets),
  L.codeNode('n_clean', 'Clean Schedule', [1500, 0], cleanSchedule),
  L.gsWrite('n_save', 'Upsert Schedule', [1720, 0], 'Schedule', 'appendOrUpdate', 'schedule_id'),
  L.codeNode('n_tg', 'Build Telegram', [1940, 0], buildTg),
  L.telegram('n_send', 'Send Telegram', [2160, 0]),
];

const connections = {};
connections['Execute Workflow Trigger'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Manual Start'] = { main: [[{ node: 'Settings', type: 'main', index: 0 }]] };
connections['Settings'] = { main: [[{ node: 'Read Sheets', type: 'main', index: 0 }]] };
connections['Read Sheets'] = { main: [[{ node: 'Read Config', type: 'main', index: 0 }]] };
connections['Read Config'] = { main: [[{ node: 'Read Content', type: 'main', index: 0 }]] };
connections['Read Content'] = { main: [[{ node: 'Read Schedule', type: 'main', index: 0 }]] };
connections['Read Schedule'] = { main: [[{ node: 'Read Ideas', type: 'main', index: 0 }]] };
connections['Read Ideas'] = { main: [[{ node: 'Pick Targets', type: 'main', index: 0 }]] };
connections['Pick Targets'] = { main: [[{ node: 'Clean Schedule', type: 'main', index: 0 }]] };
connections['Clean Schedule'] = { main: [[{ node: 'Upsert Schedule', type: 'main', index: 0 }]] };
connections['Upsert Schedule'] = { main: [[{ node: 'Build Telegram', type: 'main', index: 0 }]] };
connections['Build Telegram'] = { main: [[{ node: 'Send Telegram', type: 'main', index: 0 }]] };

L.save('05-schedule-generator.json', {
  name: '05 - Schedule Generator',
  nodes,
  connections,
  settings: L.baseSettings(),
  active: false,
});

console.log('wrote 05-schedule-generator');
