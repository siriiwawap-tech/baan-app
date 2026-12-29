/**
 * บ้านของเรา — standalone Apps Script สำหรับซิงค์รายรับรายจ่าย
 *
 * ก่อน Deploy ให้แทนที่ค่าคงที่ 2 ตัวด้านล่างในสำเนาส่วนตัว (อย่าใส่ค่าจริงลง repo สาธารณะ):
 *   SPREADSHEET_ID     = รหัสชีต จาก URL https://docs.google.com/spreadsheets/d/<รหัสนี้>/edit
 *   SYNC_SECRET_SHA256 = SHA-256 แบบ hex ของรหัสลับที่คุณตั้งเอง
 *
 * สร้างแฮชได้ใน Apps Script:
 *   เลือกฟังก์ชัน hashSecret สำหรับทดสอบ  หรือใช้คำสั่ง:
 *   python3 -c "import hashlib;print(hashlib.sha256('รหัสลับของคุณ'.encode()).hexdigest())"
 *
 * Deploy: New deployment > Web app
 *   Execute as: Me
 *   Who has access: Anyone
 * คัดลอก URL ที่ลงท้าย /exec แล้วสร้างรหัสเชื่อมต่อตาม README.md
 *
 * สคริปต์นี้เขียนเฉพาะแท็บ รายรับจ่าย, สรุปรายวัน และแท็บซ่อน _baan_ledger
 * ไม่แตะแท็บแม่แบบเดิม เช่น วิธีใช้, Dashboard, คลังของ, บัญชีรับจ่าย
 */

var SPREADSHEET_ID = 'REPLACE_WITH_SPREADSHEET_ID';
var SYNC_SECRET_SHA256 = 'REPLACE_WITH_SHA256_OF_SYNC_SECRET';

var TAB_LEDGER = 'รายรับจ่าย';
var TAB_DAILY = 'สรุปรายวัน';
var TAB_STATE = '_baan_ledger';

