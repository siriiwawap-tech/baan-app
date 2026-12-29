const S={lists:{},today:null,page:'home',calM:null,selDay:null,entryType:'รายจ่าย',entryCat:'อาหารสด',entryDate:null,editId:null,sumMode:'day',sumAnchor:null};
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
function mondayOf(s){const [y,m,d]=s.split('-').map(Number);const t=new Date(y,m-1,d);const w=(t.getDay()+6)%7;return addDays(s,-w);}

function go(p){
  if(p==='scan')p='home';
  S.page=p;
  document.querySelectorAll('.page').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));
  window.scrollTo(0,0);
  if(p==='home')renderHome();
  if(p==='sum')renderSum();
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
function rangeTotals(from,to){
  let inc=0,exp=0;
  DB.led.forEach(r=>{const d=r['วันที่'];if(!d||d<from||d>to)return;const a=num_(r['จำนวนเงิน (บาท)']);if(r['ประเภท']==='รายรับ')inc+=a;else exp+=a;});
  return {inc,exp,bal:inc-exp};
}
function whoOf(r){return r['ประเภท']==='รายรับ'?(r['เงินจากใคร']||''):(r['ของใคร/จ่ายให้ใคร']||'');}
function ledRow(r){
  const inc=r['ประเภท']==='รายรับ',who=whoOf(r),id=ledId(r);
  return `<div class="item" data-id="${esc(id)}" onclick="openEntry(null,'${esc(id)}')">
    ${r['ใบเสร็จ']?`<img class="thumb" src="${r['ใบเสร็จ']}" alt="" loading="lazy" decoding="async" onclick="event.stopPropagation();lightbox(this.src)">`:''}
    <div class="t"><b>${esc(r['รายการ']||r['หมวดหมู่']||'')}</b>
    <small>${thDate(r['วันที่'])} · ${esc(r['หมวดหมู่']||'')}${who?' · '+esc(who):''}</small></div>
    <div class="money ${inc?'in-c':'out-c'}">${inc?'+':'−'}${baht(r['จำนวนเงิน (บาท)'])}</div>
    <button class="editbtn" type="button" onclick="event.stopPropagation();openEntry(null,'${esc(id)}')">แก้ไข</button></div>`;
}
function entriesOn(date){return DB.led.filter(r=>r['วันที่']===date).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));}
function entriesBetween(from,to){return DB.led.filter(r=>r['วันที่']>=from&&r['วันที่']<=to).sort((a,b)=>String(b['วันที่']).localeCompare(String(a['วันที่']))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));}

