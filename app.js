const S={lists:{},today:null,page:'home',calM:null,entryType:'รายจ่าย',entryCat:'อาหารสด',entryDate:null,editId:null};
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const baht=n=>Number(n||0).toLocaleString('th-TH',{minimumFractionDigits:0,maximumFractionDigits:2})+' ฿';
const thDate=(s,opt)=>{if(!s)return '';const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('th-TH',opt||{day:'numeric',month:'short'});};
const addDays=(s,n)=>{const [y,m,d]=s.split('-').map(Number);const t=new Date(y,m-1,d+n);return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');};
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600);}
function openModal(html){$('sheet').innerHTML=html;$('modal').classList.add('show');}
function closeModal(){$('modal').classList.remove('show');}
const opts=(arr,sel)=>arr.map(v=>`<option ${v===sel?'selected':''}>${esc(v)}</option>`).join('');
const emptyMsg=(e,t)=>`<div class="empty">${t}</div>`;
const CAT_EMO={};
let HILITE=0;

function go(p){S.page=p;
  document.querySelectorAll('.page').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));
  window.scrollTo(0,0);
  if(p==='home')renderHome();
  if(p==='scan'&&typeof loadScan==='function')loadScan();
  if(p==='set')loadSet();
}

function dayTotals(date){
  let inc=0,exp=0;
  DB.led.forEach(r=>{if(r['วันที่']!==date)return;const a=num_(r['จำนวนเงิน (บาท)']);if(r['ประเภท']==='รายรับ')inc+=a;else exp+=a;});
  return {inc,exp,bal:inc-exp};
}
function monthTotals(ym){
  let inc=0,exp=0;
  DB.led.forEach(r=>{if(!String(r['วันที่']||'').startsWith(ym))return;const a=num_(r['จำนวนเงิน (บาท)']);if(r['ประเภท']==='รายรับ')inc+=a;else exp+=a;});
  return {inc,exp,bal:inc-exp};
}
function whoOf(r){return r['ประเภท']==='รายรับ'?(r['เงินจากใคร']||''):(r['ของใคร/จ่ายให้ใคร']||'');}
function ledRow(r){
  const inc=r['ประเภท']==='รายรับ',who=whoOf(r),id=ledId(r);
  return `<div class="item" data-id="${esc(id)}" onclick="openEntry(null,'${esc(id)}')">
    ${r['ใบเสร็จ']?`<img class="thumb" src="${r['ใบเสร็จ']}" alt="" loading="lazy" decoding="async" onclick="event.stopPropagation();lightbox(this.src)">`:''}
    <div class="t"><b>${esc(r['รายการ']||r['หมวดหมู่']||'')}</b>
    <small>${esc(r['หมวดหมู่']||'')}${who?' · '+esc(who):''}${r['วันที่']&&S.page!=='home'?' · '+thDate(r['วันที่']):''}</small></div>
    <div class="money ${inc?'in-c':'out-c'}">${inc?'+':'−'}${baht(r['จำนวนเงิน (บาท)'])}</div></div>`;
}
function entriesOn(date){return DB.led.filter(r=>r['วันที่']===date).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));}

