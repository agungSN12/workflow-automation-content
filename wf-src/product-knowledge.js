const PRODUCT_KNOWLEDGE = [
  'MAJOLIO adalah satu sistem bisnis terhubung untuk bisnis jasa berbasis proyek.',
  'Alur: Sales -> Projects -> Finance -> Books -> Reports.',
  'Janji inti: deal menang jadi proyek, milestone proyek jadi invoice, pembayaran jadi jurnal, laporan membaca ledger yang sama. Tidak ada input ulang antar modul.',
  '',
  'KEMAMPUAN TERDOKUMENTASI (jangan mengarang di luar ini):',
  '- Sales: pipeline lead -> follow_up -> quotation -> negotiation -> won/lost; client, contact, activity.',
  '- Deal menang bisa otomatis membuat proyek terhubung klien dengan Phase 1.',
  '- Quotation: line items, pajak, diskon, payment terms, e-signature, link publik tanpa login, quote lain auto-decline saat satu diterima.',
  '- Project: phase, task, milestone, dependency, komentar, attachment, budget vs actual, timeline publik tanpa login.',
  '- Invoice: dari milestone atau quotation accepted, PPN, PPh withholding, partial payment, reversal, link publik dan PDF.',
  '- Expense: direct atau indirect, vendor, kategori, pajak, attachment, link ke budget item; vendor aging.',
  '- Other income, cash account, transfer, dan cash flow forecast.',
  '- Accounting: chart of accounts, jurnal otomatis dari invoice/payment/expense/other income/asset/manual entry, manual entry draft/publish/reverse, aset dan depresiasi, period lock, audit log.',
  '- Profitabilitas per proyek dari ledger; overhead allocation; 11 laporan (P&L, balance sheet, cash flow statement, GL, cash flow forecast, profitability breakdown, profitability projection, WIP unbilled, invoice aging, tax summary, vendor aging); share publik dan PDF.',
  '- Tim: multi-organisasi, 5 role template (Owner, Manager, Member, Sales, Finance), permission per fitur dengan visibility own/team/all, privilege ceiling, invite, onboarding, audit.',
  '- UI modern, dark mode, state loading/empty/error, bilingual EN/ID; paket Starter/Growth/Pro dengan trial 14 hari Pro.',
  '',
  '7 PILLAR PESAN:',
  '1. Satu sistem terhubung, nol input ulang.',
  '2. Uang dibangun di dalamnya, bukan task board dengan billing tempelan.',
  '3. Akuntansi terjadi otomatis sebagai efek dari kerja nyata.',
  '4. Profit dan kas terlihat saat masih bisa bertindak, bersumber dari ledger.',
  '5. Pengalaman klien lebih baik tanpa kerja ekstra lewat link publik.',
  '6. Kontrol tanpa friksi lewat role, permission, visibility, dan audit.',
  '7. Cocok dengan cara bisnis proyek benar-benar berjalan: deal, phase, milestone, budget, termin.',
].join('\n');

const FIELD_PROBLEM_MAP = [
  '1. bagian 2.5 Deal won to project | Nama klien, nilai deal, dan tenggat diketik ulang ke spreadsheet proyek; tiap tim punya versi data sendiri | Deal won otomatis membuat proyek yang terhubung ke klien dan Phase 1 | Pillar 1',
  '2. bagian 2.4 Quotation lifecycle | Revisi dan approval bolak-balik via chat/email; saat satu quote diterima, quote lain masih aktif | Link publik dan e-sign tanpa login; quote lain auto-decline; deal sync ke won | Pillar 1, 5',
  '3. bagian 2.8 Invoices and payments | Pembayaran parsial dan PPh dicatat manual; aging piutang ditebak | Partial payment, PPh withholding, dan aging otomatis dari data yang sama | Pillar 2, 4',
  '4. bagian 2.7 Expenses and vendors | Biaya proyek tercecer; budget versus actual tidak kelihatan sampai akhir | Expense langsung ke budget item; vendor aging; budget versus actual per proyek | Pillar 2, 4',
  '5. bagian 2.10 Journal and period lock | Transaksi diketik ulang ke jurnal; tutup buku panik dan rawan salah | Jurnal otomatis dari invoice, payment, expense; period lock; audit log | Pillar 3',
  '6. bagian 2.11 Profitability | Profit proyek baru diketahui setelah laporan akuntan keluar | Profit per proyek dari ledger per cutoff | Pillar 4',
  '7. bagian 2.9 Other income and cash flow | Arus kas hanya perasaan; tidak ada perkiraan | Kas aktual plus perkiraan dari invoice, expense, dan income | Pillar 4',
  '8. bagian 2.12 Reports and sharing | Laporan disusun manual; klien terus minta update | 11 laporan siap; share link publik dan PDF | Pillar 5',
  '9. bagian 2.6 Project delivery and budget | Budget dibuat tapi tidak dipakai; overspend ketahuan telat | Budget open dengan item; expense terhubung; budget versus actual | Pillar 2, 4',
  '10. bagian 2.2 Members and roles | Akses longgar; data sensitif terlihat semua orang | Role template, permission per fitur, visibility own/team/all, audit | Pillar 6',
  '11. bagian 2.14 Notifications | Follow-up, milestone, dan invoice jatuh tempo terlewat | Daily checks in-app untuk follow-up, milestone, invoice overdue, task due | Pillar 7',
  '12. bagian 2.13 Approvals and signatures | Tanda tangan dokumen lewat scan/chat; status tidak jelas | Signature request pending/approved/rejected dengan notifikasi | Pillar 5',
  '13. bagian 2.10 Assets | Depresiasi aset terlewat atau dihitung manual | Aset dan depresiasi bulanan otomatis; revaluasi/disposal tercatat | Pillar 3',
  '14. bagian 2.1 Onboarding and multi-org | Tim baru dan organisasi kedua membuat akses kacau | Org picker, invite dengan role template, onboarding | Pillar 6, 7',
].join('\n');

const GROUNDING_RULES = [
  'ATURAN GROUNDING IDE DAN BRIEF:',
  '- Setiap ide atau brief WAJIB berangkat dari SATU baris FIELD PROBLEM MAP dan menyebut alur/bagian -nya.',
  '- audience_pain WAJIB menyebut momen operasional spesifik: siapa mengerjakan apa, apa yang diketik ulang, ditebak, atau terlewat. Bukan keluhan umum.',
  '- product_proof HANYA dari KEMAMPUAN TERDOKUMENTASI. Dilarang mengarang fitur, angka, studi kasus, atau testimoni.',
  '- Satu ide sama dengan satu masalah dan satu pillar utama. Dilarang ide generik tanpa alur atau fitur MAJOLIO yang konkret.',
  '- Bahasa Indonesia, edukatif dan consultative, tanpa hype, tanpa em-dash, tanpa emoji.',
].join('\n');

function getProductKnowledge(cfg) {
  const override = cfg && cfg.product_knowledge ? String(cfg.product_knowledge).trim() : '';
  return override || PRODUCT_KNOWLEDGE;
}

function getFieldProblemMap(cfg) {
  const override = cfg && cfg.field_problem_map ? String(cfg.field_problem_map).trim() : '';
  return override || FIELD_PROBLEM_MAP;
}

function getGroundingRules(cfg) {
  const override = cfg && cfg.grounding_rules ? String(cfg.grounding_rules).trim() : '';
  return override || GROUNDING_RULES;
}

module.exports = {
  PRODUCT_KNOWLEDGE,
  FIELD_PROBLEM_MAP,
  GROUNDING_RULES,
  getProductKnowledge,
  getFieldProblemMap,
  getGroundingRules,
};