function refreshViews(){
  if(S.page==='sum')renderSum();
  else renderHome();
}
function renderHome(){
  const t=S.today||todayStr_();
  S.selDay=S.selDay||t;
  const d=dayTotals(t),m=monthTotals(t.slice(0,7)),sel=dayTotals(S.selDay);
  $('tInc').textContent=baht(d.inc);$('tExp').textContent=baht(d.exp);$('tBal').textContent=baht(d.bal);
  $('mInc').textContent=baht(m.inc);$('mExp').textContent=baht(m.exp);$('mBal').textContent=baht(m.bal);
  $('dInc').textContent=baht(sel.inc);$('dExp').textContent=baht(sel.exp);$('dBal').textContent=baht(sel.bal);
  $('dayTitle').textContent='รายการ '+thDate(S.selDay,{weekday:'long',day:'numeric',month:'long'});
  const rows=entriesOn(S.selDay);
  $('dayList').innerHTML=rows.length?rows.map(ledRow).join(''):'<div class="empty">วันนี้ยังไม่มีรายการ</div>';
  renderCal();
}
function calMove(n){const [y,m]=(S.calM||S.today.slice(0,7)).split('-').map(Number);const d=new Date(y,m-1+n,1);S.calM=d.getFullYear()+'-'+pad(d.getMonth()+1);renderCal();}
function renderCal(){
  if(!$('calGrid'))return;
  const t=S.today||todayStr_();S.calM=S.calM||t.slice(0,7);S.selDay=S.selDay||t;
  const [y,m]=S.calM.split('-').map(Number);
  $('calTitle').textContent=new Date(y,m-1,1).toLocaleDateString('th-TH',{month:'long'})+' '+(y+543);
  const first=new Date(y,m-1,1),start=addDays(ymd(first),-first.getDay());
  let h=['อา','จ','อ','พ','พฤ','ศ','ส'].map(x=>`<div class="dow">${x}</div>`).join('');
  for(let i=0;i<42;i++){
    const d=addDays(start,i);if(i>=35&&d.slice(0,7)!==S.calM)break;
    const tot=dayTotals(d);
    h+=`<div class="d ${d.slice(0,7)!==S.calM?'o':''} ${d===S.selDay?'t':''}" onclick="selectDay('${d}')">
      <div class="n">${Number(d.slice(8))}</div>
      ${tot.inc?`<span class="in">+${Math.round(tot.inc)}</span>`:''}
      ${tot.exp?`<span class="out">−${Math.round(tot.exp)}</span>`:''}
    </div>`;
  }
  $('calGrid').innerHTML=h;
}
function selectDay(d){
  S.selDay=d;
  if(d.slice(0,7)!==S.calM)S.calM=d.slice(0,7);
  renderHome();
  const el=$('dayList');if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function openDay(d){selectDay(d);}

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
  refreshCats();
  $('eWhoBox').innerHTML=memSelect('eWho','ใคร (ไม่บังคับ)',$('eWho')?$('eWho').value:'');
  if($('ePaidBox'))$('ePaidBox').style.display=t==='รายรับ'?'none':'';
}
function openEntry(type,id,date){
  const r=id?findLed(id):null;
  S.editId=r?ledId(r):null;
  S.entryType=r?r['ประเภท']:(type||'รายจ่าย');
  S.entryCat=r?r['หมวดหมู่']:(((S.entryType==='รายจ่าย'?S.lists['หมวดรายจ่าย']:S.lists['หมวดรายรับ'])||[])[0]||'อื่นๆ');
  S.entryDate=(r&&r['วันที่'])||date||S.selDay||S.today;
  const who=r?whoOf(r):'';
  const methods=(S.lists['วิธีชำระ']||[]).slice();
  if(r&&r['วิธีชำระ']&&!methods.includes(r['วิธีชำระ']))methods.unshift(r['วิธีชำระ']);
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
    <div id="ePaidBox" style="${S.entryType==='รายรับ'?'display:none':''}">${memSelect('ePaid','จ่ายโดย (ไม่บังคับ)',r?r['จ่ายโดย']||'':'')}</div>
    <label>ร้านค้า / ผู้รับ (ไม่บังคับ)</label>
    <input id="eStore" value="${r?esc(r['ร้านค้า']||r['ผู้รับ']||''):''}">
    <label>วิธีชำระ</label>
    <select id="eMeth"><option value="">ไม่ระบุ</option>${opts(methods,r?r['วิธีชำระ']||'':'')}</select>
    <label>หมายเหตุ (ไม่บังคับ)</label>
    <input id="eNote" value="${r?esc(r['หมายเหตุ']||''):''}">
    <button class="btn full ${S.entryType==='รายรับ'?'in':'out'}" type="button" onclick="saveEntry()">บันทึก</button>
    ${r?`<button class="btn full ghost" type="button" onclick="removeEntry('${esc(ledId(r))}')">ลบรายการนี้</button>`:''}
    <button class="btn full ghost" type="button" onclick="closeModal()">ยกเลิก</button>`);
  setTimeout(()=>{const a=$('eAmt');if(a)a.focus();},50);
}
function saveEntry(){
  const amt=Number($('eAmt').value);if(!amt)return toast('ใส่จำนวนเงินก่อน');
  const payload={date:$('eDate').value||S.today,type:S.entryType,category:S.entryCat,item:$('eItem').value.trim(),amount:amt,
    from:S.entryType==='รายรับ'?($('eWho').value||''):'',forWho:S.entryType==='รายจ่าย'?($('eWho').value||''):'',
    paidBy:S.entryType==='รายจ่าย'&&$('ePaid')?$('ePaid').value:'',method:$('eMeth').value,note:$('eNote').value.trim(),store:$('eStore').value.trim()};
  try{
    if(S.editId)LOCAL.updateLedger(Object.assign({id:S.editId},payload));
    else LOCAL.addLedger(payload);
    if(payload.date)S.selDay=payload.date;
    closeModal();toast('บันทึกแล้ว '+baht(amt));refreshViews();
    if(typeof scheduleSync==='function')scheduleSync();
  }catch(e){toast(e.message||e);}
}
function removeEntry(id){
  if(!confirm('ลบรายการนี้?'))return;
  LOCAL.deleteLedger(id);closeModal();toast('ลบแล้ว');refreshViews();
  if(typeof scheduleSync==='function')scheduleSync();
}

function setSumMode(m){
  S.sumMode=m;
  document.querySelectorAll('#sumSeg button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  renderSum();
}
function sumRange(){
  const a=S.sumAnchor||S.today;
  if(S.sumMode==='week'){const from=mondayOf(a);return {from,to:addDays(from,6)};}
  if(S.sumMode==='month'){const ym=a.slice(0,7);const [y,m]=ym.split('-').map(Number);const last=new Date(y,m,0).getDate();return {from:ym+'-01',to:ym+'-'+pad(last)};}
  return {from:a,to:a};
}
function sumMove(n){
  const a=S.sumAnchor||S.today;
  if(S.sumMode==='day')S.sumAnchor=addDays(a,n);
  else if(S.sumMode==='week')S.sumAnchor=addDays(mondayOf(a),n*7);
  else{const [y,m]=a.slice(0,7).split('-').map(Number);const d=new Date(y,m-1+n,1);S.sumAnchor=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-01';}
  renderSum();
}
function trendBuckets(from,to){
  const out=[];
  if(S.sumMode==='month'){
    let d=from,w=1;while(d<=to){const end=addDays(d,6)>to?to:addDays(d,6);const tot=rangeTotals(d,end);out.push({k:d,label:'ส'+w,inc:tot.inc,exp:tot.exp});d=addDays(end,1);w++;}
  }else if(S.sumMode==='week'){
    for(let i=0;i<7;i++){const d=addDays(from,i);const tot=dayTotals(d);out.push({k:d,label:['จ','อ','พ','พฤ','ศ','ส','อา'][i],inc:tot.inc,exp:tot.exp});}
  }else{
    for(let i=6;i>=0;i--){const d=addDays(to,-i);const tot=dayTotals(d);out.push({k:d,label:String(Number(d.slice(8))),inc:tot.inc,exp:tot.exp});}
  }
  return out;
}
function trendSVG(rows){
  const W=320,H=168,padL=8,padB=24,padT=10;
  const mx=Math.max(1,...rows.map(r=>Math.max(r.inc,r.exp)));
  const bw=Math.max(8,(W-padL*2)/rows.length);
  const bars=rows.map((r,i)=>{
    const x=padL+i*bw,hIn=r.inc/mx*(H-padT-padB),hEx=r.exp/mx*(H-padT-padB);
    return `<rect x="${x+bw*0.12}" y="${H-padB-hIn}" width="${bw*0.34}" height="${hIn}" rx="2" fill="#2F7D57"/>
      <rect x="${x+bw*0.50}" y="${H-padB-hEx}" width="${bw*0.34}" height="${hEx}" rx="2" fill="#B5523A"/>
      <text x="${x+bw/2}" y="${H-6}" text-anchor="middle" font-size="9" fill="#7A6E62">${esc(r.label)}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="รับเทียบกับจ่าย">${bars}</svg>
    <div class="muted" style="display:flex;gap:12px;margin-top:4px"><span class="in-c">■ รับ</span><span class="out-c">■ จ่าย</span></div>`;
}
function renderSum(){
  S.sumAnchor=S.sumAnchor||S.today;
  const {from,to}=sumRange();
  const tot=rangeTotals(from,to);
  $('sInc').textContent=baht(tot.inc);$('sExp').textContent=baht(tot.exp);$('sBal').textContent=baht(tot.bal);
  if(S.sumMode==='day')$('sumTitle').textContent=thDate(from,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  else if(S.sumMode==='week')$('sumTitle').textContent=thDate(from)+' – '+thDate(to);
  else $('sumTitle').textContent=thDate(from,{month:'long',year:'numeric'});
  $('sumTrend').innerHTML=trendSVG(trendBuckets(from,to));
  const cats={};
  entriesBetween(from,to).filter(r=>r['ประเภท']!=='รายรับ').forEach(r=>{const k=r['หมวดหมู่']||'อื่นๆ';cats[k]=(cats[k]||0)+num_(r['จำนวนเงิน (บาท)']);});
  const list=Object.entries(cats).sort((a,b)=>b[1]-a[1]);
  const mx=Math.max(1,...list.map(x=>x[1]));
  $('sumCats').innerHTML=list.length?list.map(([k,v])=>`<div class="catbar"><div class="top"><span>${esc(k)}</span><span class="money out-c">${baht(v)}</span></div><div class="track"><i style="width:${v/mx*100}%"></i></div></div>`).join(''):'<div class="empty">ช่วงนี้ยังไม่มีรายจ่าย</div>';
  const rows=entriesBetween(from,to);
  $('sumList').innerHTML=rows.length?rows.map(ledRow).join(''):'<div class="empty">ช่วงนี้ยังไม่มีรายการ</div>';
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
  S.lists=DB.lists;S.today=todayStr_();S.calM=S.today.slice(0,7);S.selDay=S.today;S.sumAnchor=S.today;
  S.entryCat=(S.lists['หมวดรายจ่าย']||[])[0]||'อื่นๆ';
  $('todayTxt').textContent=thDate(S.today,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  renderHome();
}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
boot();