function renderHome(){
  const t=S.today||todayStr_();
  const d=dayTotals(t),m=monthTotals(t.slice(0,7));
  $('tInc').textContent=baht(d.inc);$('tExp').textContent=baht(d.exp);$('tBal').textContent=baht(d.bal);
  $('mInc').textContent=baht(m.inc);$('mExp').textContent=baht(m.exp);$('mBal').textContent=baht(m.bal);
  const rows=entriesOn(t);
  $('todayList').innerHTML=rows.length?rows.map(ledRow).join(''):'<div class="empty">วันนี้ยังไม่มีรายการ</div>';
  renderCal();
}
function calMove(n){const [y,m]= (S.calM||S.today.slice(0,7)).split('-').map(Number);const d=new Date(y,m-1+n,1);S.calM=d.getFullYear()+'-'+pad(d.getMonth()+1);renderCal();}
function renderCal(){
  if(!$('calGrid'))return;
  const t=S.today||todayStr_();S.calM=S.calM||t.slice(0,7);
  const [y,m]=S.calM.split('-').map(Number);
  $('calTitle').textContent=new Date(y,m-1,1).toLocaleDateString('th-TH',{month:'long'})+' '+(y+543);
  const first=new Date(y,m-1,1),start=addDays(ymd(first),-first.getDay());
  let h=['อา','จ','อ','พ','พฤ','ศ','ส'].map(x=>`<div class="dow">${x}</div>`).join('');
  for(let i=0;i<42;i++){
    const d=addDays(start,i);if(i>=35&&d.slice(0,7)!==S.calM)break;
    const tot=dayTotals(d);
    h+=`<div class="d ${d.slice(0,7)!==S.calM?'o':''} ${d===t?'t':''}" onclick="openDay('${d}')">
      <div class="n">${Number(d.slice(8))}</div>
      ${tot.inc?`<span class="in">+${Math.round(tot.inc)}</span>`:''}
      ${tot.exp?`<span class="out">−${Math.round(tot.exp)}</span>`:''}
    </div>`;
  }
  $('calGrid').innerHTML=h;
}
function openDay(d){
  const rows=entriesOn(d),tot=dayTotals(d);
  openModal(`<h3>${thDate(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3>
    <div class="kpis" style="margin-bottom:10px">
      <div class="kpi in"><div class="l">รับ</div><div class="v">${baht(tot.inc)}</div></div>
      <div class="kpi out"><div class="l">จ่าย</div><div class="v">${baht(tot.exp)}</div></div>
      <div class="kpi"><div class="l">คงเหลือ</div><div class="v">${baht(tot.bal)}</div></div>
    </div>
    ${rows.length?rows.map(ledRow).join(''):'<div class="empty">วันนี้ยังไม่มีรายการ</div>'}
    <div class="actions">
      <button class="btn in" type="button" onclick="openEntry('รายรับ',null,'${d}')">+ รายรับ</button>
      <button class="btn out" type="button" onclick="openEntry('รายจ่าย',null,'${d}')">+ รายจ่าย</button>
    </div>
    <button class="btn full ghost" type="button" onclick="closeModal()">ปิด</button>`);
}

function memSelect(id,label,sel){
  const names=(DB.members||[]).map(m=>m.name);
  return `<label>${label}</label><select id="${id}"><option value="">ไม่ระบุ</option>${names.map(n=>`<option value="${esc(n)}" ${n===sel?'selected':''}>${esc(n)}</option>`).join('')}</select>`;
}
function catButtons(){
  const arr=(S.entryType==='รายจ่าย'?S.lists['หมวดรายจ่าย']:S.lists['หมวดรายรับ'])||[];
  return arr.map(c=>`<button type="button" class="chip ${c===S.entryCat?'on':''}" onclick="S.entryCat='${esc(c)}';refreshCats()">${esc(c)}</button>`).join('');
}
function refreshCats(){const el=$('eCats');if(el)el.innerHTML=catButtons();}
function setEntryType(t){S.entryType=t;S.entryCat=((t==='รายจ่าย'?S.lists['หมวดรายจ่าย']:S.lists['หมวดรายรับ'])||[])[0]||'อื่นๆ';
  $('eOut').className=t==='รายจ่าย'?'on out':'out';$('eIn').className=t==='รายรับ'?'on in':'in';
  refreshCats();$('eWhoBox').innerHTML=memSelect('eWho',t==='รายรับ'?'ใคร (ไม่บังคับ)':'ใคร (ไม่บังคับ)',$('eWho')?$('eWho').value:'');
}
function openEntry(type,id,date){
  const r=id?findLed(id):null;
  S.editId=r?ledId(r):null;
  S.entryType=r?r['ประเภท']:(type||'รายจ่าย');
  S.entryCat=r?r['หมวดหมู่']:(((S.entryType==='รายจ่าย'?S.lists['หมวดรายจ่าย']:S.lists['หมวดรายรับ'])||[])[0]||'อื่นๆ');
  S.entryDate=(r&&r['วันที่'])||date||S.today;
  const who=r?whoOf(r):'';
  openModal(`<h3>${r?'แก้ไขรายการ':(S.entryType==='รายรับ'?'เพิ่มรายรับ':'เพิ่มรายจ่าย')}</h3>
    <div class="seg"><button type="button" id="eOut" class="${S.entryType==='รายจ่าย'?'on out':'out'}" onclick="setEntryType('รายจ่าย')">รายจ่าย</button>
    <button type="button" id="eIn" class="${S.entryType==='รายรับ'?'on in':'in'}" onclick="setEntryType('รายรับ')">รายรับ</button></div>
    <label>จำนวนเงิน (บาท)</label>
    <input id="eAmt" class="amount" type="number" inputmode="decimal" placeholder="0" value="${r?esc(r['จำนวนเงิน (บาท)']):''}">
    <label>รายการ</label>
    <input id="eItem" placeholder="เช่น ค่ากับข้าว" value="${r?esc(r['รายการ']||''):''}">
    <label>วันที่</label>
    <input id="eDate" type="date" value="${esc(S.entryDate)}">
    <label>หมวด</label>
    <div class="chips" id="eCats">${catButtons()}</div>
    <div id="eWhoBox">${memSelect('eWho','ใคร (ไม่บังคับ)',who)}</div>
    <button class="btn full ${S.entryType==='รายรับ'?'in':'out'}" type="button" onclick="saveEntry()">บันทึก</button>
    ${r?`<button class="btn full ghost" type="button" onclick="removeEntry('${esc(ledId(r))}')">ลบรายการนี้</button>`:''}
    <button class="btn full ghost" type="button" onclick="closeModal()">ยกเลิก</button>`);
  setTimeout(()=>{const a=$('eAmt');if(a)a.focus();},50);
}
function saveEntry(){
  const amt=Number($('eAmt').value);if(!amt)return toast('ใส่จำนวนเงินก่อน');
  const payload={date:$('eDate').value||S.today,type:S.entryType,category:S.entryCat,item:$('eItem').value.trim(),amount:amt,
    from:S.entryType==='รายรับ'?($('eWho').value||''):'',forWho:S.entryType==='รายจ่าย'?($('eWho').value||''):''};
  try{
    if(S.editId)LOCAL.updateLedger(Object.assign({id:S.editId},payload));
    else LOCAL.addLedger(payload);
    closeModal();toast('บันทึกแล้ว '+baht(amt));renderHome();
    if(typeof scheduleSync==='function')scheduleSync();
  }catch(e){toast(e.message||e);}
}
function removeEntry(id){
  if(!confirm('ลบรายการนี้?'))return;
  LOCAL.deleteLedger(id);closeModal();toast('ลบแล้ว');renderHome();
  if(typeof scheduleSync==='function')scheduleSync();
}