function ss_() {
  if (!SPREADSHEET_ID || SPREADSHEET_ID.indexOf('REPLACE_') === 0) {
    throw new Error('ยังไม่ได้ใส่ SPREADSHEET_ID');
  }
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function sha256_(s) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s || ''), Utilities.Charset.UTF_8);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function checkSecret_(s) {
  if (!SYNC_SECRET_SHA256 || SYNC_SECRET_SHA256.indexOf('REPLACE_') === 0) {
    throw new Error('ยังไม่ได้ใส่ SYNC_SECRET_SHA256');
  }
  if (sha256_(String(s || '').trim()) !== String(SYNC_SECRET_SHA256).toLowerCase()) {
    throw new Error('รหัสเชื่อมต่อไม่ถูกต้อง');
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function hashSecret() {
  Logger.log('ใส่รหัสลับในโค้ดนี้เฉพาะตอนสร้างแฮช แล้วลบทิ้ง');
}

function loadState_() {
  var sh = ss_().getSheetByName(TAB_STATE);
  if (!sh || sh.getLastRow() < 1) return { ledger: [], tombstones: [] };
  var v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(function (r) { return r[0]; }).join('');
  if (!v) return { ledger: [], tombstones: [] };
  var o = JSON.parse(v);
  return { ledger: o.ledger || [], tombstones: o.tombstones || [] };
}

function saveState_(state) {
  var ss = ss_();
  var sh = ss.getSheetByName(TAB_STATE) || ss.insertSheet(TAB_STATE);
  sh.clearContents();
  var str = JSON.stringify({ ledger: state.ledger || [], tombstones: state.tombstones || [], savedAt: new Date().toISOString() });
  var parts = [];
  for (var i = 0; i < str.length; i += 40000) parts.push([str.slice(i, i + 40000)]);
  if (parts.length) sh.getRange(1, 1, parts.length, 1).setValues(parts);
  sh.hideSheet();
}

function mergeState_(a, b) {
  var map = {};
  function take(e) {
    if (!e || e.id == null || e.id === '') return;
    var id = String(e.id);
    var prev = map[id];
    var ts = String(e.updatedAt || '');
    if (!prev || ts > String(prev.updatedAt || '') || (ts === String(prev.updatedAt || '') && e.deleted && !prev.deleted)) {
      map[id] = e;
    }
  }
  (a.ledger || []).forEach(take);
  (a.tombstones || []).forEach(function (t) { take({ id: t.id, updatedAt: t.updatedAt, deleted: true }); });
  (b.ledger || []).forEach(take);
  (b.tombstones || []).forEach(function (t) { take({ id: t.id, updatedAt: t.updatedAt, deleted: true }); });
  var ledger = [], tombstones = [];
  Object.keys(map).forEach(function (id) {
    var e = map[id];
    if (e.deleted) tombstones.push({ id: id, updatedAt: e.updatedAt, deleted: true });
    else ledger.push(e);
  });
  return { ledger: ledger, tombstones: tombstones };
}

function writeLedgerTab_(ss, ledger) {
  var sh = ss.getSheetByName(TAB_LEDGER) || ss.insertSheet(TAB_LEDGER);
  sh.clearContents();
  var heads = ['วันที่', 'ประเภท', 'หมวดหมู่', 'รายการ', 'จำนวนเงิน', 'ใคร', 'หมายเหตุ', 'รหัส', 'แก้ไขเมื่อ'];
  var rows = (ledger || []).slice().sort(function (a, b) {
    return String(b.date || '').localeCompare(String(a.date || '')) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  }).map(function (e) {
    var who = e.type === 'รายรับ' ? (e.from || '') : (e.forWho || '');
    return [e.date || '', e.type || '', e.category || '', e.item || '', Number(e.amount) || 0, who, e.note || '', e.id || '', e.updatedAt || ''];
  });
  var data = [heads].concat(rows.length ? rows : [['', '', '', '(ยังไม่มีรายการ)', '', '', '', '', '']]);
  sh.getRange(1, 1, data.length, heads.length).setValues(data);
  sh.getRange(1, 1, 1, heads.length).setFontWeight('bold').setBackground('#F3EADF');
  sh.setFrozenRows(1);
}

function writeDailyTab_(ss, ledger) {
  var sh = ss.getSheetByName(TAB_DAILY) || ss.insertSheet(TAB_DAILY);
  sh.clearContents();
  var by = {};
  (ledger || []).forEach(function (e) {
    var d = e.date || '';
    if (!d) return;
    by[d] = by[d] || { inc: 0, exp: 0 };
    var a = Number(e.amount) || 0;
    if (e.type === 'รายรับ') by[d].inc += a; else by[d].exp += a;
  });
  var days = Object.keys(by).sort();
  var heads = ['วันที่', 'รายรับ', 'รายจ่าย', 'คงเหลือ'];
  var rows = days.map(function (d) { return [d, by[d].inc, by[d].exp, by[d].inc - by[d].exp]; });
  var data = [heads].concat(rows.length ? rows : [['(ยังไม่มีรายการ)', 0, 0, 0]]);
  sh.getRange(1, 1, data.length, heads.length).setValues(data);
  sh.getRange(1, 1, 1, heads.length).setFontWeight('bold').setBackground('#F3EADF');
  sh.setFrozenRows(1);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    checkSecret_(req.secret);
    if (req.action === 'ping') {
      var book = ss_();
      return json_({ ok: true, sheet: book.getName(), url: book.getUrl() });
    }
    lock.waitLock(20000);
    var remote = loadState_();
    if (req.action === 'get') {
      return json_({ ok: true, ledger: remote.ledger, tombstones: remote.tombstones, savedAt: new Date().toISOString() });
    }
    var incoming = { ledger: req.ledger || [], tombstones: req.tombstones || [] };
    var merged = mergeState_(remote, incoming);
    var ss = ss_();
    writeLedgerTab_(ss, merged.ledger);
    writeDailyTab_(ss, merged.ledger);
    saveState_(merged);
    var now = new Date().toISOString();
    return json_({ ok: true, ledger: merged.ledger, tombstones: merged.tombstones, savedAt: now });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function doGet(e) {
  try {
    checkSecret_(e && e.parameter && e.parameter.secret);
    var remote = loadState_();
    return json_({ ok: true, ledger: remote.ledger, tombstones: remote.tombstones, savedAt: new Date().toISOString() });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}
