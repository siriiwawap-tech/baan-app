/* Two-way ledger sync. Connection code: BAAN1.<base64url JSON {u,s}> */
const SY={conn:'hm_sync_conn',url:'hm_sync_url',code:'hm_sync_code',last:'hm_sync_last',pend:'hm_sync_pending'};
const syGet=k=>{try{return localStorage.getItem(SY[k])||'';}catch(e){return '';}};
let syTimer=null,syBusy=false,syRetry=null;

function b64urlEncode(str){
  const b=btoa(unescape(encodeURIComponent(str)));
  return b.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64urlDecode(s){
  s=String(s||'').replace(/-/g,'+').replace(/_/g,'/');
  while(s.length%4)s+='=';
  return decodeURIComponent(escape(atob(s)));
}
function encodeConn(url,secret){return 'BAAN1.'+b64urlEncode(JSON.stringify({v:1,u:String(url||'').trim(),s:String(secret||'').trim()}));}
function parseConn(raw){
  const t=String(raw||'').trim();
  if(!t)return null;
  try{
    if(t.startsWith('BAAN1.')){const o=JSON.parse(b64urlDecode(t.slice(6)));if(o&&o.u&&o.s)return {url:String(o.u).trim(),secret:String(o.s).trim()};}
    if(t.startsWith('{')){const o=JSON.parse(t);if(o&&(o.u||o.url)&&(o.s||o.secret))return {url:String(o.u||o.url).trim(),secret:String(o.s||o.secret).trim()};}
    if(t.includes('|')){const i=t.indexOf('|');return {url:t.slice(0,i).trim(),secret:t.slice(i+1).trim()};}
  }catch(e){}
  return null;
}
function currentConn(){
  const parsed=parseConn(syGet('conn'));
  if(parsed)return parsed;
  if(syGet('url')&&syGet('code'))return {url:syGet('url'),secret:syGet('code')};
  return null;
}

function ledgerPublic(r){
  const o={
    id:ledId(r),
    date:r['วันที่']||'',
    type:r['ประเภท']||'รายจ่าย',
    category:r['หมวดหมู่']||'',
    item:r['รายการ']||'',
    amount:num_(r['จำนวนเงิน (บาท)']),
    method:r['วิธีชำระ']||'',
    note:r['หมายเหตุ']||'',
    from:r['เงินจากใคร']||'',
    forWho:r['ของใคร/จ่ายให้ใคร']||'',
    paidBy:r['จ่ายโดย']||'',
    store:r['ร้านค้า']||'',
    items:r['รายการย่อย']||'',
    time:r['เวลา']||'',
    ref:r['เลขอ้างอิง']||'',
    updatedAt:r.updatedAt||'2000-01-01T00:00:00.000Z',
    deleted:false
  };
  return o;
}
function localSyncState(){
  return {
    ledger:(DB.led||[]).map(ledgerPublic),
    tombstones:(DB.ledDel||[]).map(t=>({id:String(t.id),updatedAt:t.updatedAt||nowIso(),deleted:true}))
  };
}
function mergeLedgerState(a,b){
  const map={};
  const take=e=>{
    if(!e||e.id==null)return;
    const id=String(e.id);
    const prev=map[id];
    const ts=String(e.updatedAt||'');
    if(!prev||ts>String(prev.updatedAt||'')||(ts===String(prev.updatedAt||'')&&e.deleted&&!prev.deleted))map[id]=e;
  };
  (a&&a.ledger||[]).forEach(take);
  (a&&a.tombstones||[]).forEach(t=>take({id:t.id,updatedAt:t.updatedAt,deleted:true}));
  (b&&b.ledger||[]).forEach(take);
  (b&&b.tombstones||[]).forEach(t=>take({id:t.id,updatedAt:t.updatedAt,deleted:true}));
  const ledger=[],tombstones=[];
  Object.keys(map).forEach(id=>{
    const e=map[id];
    if(e.deleted)tombstones.push({id,updatedAt:e.updatedAt,deleted:true});
    else ledger.push(e);
  });
  return {ledger,tombstones};
}
let syApplying=false;
function applyMerged(state){
  syApplying=true;
  try{applyMerged_(state);}finally{syApplying=false;}
}
function applyMerged_(state){
  const imgs={};(DB.led||[]).forEach(r=>{if(r['ใบเสร็จ'])imgs[ledId(r)]=r['ใบเสร็จ'];});
  const keep={};(DB.led||[]).forEach(r=>{keep[ledId(r)]=r;});
  DB.led=(state.ledger||[]).map(e=>{
    const old=keep[String(e.id)]||{};
    const row=Object.assign({},old,{
      _row:old._row||e.id,
      id:String(e.id),
      'วันที่':e.date||old['วันที่']||'',
      'ประเภท':e.type||old['ประเภท']||'รายจ่าย',
      'หมวดหมู่':e.category||old['หมวดหมู่']||'',
      'รายการ':e.item!=null?e.item:(old['รายการ']||''),
      'จำนวนเงิน (บาท)':e.amount!=null?num_(e.amount):num_(old['จำนวนเงิน (บาท)']),
      'วิธีชำระ':e.method!=null?e.method:(old['วิธีชำระ']||''),
      'หมายเหตุ':e.note!=null?e.note:(old['หมายเหตุ']||''),
      updatedAt:e.updatedAt||old.updatedAt||nowIso()
    });
    if(e.from)row['เงินจากใคร']=e.from;else if(row['ประเภท']==='รายรับ')row['เงินจากใคร']=e.from||'';
    if(e.forWho)row['ของใคร/จ่ายให้ใคร']=e.forWho;
    if(e.paidBy)row['จ่ายโดย']=e.paidBy;
    if(e.store)row['ร้านค้า']=e.store;
    if(e.items)row['รายการย่อย']=e.items;
    if(e.time)row['เวลา']=e.time;
    if(e.ref)row['เลขอ้างอิง']=e.ref;
    if(imgs[String(e.id)])row['ใบเสร็จ']=imgs[String(e.id)];
    return row;
  });
  DB.ledDel=(state.tombstones||[]).map(t=>({id:String(t.id),deleted:true,updatedAt:t.updatedAt}));
  persist();
}

function syncSaveCfg(){
  const raw=($('syConn')&&$('syConn').value||'').trim();
  const p=parseConn(raw);
  if(raw&&!p){syncShow('รหัสเชื่อมต่อไม่ถูกต้อง');return false;}
  if(p){
    localStorage.setItem(SY.conn,raw.startsWith('BAAN1.')?raw:encodeConn(p.url,p.secret));
    localStorage.setItem(SY.url,p.url);localStorage.setItem(SY.code,p.secret);
    if($('syConn'))$('syConn').value=syGet('conn');
  }else if(!raw){
    localStorage.removeItem(SY.conn);localStorage.removeItem(SY.url);localStorage.removeItem(SY.code);
  }
  syncShow();syChip();return true;
}
function syncShow(m){
  const el=$('syState');if(!el)return;
  const l=syGet('last');
  el.textContent=(m?m+' · ':'')+(l?'ซิงค์ล่าสุด '+new Date(l).toLocaleString('th-TH',{dateStyle:'short',timeStyle:'short'}):'ยังไม่เคยซิงค์')+(syGet('pend')==='1'?' · รอส่ง':'');
}
function syncLoadUI(){if($('syConn'))$('syConn').value=syGet('conn')||'';syncShow();syChip();}
function syChip(){
  const c=$('syChip');if(!c)return;
  const conn=currentConn();
  if(!conn){c.className='sychip warn';c.textContent='ยังไม่เชื่อมชีต';return;}
  if(syGet('pend')==='1'||syBusy){c.className='sychip busy';c.textContent=navigator.onLine===false?'รอเน็ต':'กำลังซิงค์';return;}
  const l=syGet('last');c.className='sychip ok';c.textContent=l?'ซิงค์แล้ว':'พร้อมซิงค์';
}

async function syncPost(obj,ms){
  const conn=currentConn();
  if(!conn)throw new Error('ยังไม่ได้ใส่รหัสเชื่อมต่อ');
  const u=conn.url;
  if(!/^https:\/\/.+/.test(u)&&!/^http:\/\/(localhost|127\.0\.0\.1)/.test(u))throw new Error('รหัสเชื่อมต่อมี URL ไม่ถูกต้อง');
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms||30000);
  try{
    const r=await fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({secret:conn.secret},obj)),redirect:'follow',signal:ac.signal});
    const txt=await r.text();let j;try{j=JSON.parse(txt);}catch(e){throw new Error(/<html/i.test(txt)?'ได้หน้าเว็บแทนข้อมูล ตรวจการ Deploy ของ Apps Script':'ตอบกลับอ่านไม่ได้');}
    if(!j.ok)throw new Error(j.error||'ซิงค์ไม่สำเร็จ');
    return j;
  }catch(e){
    if(e.name==='AbortError')throw new Error('หมดเวลาเชื่อมต่อ');
    if(e instanceof TypeError)throw new Error('เชื่อมต่อไม่ได้ (ออฟไลน์หรือรหัสผิด)');
    throw e;
  }finally{clearTimeout(t);}
}
async function syncTest(){
  if(!syncSaveCfg())return;
  syncShow('กำลังทดสอบ…');
  try{const j=await syncPost({action:'ping'},20000);syncShow('เชื่อมต่อชีตได้'+(j.sheet?' · '+j.sheet:''));toast('เชื่อมต่อ Google Sheet ได้');}
  catch(e){syncShow(e.message);}
}
async function syncNow(manual){
  const conn=currentConn();
  if(!conn){if(manual)syncShow('ใส่รหัสเชื่อมต่อก่อน');syChip();return;}
  if(syBusy){localStorage.setItem(SY.pend,'1');syChip();return;}
  if(navigator.onLine===false){localStorage.setItem(SY.pend,'1');syncShow('ออฟไลน์ จะส่งเมื่อมีเน็ต');syChip();return;}
  syBusy=true;localStorage.setItem(SY.pend,'0');if(manual)syncShow('กำลังซิงค์…');syChip();
  try{
    const local=localSyncState();
    const j=await syncPost({action:'sync',ledger:local.ledger,tombstones:local.tombstones},60000);
    const merged=mergeLedgerState(local,{ledger:j.ledger||[],tombstones:j.tombstones||[]});
    applyMerged(merged);
    localStorage.setItem(SY.last,j.savedAt||new Date().toISOString());
    clearTimeout(syRetry);syRetry=null;syncShow('ซิงค์แล้ว');
    if(S.page==='home')renderHome();
    if(manual)toast('ซิงค์กับชีตแล้ว');
  }catch(e){
    localStorage.setItem(SY.pend,'1');syncShow(e.message);
    clearTimeout(syRetry);syRetry=setTimeout(()=>syncNow(false),30000);
  }finally{syBusy=false;syChip();if(syGet('pend')==='1'&&!syRetry)scheduleSync();}
}
function scheduleSync(){
  if(syApplying)return;
  if(!currentConn()){syChip();return;}
  localStorage.setItem(SY.pend,'1');syChip();
  clearTimeout(syTimer);syTimer=setTimeout(()=>{syTimer=null;syncNow(false);},1200);
}

{const _p=persist;persist=function(){_p();scheduleSync();};}
window.addEventListener('online',()=>{if(syGet('pend')==='1'||currentConn())syncNow(false);});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&currentConn())syncNow(false);});
window.addEventListener('pageshow',()=>{if(currentConn())syncNow(false);});
setTimeout(()=>{syChip();if(currentConn())syncNow(false);},600);

if(typeof module!=='undefined')module.exports={encodeConn,parseConn,mergeLedgerState,b64urlEncode,b64urlDecode};