function loadSet(){
  let n=0;try{n=(localStorage.getItem(LS_KEY)||'').length;}catch(e){}
  if($('storeInfo'))$('storeInfo').textContent='ขนาดข้อมูลประมาณ '+(n/1024).toFixed(1)+' KB';
  if(typeof showGemKey==='function')showGemKey();
  if(typeof syncLoadUI==='function')syncLoadUI();
}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
function backupJson(){download('baan-backup-'+todayStr_().replace(/-/g,'')+'.json',new Blob([JSON.stringify(DB,null,1)],{type:'application/json'}));toast('ดาวน์โหลดไฟล์สำรองแล้ว');}
function restoreJson(inp){const f=inp.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{try{const d=JSON.parse(rd.result);if(!d||!d.v||!Array.isArray(d.led))throw new Error('ไฟล์ไม่ถูกต้อง');
  if(!confirm('แทนที่ข้อมูลปัจจุบันทั้งหมดด้วยไฟล์นี้?'))return;localStorage.setItem(LS_KEY,JSON.stringify(d));location.reload();}catch(e){toast(e.message);}finally{inp.value='';}};rd.readAsText(f);}

async function hardRefresh(){const b=$('refBtn');if(b){b.textContent='กำลังอัปเดต…';}
  try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();
      if(reg){await reg.update().catch(()=>{});const w=reg.waiting||reg.installing;
        if(w){w.postMessage('SKIP_WAITING');await new Promise(r=>{if(w.state==='activated')return r();w.addEventListener('statechange',()=>{if(w.state==='activated')r();});setTimeout(r,3000);});}}}
    if(window.caches){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)));}
  }catch(e){}
  sessionStorage.setItem('hm_updated','1');location.reload();}
if(sessionStorage.getItem('hm_updated')){sessionStorage.removeItem('hm_updated');setTimeout(()=>toast('อัปเดตแล้ว'),400);}

function boot(){
  S.lists=DB.lists;S.today=todayStr_();S.calM=S.today.slice(0,7);
  S.entryCat=(S.lists['หมวดรายจ่าย']||[])[0]||'อื่นๆ';
  $('todayTxt').textContent=thDate(S.today,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  renderHome();
}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
boot();
