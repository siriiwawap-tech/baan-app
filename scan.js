/* Receipt/slip scanner extracted from v27. iOS memory pipeline kept. */

/* ---- v4.js 10-13 ---- */
const MEM=()=>DB.members||[];
const memOf=n=>MEM().find(m=>m.name===n);
function avatar(n,cls){const m=typeof n==='object'?n:memOf(n);if(!m)return `<span class="av ${cls||''}">🏠</span>`;
  return `<span class="av ${cls||''}">${m.photo?`<img src="${m.photo}" alt="">`:esc(m.emoji||'🙂')}</span>`;}

/* ---- v4.js 80-89 ---- */
async function decodeImg(file){
  if(window.createImageBitmap){try{const bm=await createImageBitmap(file,{imageOrientation:'from-image'});return {src:bm,w:bm.width,h:bm.height};}catch(e){try{const bm=await createImageBitmap(file);return {src:bm,w:bm.width,h:bm.height};}catch(e2){}}}
  return await new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{res({src:img,w:img.naturalWidth,h:img.naturalHeight});setTimeout(()=>URL.revokeObjectURL(u),1000);};
    img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error(/heic|heif/i.test(file.type+file.name)?'เปิดรูป HEIC ไม่ได้ในเบราว์เซอร์นี้ ลองตั้งกล้องเป็น “เข้ากันได้มากที่สุด” หรือแคปหน้าจอรูปแทน':'อ่านรูปไม่ได้'));};img.src=u;});}
async function compressImg(file,max,q){const d=await decodeImg(file);const s=Math.min(1,max/Math.max(d.w,d.h));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(d.w*s));c.height=Math.max(1,Math.round(d.h*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(d.src,0,0,c.width,c.height);
  if(d.src.close)try{d.src.close();}catch(e){}return {url:c.toDataURL('image/jpeg',q),canvas:c};}
function squareThumb(file,size){return compressImg(file,600,.9).then(({canvas})=>{const c=document.createElement('canvas');c.width=c.height=size;const s=Math.min(canvas.width,canvas.height);
  c.getContext('2d').drawImage(canvas,(canvas.width-s)/2,(canvas.height-s)/2,s,s,0,0,size,size);return c.toDataURL('image/jpeg',.72);});}
function memPhoto(inp){const f=inp.files[0];if(!f)return;squareThumb(f,128).then(u=>{MEMPHOTO=u;prevMem();}).catch(e=>toast('😿 '+e.message));inp.value='';}

/* ---- v4.js 112-297 ---- */
/* ---------- receipt parser ---------- */
const TH_MON={'ม.ค':1,'มกรา':1,'ก.พ':2,'กุมภา':2,'มี.ค':3,'มีนา':3,'เม.ย':4,'เมษา':4,'พ.ค':5,'พฤษภา':5,'มิ.ย':6,'มิถุนา':6,'ก.ค':7,'กรกฎา':7,'ส.ค':8,'สิงหา':8,'ก.ย':9,'กันยา':9,'ต.ค':10,'ตุลา':10,'พ.ย':11,'พฤศจิกา':11,'ธ.ค':12,'ธันวา':12,
  jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function normYear(y){y=Number(y);if(y<100)y=y>=50?2500+y:2000+y;if(y>2400)y-=543;return y;}
function okDate(y,m,d){if(!(m>=1&&m<=12&&d>=1&&d<=31&&y>=2000&&y<=2100))return '';return y+'-'+pad(m)+'-'+pad(d);}
const STORES=[[/7\s*-?\s*e[l1]e[vu]en|เซเว่น|cp\s*all/i,'7-Eleven'],[/lotus|โลตัส/i,"Lotus's"],[/makro|แม็?คโคร/i,'Makro'],[/big\s*c|บิ๊กซี/i,'Big C'],[/tops|ท็อปส์/i,'Tops'],
  [/family\s*mart|แฟมิลี่/i,'FamilyMart'],[/lawson|ลอว์สัน/i,'Lawson 108'],[/watsons|วัตสัน/i,'Watsons'],[/boots|บู๊ทส์/i,'Boots'],[/ptt|ปตท/i,'PTT Station'],[/bangchak|บางจาก/i,'Bangchak'],
  [/shell|เชลล์/i,'Shell'],[/home\s*pro|โฮมโปร/i,'HomePro'],[/villa|วิลล่า/i,'Villa Market'],[/gourmet/i,'Gourmet Market'],[/cj\s*(more|express)?|ซีเจ/i,'CJ'],[/mr\.?\s*diy/i,'MR. DIY'],[/daiso|ไดโซ/i,'Daiso']];
function knownStore(t){for(const [re,n] of STORES)if(re.test(t))return n;return '';}
function parseReceipt(raw){
  const txt=String(raw||'').replace(/\u0E4D\u0E32/g,'\u0E33').replace(/[๐-๙]/g,c=>'๐๑๒๓๔๕๖๗๘๙'.indexOf(c)).replace(/\r/g,'');
  const lines=txt.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(l=>l.length>1);
  const out={date:'',store:'',total:0,items:[],raw:txt};let dl='';
  // date (first valid; supports BE yyyy, yy, Thai/English month names)
  for(const l of lines){let m=l.match(/\b(20\d{2}|25\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/),r='';
    if(m)r=okDate(normYear(m[1]),+m[2],+m[3]);
    if(!r&&(m=l.match(/(?:^|\D)(\d{1,2})\s?[\/\-.]\s?(\d{1,2})\s?[\/\-.]\s?(\d{4}|\d{2})(?!\d)/)))r=okDate(normYear(m[3]),+m[2],+m[1]);
    if(!r&&(m=l.match(/\b(\d{1,2})\s*([ก-๙]{1,3}\.\s?[ก-๙]\.?|[ก-๙]{4,9}|[A-Za-z]{3,9})\.?\s*(\d{4}|\d{2})\b/))){const key=m[2].replace(/\s/g,'').replace(/\.$/,'').toLowerCase();
      const k=Object.keys(TH_MON).find(x=>key.startsWith(x.toLowerCase())||key.startsWith(x.replace('.','')));if(k)r=okDate(normYear(m[3]),TH_MON[k],+m[1]);}
    if(r){out.date=r;dl=l;break;}}
  const amtRe=/(\d{1,3}(?:,\d{3})+|\d+)\s?[.,]\s?(\d{2})(?!\d)/g;
  const amts=l=>{const a=[];let m;amtRe.lastIndex=0;while((m=amtRe.exec(l)))a.push(Number(m[1].replace(/,/g,'')+'.'+m[2]));
    if(!a.length){const t=l.match(/(?:^|\s)(\d{1,6})\s*(?:บาท|฿|-)?\s*$/);if(t&&!/\d{7,}/.test(l))a.push(Number(t[1]));}return a;};
  const TOT=/(ยอดรวม|รวมทั้งสิ้น|[ยมบ]อดสุทธิ|สุทธิ|รวมเงิน|ยอดชำระ|ทั้งสิ้น|grand\s*total|total|net|amount\s*due|รวม)/i;
  const STRONG=/(สุทธิ|ยอดชำระ|รวมทั้งสิ้น|ทั้งสิ้น|grand\s*total|net\s*total|amount\s*due|total\s*due)/i;
  const NOT=/(ภาษี|vat|ทอน|change|เงินสด|cash|รับเงิน|ส่วนลด|discount|ก่อนภาษี|จำนวนชิ้น|qty|items?\s*:|วอลเล็ท|wallet|true\s*money|ทรู|บัตร|card)/i;
  const SKIP=/(โทร|tel|เลขประจำตัว|tax|เลขที่|no\.|pos|วันที่|date|เวลา|time|ใบเสร็จ|receipt|invoice|ขอบคุณ|thank|สาขา|branch|พนักงาน|cashier|ที่อยู่|www|@\w|id#|#\d|member|สมาชิก|แต้ม|คะแนน|point|stamp|หมดอายุ|counter|service|payat)/i;
  let totIdx=-1,best=0,strong=0,sIdx=-1;
  lines.forEach((l,i)=>{if(TOT.test(l)&&!NOT.test(l)){const a=amts(l).filter(v=>v>0);if(a.length){const v=Math.max(...a);if(STRONG.test(l)&&!strong){strong=v;sIdx=i;}if(v>=best){best=v;if(totIdx<0)totIdx=i;}}}});
  if(strong){best=strong;totIdx=totIdx<0?sIdx:Math.min(totIdx,sIdx);}
  if(!best){const all=lines.filter(l=>!SKIP.test(l)).flatMap(amts);best=all.length?Math.max(...all):0;}
  out.total=best;
  out.store=knownStore(lines.slice(0,6).join(' '));
  if(!out.store)for(const l of lines.slice(0,5)){const letters=(l.match(/[A-Za-zก-๙]/g)||[]).length;if(letters>=3&&!SKIP.test(l)&&!TOT.test(l)&&!/\d{4,}/.test(l)){out.store=l.replace(/[|*=_~]+/g,'').trim();break;}}
  const end=totIdx>=0?totIdx:lines.length;
  lines.slice(0,end).forEach((l,li)=>{if(li<2&&knownStore(l))return;if(l===dl||SKIP.test(l)||TOT.test(l)||NOT.test(l))return;const a=amts(l);if(!a.length)return;
    const price=a[a.length-1];if(!(price>0)||(best&&price>best*1.01))return;
    let qty=1,s=l;const q=s.match(/^([0-9lIi|!]{1,2})\s+(?=\D)/);if(q){const n=Number(q[1].replace(/[lIi|!]/g,'1'));if(n>0&&n<50)qty=n;s=s.slice(q[0].length);}
    let name=s.replace(amtRe,'').replace(/(?:^|\s)\d{1,6}\s*(?:บาท|฿|-)?\s*[NnTtVv]?\s*$/,'').replace(/\b\d+\s*[xX×@]\s*/g,'').replace(/^[@©®"'`.,:;\-\s]+/,'').replace(/[@฿:|*]+/g,' ').replace(/\s+/g,' ').trim();
    const letters=(name.match(/[A-Za-zก-๙]/g)||[]).length;if(letters<2)return;out.items.push({name,qty,price});});
  return out;}
function guessCat(p){const s=(p.store+' '+p.items.map(i=>i.name).join(' ')).toLowerCase();
  const R=[['อาหารสด',/ผัก|หมู|ไก่|ไข่|ปลา|กุ้ง|เนื้อ|ผลไม้|ตลาด|makro|แม็คโคร|นม/],['ของใช้ห้องน้ำ',/สบู่|แชมพู|ยาสีฟัน|ทิชชู|กระดาษชำระ|watsons|boots/],['ซักผ้า',/ผงซักฟอก|น้ำยาปรับผ้า|ซักผ้า/],
   ['ค่าน้ำดื่ม',/น้ำดื่ม|water/],['ค่าไฟ',/การไฟฟ้า|ไฟฟ้า|pea|mea/],['ค่าเน็ต',/true|ais|3bb|dtac|เน็ต|internet/],['เดินทาง',/ปตท|ptt|shell|bangchak|บางจาก|น้ำมัน|esso|caltex/],['ของแห้ง',/ข้าวสาร|บะหมี่|มาม่า|น้ำมันพืช|น้ำปลา|lotus|โลตัส|big ?c|บิ๊กซี|7-?eleven|เซเว่น|tops|ท็อปส์/]];
  const lst=S.lists['หมวดรายจ่าย']||[];for(const [c,re] of R)if(re.test(s)&&lst.includes(c))return c;return lst.includes('อื่นๆ')?'อื่นๆ':lst[0];}

/* ---------- scanner flow ---------- */
function startScan(){openModal(`<h3 style="text-align:center">🧾 สแกนบิล</h3><p class="muted" style="text-align:center">อยากใช้รูปจากไหนดี? 🐣</p>
  <div class="pickgrid"><label for="scanFile" class="bigscan" role="button" onclick="scanPick('cam',1)"><span class="cam">📷</span><b>ถ่ายรูป</b></label><label for="scanLib" class="bigscan lib" role="button" onclick="scanPick('lib',1)"><span class="cam">🖼️</span><b>เลือกจากคลังรูป</b></label></div>
  <button class="btn full ghost" onclick="closeModal()">ยกเลิก</button>`);}
function scanPick(src,viaLabel){if(!viaLabel){const inp=$(src==='lib'?'scanLib':'scanFile');try{inp.value='';}catch(e){}inp.click();}gdbg({scan:'pick',src});setTimeout(()=>{closeModal();},250);}
function loadScan(){if(!$('scanRecent'))return;const rows=DB.led.filter(r=>r['ใบเสร็จ']||r['ร้านค้า']||/สแกนบิล|สลิปโอนเงิน/.test(r['หมายเหตุ']||'')).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))||String(b['วันที่']).localeCompare(String(a['วันที่']))).slice(0,8);
  $('scanRecent').innerHTML=rows.length?rows.map(ledRow).join(''):emptyMsg('🧾','ยังไม่เคยสแกนบิล');}
function loadTesseract(){if(window.Tesseract)return Promise.resolve();return new Promise((res,rej)=>{const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';s.onload=res;s.onerror=()=>rej(new Error('โหลดตัวอ่านบิลไม่ได้ (ต้องต่อเน็ต)'));document.head.appendChild(s);});}
function prog(label,p){$('scanProg').innerHTML=`<div class="loader"><span class="pencil">🖍️</span><div>${esc(label)}</div><div class="bar b"><i style="width:${Math.round((p||0)*100)}%"></i></div><small>${Math.round((p||0)*100)}%</small></div>`;}
const GKEY='hm_gemini_key',GMODEL='hm_gemini_model',GAPI='https://generativelanguage.googleapis.com/v1beta/';
const GEM_FALLBACK=['gemini-3.8-flash','gemini-3.5-flash','gemini-flash-latest','gemini-3.5-flash-lite','gemini-2.5-flash','gemini-2.5-flash-lite'];
const cleanKey=k=>String(k||'').replace(/[\s\u200B-\u200D\uFEFF]+/g,'');
function geminiKey(){try{return cleanKey(localStorage.getItem(GKEY));}catch(e){return '';}}
let GEM_STEP=()=>{};
async function gFetch(url,opt,ms,label){const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms);
  try{const r=await fetch(url,Object.assign({},opt,{signal:ac.signal}));let txt='';try{txt=await r.text();}catch(e){}
    let j={};try{j=txt?JSON.parse(txt):{};}catch(e){j={_raw:txt};}
    if(!r.ok){const e=new Error(`${label} ผิดพลาด HTTP ${r.status}: ${(j.error&&j.error.message)||String(txt).slice(0,160)||r.statusText}`);e.status=r.status;e.apiMsg=(j.error&&j.error.message)||'';throw e;}
    return j;}
  catch(e){if(e.name==='AbortError'){const x=new Error(`${label} หมดเวลา (เกิน ${Math.round(ms/1000)} วินาที) – เน็ตช้าหรือถูกบล็อก`);x.timeout=true;throw x;}
    if(e.status)throw e;const x=new Error(`${label} เชื่อมต่อไม่ได้: ${e.message||e}`);x.network=true;throw x;}
  finally{clearTimeout(t);}}
const verNum=n=>{const m=n.match(/gemini-(\d+(?:\.\d+)?)/);return m?parseFloat(m[1]):0;};
async function listGeminiModels(key){const all=[];let tok='';
  for(let page=0;page<3;page++){const j=await gFetch(`${GAPI}models?pageSize=1000${tok?'&pageToken='+encodeURIComponent(tok):''}`,{headers:{'x-goog-api-key':key}},10000,'ดึงรายชื่อโมเดล');
    (j.models||[]).forEach(m=>all.push(m));if(!j.nextPageToken||j.nextPageToken===tok)break;tok=j.nextPageToken;}
  const ms=all.filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>String(m.name).replace(/^models\//,''))
    .filter((n,i,a)=>a.indexOf(n)===i&&/gemini-.*flash/i.test(n)&&!/image|tts|live|embedding|audio|native|thinking/i.test(n));
  const stable=ms.filter(n=>!/preview|exp/i.test(n)),pool=stable.length?stable:ms;
  return pool.sort((a,b)=>verNum(b)-verNum(a)||(/lite/.test(a)-/lite/.test(b))||a.length-b.length);}
const isGone=e=>e.status===404||/no longer available|not found|is not supported|deprecated|unknown model/i.test(e.apiMsg||e.message||'');
const isBusy=e=>e&&(e.status===429||e.status===500||e.status===503||/high demand|overloaded|rate limit|unavailable|try again later|resource exhausted/i.test(e.apiMsg||e.message||''));
function friendlyGeminiError(e){
  const msg=String((e&& (e.apiMsg||e.message))||e||'');
  if(typeof navigator!=='undefined'&&navigator.onLine===false)return 'ไม่มีอินเทอร์เน็ต ต่อเน็ตแล้วลองใหม่';
  if(e&&(e.status===401||e.status===403)||/api key not valid|invalid api key|permission denied|API_KEY/i.test(msg))return 'คีย์ Gemini ใช้ไม่ได้ ตรวจที่ตั้งค่า';
  if(/quota|billing|exceeded your current|RESOURCE_EXHAUSTED/i.test(msg)&&!/high demand|overloaded/i.test(msg))return 'โควตา Gemini หมดแล้ว ลองใหม่ภายหลังหรือกรอกเอง';
  if(isBusy(e)||/HTTP 503|HTTP 429/.test(msg))return 'Gemini ไม่ว่างชั่วคราว ลองใหม่อีกครั้งได้';
  if(e&&e.timeout||/เกิน 120|หมดเวลา/.test(msg))return 'อ่านบิลนานเกินไป ลองใหม่หรือกรอกเองได้';
  if(e&&e.network||/เชื่อมต่อไม่ได้|Failed to fetch|network/i.test(msg))return 'เชื่อมต่อ Gemini ไม่ได้ ตรวจเน็ตแล้วลองใหม่';
  if(/ไม่ใช่ JSON|ไม่ส่งผลลัพธ์|อ่านยอดไม่ได้/.test(msg))return 'อ่านยอดจากรูปไม่สำเร็จ ลองใหม่หรือกรอกเองได้';
  if(e&&e.status===404||/not found|no longer available/i.test(msg))return 'โมเดลอ่านบิลใช้ไม่ได้ชั่วคราว ลองใหม่อีกครั้ง';
  return 'อ่านบิลอัตโนมัติไม่สำเร็จ ลองใหม่หรือกรอกเองได้';
}
function thinkCfg(model){
  const m=String(model||'');
  if(/gemini-3/i.test(m)||/flash-latest/i.test(m))return {thinkingLevel:'LOW'};
  if(/gemini-2\.5/i.test(m))return {thinkingBudget:0};
  return null;
}
function replyText(j){
  const parts=(((j||{}).candidates||[])[0]||{}).content;
  const arr=(parts&&parts.parts)||[];
  return arr.filter(p=>p&&!p.thought).map(p=>p.text||'').join('').trim();
}
function scanAmount(v){
  if(typeof v==='number'&&isFinite(v))return v;
  const n=Number(String(v==null?'':v).replace(/,/g,'').replace(/[^\d.]/g,''));
  return isFinite(n)?n:0;
}
function scanDate(s){
  s=String(s||'').trim();
  const iso=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(iso){let y=+iso[1];if(y>2400)y-=543;return y+'-'+iso[2]+'-'+iso[3];}
  return (typeof parseReceipt==='function'&&parseReceipt(s).date)||'';
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const isSchemaErr=e=>e.status===400&&/schema|response_?mime|responseMimeType|generation_?config/i.test(e.apiMsg||'');
const suggested=e=>((e.apiMsg||e.message||'').match(/models\/([a-z0-9][a-z0-9.\-]*[a-z0-9])/gi)||[]).map(s=>s.replace(/^models\//i,''));
const GDBG=[];function gdbg(o){GDBG.push(new Date().toLocaleTimeString('th-TH')+' '+JSON.stringify(o));if(GDBG.length>60)GDBG.shift();const el=$('gemDbg');if(el)el.textContent=GDBG.join('\n');}
const shapeOf=b=>JSON.parse(JSON.stringify(b,(k,v)=>k==='data'&&typeof v==='string'?`<base64 ${v.length} chars>`:(k==='text'&&typeof v==='string'&&v.length>60?v.slice(0,60)+`…(${v.length})`:v)));
function geminiCall(model,key,body,ms,ver){ver=ver||'v1beta';return gFetch(`https://generativelanguage.googleapis.com/${ver}/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)},ms||45000,'Gemini ('+model+')');}
/* progressive simplification levels: 0 full+thinking off, 1 no thinkingConfig, 2 no generationConfig extras, 3 minimal {contents} */
const JSON_HINT='\n\nตอบเป็น JSON ล้วนเท่านั้น ไม่มีข้อความอื่น รูปแบบ {"date":"","store":"","total":0,"items":[{"name":"","qty":1,"price":0}],"category":""}';
function buildBody(base,lvl){const b=JSON.parse(JSON.stringify(base));const gc=b.generationConfig||{};
  if(gc.maxOutputTokens&&gc.maxOutputTokens<64)gc.maxOutputTokens=64;
  if(lvl===0){if(Object.keys(gc).length)b.generationConfig=gc;}
  else if(lvl===1){if(Object.keys(gc).length)b.generationConfig=gc;}
  else{const hadSchema=!!gc.responseSchema||gc.responseMimeType==='application/json';
    if(lvl===2){const g2={};if(gc.temperature!=null)g2.temperature=gc.temperature;if(Object.keys(g2).length)b.generationConfig=g2;else delete b.generationConfig;}
    else{Object.keys(b).forEach(k=>{if(k!=='contents')delete b[k];});b.contents=b.contents.map(c=>({parts:c.parts}));}
    if(hadSchema&&b.contents[0].parts[0].text)b.contents[0].parts[0].text+=JSON_HINT;}
  return b;}
const ATTEMPTS=[['v1beta',0],['v1beta',1],['v1beta',2],['v1beta',3],['v1',2],['v1',3]];
const cfgGet=()=>{try{return JSON.parse(localStorage.getItem('hm_gemini_cfg'))||{};}catch(e){return {};}};
const cfgSet=(m,i)=>{const c=cfgGet();c[m]=i;localStorage.setItem('hm_gemini_cfg',JSON.stringify(c));};
async function geminiGenerate(key,body,opt){opt=Object.assign({timeout:45000,maxModels:4,total:120000},opt||{});key=cleanKey(key);if(!key)throw new Error('ยังไม่มี API key');
  const deadline=Date.now()+opt.total,left=()=>deadline-Date.now();
  const queue=[],tried=new Set(),add=(arr,front)=>{arr=arr.filter(n=>n&&!tried.has(n)&&!queue.includes(n));front?queue.unshift(...arr):queue.push(...arr);};
  const cached=localStorage.getItem(GMODEL);if(cached)add([cached]);
  add(GEM_FALLBACK);
  let listed=false;const doList=async()=>{if(listed)return;listed=true;GEM_STEP('🔎 ค้นหาโมเดลที่ใช้ได้…');
    try{const ms=await listGeminiModels(key);const lite=ms.find(n=>/lite/.test(n)),full=ms.filter(n=>!/lite/.test(n));
      GEM_STEP('📋 พบ '+ms.length+' โมเดล: '+(ms[0]||'-'));gdbg({list:ms});
      add([full[0],lite,...['gemini-2.5-flash','gemini-flash-latest','gemini-2.5-flash-lite'].filter(n=>ms.includes(n)),full[1],...ms].filter(Boolean));}
    catch(e){GEM_STEP('⚠️ ใช้รายชื่อสำรอง');gdbg({listError:e.message});}
    add(GEM_FALLBACK);};
  await doList();
  let lastErr=null,models=0;
  for(let guard=0;guard<16;guard++){if(!queue.length){if(listed)break;await doList();if(!queue.length)break;}
    if(models>=opt.maxModels)break;const model=queue.shift();if(tried.has(model))continue;tried.add(model);models++;
    let ai=Math.min(ATTEMPTS.length-1,Number(cfgGet()[model])||0);
    while(ai<ATTEMPTS.length){if(left()<3000){lastErr=new Error('หมดเวลารวม ('+Math.round(opt.total/1000)+' วินาที)');break;}
      const [ver,lvl]=ATTEMPTS[ai],b=buildBody(body,lvl),ms=Math.min(opt.timeout,left()),t0=Date.now();
      if(lvl===0){const tc=thinkCfg(model);b.generationConfig=b.generationConfig||{};if(tc)b.generationConfig.thinkingConfig=tc;else delete b.generationConfig.thinkingConfig;}
      GEM_STEP('🤖 ลอง '+model+(ai?' (แบบง่าย '+ai+')':'')+'…');gdbg({req:{ver,model,lvl,body:shapeOf(b)}});
      let busyTries=0,ok=false;
      while(!ok){
        try{const j=await geminiCall(model,key,b,ms,ver);
          if(opt.accept){try{opt.accept(j,model);}catch(pe){pe.parseFail=true;throw pe;}}
          cfgSet(model,ai);localStorage.setItem(GMODEL,model);gdbg({ok:model,ver,lvl,sec:(Date.now()-t0)/1000});
          GEM_STEP('⚡ '+model+' ตอบใน '+((Date.now()-t0)/1000).toFixed(1)+' วิ');return {j,model};}
        catch(e){lastErr=e;gdbg({err:model,ver,lvl,status:e.status||null,msg:e.message});
          if(isBusy(e)&&busyTries<2&&left()>4000){busyTries++;GEM_STEP('⏳ '+model+' ไม่ว่าง ลองใหม่…');await sleep(700*busyTries);continue;}
          if(e.parseFail){GEM_STEP('↪ คำตอบอ่านไม่ครบ ลองโมเดลอื่น');gdbg({parseFail:model,msg:String(e.message||e)});break;}
          GEM_STEP('↪ สลับไปโมเดลอื่น');
          if(e.status===400&&!/no longer available|deprecated/i.test(e.apiMsg||"")){ai++;ok=true;continue;}
          break;}
      }
      if(!(lastErr&&lastErr.status===400))break;
    }
    if(left()<3000)break;
    if(lastErr&&(lastErr.status===401||lastErr.status===403))throw lastErr;
    if(model===localStorage.getItem(GMODEL))localStorage.removeItem(GMODEL);
    if(lastErr)add(suggested(lastErr),true);if(!listed)await doList();}
  const err=lastErr||new Error('ไม่พบโมเดล Gemini ที่ใช้ได้');
  err.friendly=friendlyGeminiError(err);throw err;}
const parseJsonLoose=t=>{try{return JSON.parse(t);}catch(e){const m=String(t).match(/\{[\s\S]*\}/);if(m){try{return JSON.parse(m[0]);}catch(e2){}}throw new Error('Gemini ตอบกลับไม่ใช่ JSON ที่อ่านได้');}};
function preprocess(canvas){let c=canvas;const mx=Math.max(c.width,c.height);
  if(mx<1200){const k=mx<600?3:2,u=document.createElement('canvas');u.width=c.width*k;u.height=c.height*k;const ux=u.getContext('2d');ux.imageSmoothingQuality='high';ux.drawImage(c,0,0,u.width,u.height);c=u;}
  const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height),p=d.data,h=new Array(256).fill(0),n=p.length/4;
  for(let i=0;i<p.length;i+=4){const g=(.299*p[i]+.587*p[i+1]+.114*p[i+2])|0;p[i]=g;h[g]++;}
  let lo=0,hi=255,acc=0;while(acc<n*.02&&lo<255)acc+=h[lo++];acc=0;while(acc<n*.4&&hi>0)acc+=h[hi--];
  hi=Math.max(hi,lo+40);for(let i=0;i<p.length;i+=4){let g=(p[i]-lo)*255/(hi-lo);g=g<0?0:g>255?255:g;g=255*Math.pow(g/255,1.6);p[i]=p[i+1]=p[i+2]=g;}
  x.putImageData(d,0,0);return c;}
function saveGemKey(){localStorage.removeItem(GMODEL);const v=cleanKey($('gemKey').value);if(v)localStorage.setItem(GKEY,v);else localStorage.removeItem(GKEY);$('gemKey').value='';showGemKey();toast(v?'บันทึก key แล้ว 🔐':'ลบ key แล้ว');}
function showGemKey(){const k=geminiKey(),gm=localStorage.getItem(GMODEL);if($('gemState'))$('gemState').textContent=k?'มี key แล้ว: '+k.slice(0,4)+'•••••••'+k.slice(-4)+(gm?' · โมเดล: '+gm:''):'ยังไม่มี key (จะใช้ตัวอ่านในเครื่อง)';}
async function testGemKey(){const k=cleanKey($('gemKey').value)||geminiKey();if(!k)return toast('ใส่ key ก่อนนะ');const st=$('gemState'),steps=[];
  GEM_STEP=m=>{steps.push(m);st.innerHTML=steps.map(esc).join('<br>');};GEM_STEP('⏳ เริ่มทดสอบ…');
  try{localStorage.removeItem(GMODEL);localStorage.removeItem('hm_gemini_cfg');const {model}=await geminiGenerate(k,{contents:[{parts:[{text:'ตอบว่า ok'}]}],generationConfig:{maxOutputTokens:64,temperature:0}},{timeout:30000,maxModels:4,total:90000});GEM_STEP('✅ ใช้งานได้ · โมเดล: '+model);}
  catch(e){GEM_STEP('❌ ใช้ไม่ได้: '+((e&&e.message)||e));}finally{GEM_STEP=()=>{};}}
/* ---------- Gemini: receipt OR bank slip ---------- */
function readGeminiDoc(j){
  const t=replyText(j);
  if(!t)throw new Error('Gemini ไม่ส่งผลลัพธ์ ('+(((j||{}).promptFeedback||{}).blockReason||'ว่าง')+')');
  const o=parseJsonLoose(t);
  o.total=scanAmount(o.total||o.amount||o.grandTotal);
  if(!(o.total>0))throw new Error('อ่านยอดไม่ได้');
  o._raw=t;return o;
}
function looksLikeSlip(o){
  if(o.docType==='slip')return true;
  const sl=o.slip||{};
  const s=[o.docType,o.store,sl.sender,sl.receiver,sl.senderBank,sl.receiverBank,sl.ref,sl.memo,o._raw].join(' ');
  return /สลิป|โอนเงิน|โอนสำเร็จ|พร้อมเพย์|promptpay|เลขที่รายการ|SCB|K\+|K PLUS|กสิกร|ไทยพาณิชย์|กรุงไทย|กรุงเทพ|กรุงศรี|ทีทีบี|ออมสิน|TrueMoney/i.test(s);
}
async function geminiReceipt(b64,key){const cats=S.lists['หมวดรายจ่าย']||[];
  const prompt=`อ่านรูปเอกสารการเงินภาษาไทยนี้ให้ครบ แล้วตอบ JSON ตาม schema เท่านั้น
รูปอาจเป็นภาพหน้าจอมือถือแนวตั้ง ตัวหนังสือเล็ก ให้อ่านทุกบรรทัดที่เห็น

แยกประเภท:
- docType = "slip" ถ้าเป็นสลิปโอนเงินหรือหลักฐานโอน จาก SCB EASY, K PLUS/KBank, Krungthai NEXT/เป๋าตัง, Bangkok Bank, Krungsri, TTB, GSB/MyMo, พร้อมเพย์, TrueMoney
- docType = "receipt" ถ้าเป็นใบเสร็จหรือบิลเงินสด พิมพ์หรือลายมือ
ถ้ามีโลโก้ธนาคาร คำว่า โอนเงินสำเร็จ ผู้โอน ผู้รับ จำนวนเงิน หรือเลขที่รายการ ให้เป็น slip เสมอ แม้เป็นภาพแคปหน้าจอ

วันที่:
- date เป็น YYYY-MM-DD ปี ค.ศ.
- ปี พ.ศ. ให้ลบ 543 เช่น 30 ธ.ค. 2569 = 2026-12-30, 30/12/69 = 2026-12-30
- time เป็น HH:MM ถ้ามี

สลิป:
- total = จำนวนเงินที่โอน ไม่ใช่ค่าธรรมเนียม และไม่ใช่ยอดคงเหลือ
- store = ชื่อผู้รับเงิน
- slip.sender ผู้โอน, slip.receiver ผู้รับ, slip.senderBank และ slip.receiverBank ชื่อธนาคาร
- slip.ref เลขที่รายการหรือรหัสอ้างอิง, slip.memo บันทึกช่วยจำหรือโน้ต
- items = []

ใบเสร็จ:
- total = ยอดสุทธิที่จ่าย
- store = ชื่อร้าน
- items = รายการสินค้า {name, qty, price} ข้ามภาษี เงินทอน แต้ม

category เลือกจากรายการนี้เท่านั้น: ${cats.join(', ')}
ถ้าเป็นสลิปและบันทึกช่วยจำบอกหมวดได้ ให้เลือกหมวดที่ใกล้ที่สุด`;
  const body={contents:[{parts:[{text:prompt},{inlineData:{mimeType:'image/jpeg',data:b64}}]}],
    generationConfig:{temperature:0.1,responseMimeType:'application/json',responseSchema:{type:'OBJECT',properties:{docType:{type:'STRING',enum:['receipt','slip']},date:{type:'STRING'},time:{type:'STRING'},store:{type:'STRING'},total:{type:'NUMBER'},
      items:{type:'ARRAY',items:{type:'OBJECT',properties:{name:{type:'STRING'},qty:{type:'NUMBER'},price:{type:'NUMBER'}},required:['name','price']}},
      slip:{type:'OBJECT',properties:{sender:{type:'STRING'},senderBank:{type:'STRING'},receiver:{type:'STRING'},receiverBank:{type:'STRING'},ref:{type:'STRING'},memo:{type:'STRING'}}},
      category:{type:'STRING'}},required:['total','docType']}}};
  const {j,model:m}=await geminiGenerate(key,body,{timeout:60000,maxModels:6,total:120000,accept:readGeminiDoc});
  const o=readGeminiDoc(j);const t=o._raw;
  const sl=o.slip||{},isSlip=looksLikeSlip(o);
  const receiver=sl.receiver||o.store||'';
  return {kind:isSlip?'slip':'receipt',date:scanDate(o.date),time:/^\d{1,2}:\d{2}/.test(o.time||'')?o.time.slice(0,5):'',
    store:isSlip?receiver:(o.store||''),total:o.total,
    items:isSlip?[]:(o.items||[]).filter(i=>scanAmount(i.price)>0).map(i=>({name:i.name,qty:Number(i.qty)||1,price:scanAmount(i.price)})),
    slip:isSlip?{sender:sl.sender||'',senderBank:normBank(sl.senderBank||''),receiver:receiver,receiverBank:normBank(sl.receiverBank||''),ref:String(sl.ref||'').replace(/\s/g,''),memo:sl.memo||''}:null,
    category:cats.includes(o.category)?o.category:'',raw:t,engine:'🤖 Gemini ('+m+')'};}
/* ---------- local bank slip parser ---------- */
const BANKS=[[/k\s*plus|kbank|kasikorn|กสิกร/i,'กสิกรไทย'],[/scb|ไทยพาณิชย์|siam commercial/i,'ไทยพาณิชย์'],[/krungthai|ktb|กรุงไทย|เป๋าตัง/i,'กรุงไทย'],[/bangkok\s*bank|bbl|กรุงเทพ|bualuang|บัวหลวง/i,'กรุงเทพ'],
  [/krungsri|กรุงศรี|bay\b|kma/i,'กรุงศรี'],[/ttb|ทีทีบี|ทหารไทย|ธนชาต/i,'ทีทีบี'],[/gsb|ออมสิน|mymo/i,'ออมสิน'],[/promptpay|พร้อมเพย์/i,'พร้อมเพย์'],[/true\s*money|ทรูมันนี่|ทรูวอลเล็ท/i,'TrueMoney'],
  [/uob|ยูโอบี/i,'UOB'],[/cimb|ซีไอเอ็มบี/i,'CIMB'],[/baac|ธ\.?ก\.?ส/i,'ธ.ก.ส.'],[/lh\s*bank|แลนด์/i,'LH Bank']];
function normBank(t){for(const [re,n] of BANKS)if(re.test(t))return n;return String(t||'').trim();}
function isSlipText(t){const s=String(t).replace(/\u0E4D\u0E32/g,'\u0E33');let k=0;[/โอนเงินสำเร็จ|รายการสำเร็จ|ทำรายการสำเร็จ|transfer\s*(successful|completed)|successful/i,/เลขที่รายการ|รหัสอ้างอิง|เลขที่อ้างอิง|ref(erence)?\s*(no|id|\.)/i,/จำนวน(เงิน)?|amount/i,/ค่าธรรมเนียม|fee/i,/(^|\n)\s*(จาก|from)\b|(^|\n)\s*(ไปยัง|ถึง|to)\b/i,/พร้อมเพย์|promptpay|xxx-?x|x{3,}/i]
  .forEach(r=>{if(r.test(s))k++;});return k>=3&&BANKS.some(([re])=>re.test(s))||k>=4;}
function parseSlip(raw){const txt=String(raw||'').replace(/\u0E4D\u0E32/g,'\u0E33').replace(/[๐-๙]/g,c=>'๐๑๒๓๔๕๖๗๘๙'.indexOf(c));const L=txt.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
  const base=parseReceipt(txt);const out={kind:'slip',date:base.date,time:'',store:'',total:0,items:[],slip:{sender:'',senderBank:'',receiver:'',receiverBank:'',ref:'',memo:''},raw:txt};
  const am=l=>{const m=l.match(/(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})/);return m?Number(m[1].replace(/,/g,'')+'.'+m[2]):0;};
  for(let i=0;i<L.length;i++){if(/จำนวน(เงิน)?|amount/i.test(L[i])&&!/ค่าธรรมเนียม|fee/i.test(L[i])){const v=am(L[i])||(L[i+1]?am(L[i+1]):0);if(v){out.total=v;break;}}}
  if(!out.total){const vs=L.filter(l=>!/ค่าธรรมเนียม|fee|คงเหลือ|balance/i.test(l)).map(am).filter(Boolean);out.total=vs.length?Math.max(...vs):0;}
  const tm=txt.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)(?::\d{2})?\s*(น\.|น|\b)/);if(tm)out.time=pad(+tm[1])+':'+tm[2];
  for(let i=0;i<L.length;i++){const m=L[i].match(/(เลขที่รายการ|รหัสอ้างอิง|เลขที่อ้างอิง|รหัสรายการ|ref(?:erence)?\.?\s*(?:no|id)?\.?)\s*[:：]?\s*([A-Za-z0-9]{6,})?/i);
    if(m){out.slip.ref=(m[2]||((L[i+1]||'').match(/[A-Za-z0-9]{6,}/)||[''])[0]);if(out.slip.ref)break;}}
  const who=(re)=>{for(let i=0;i<L.length;i++){const m=L[i].match(re);if(m){let n=(m[2]||'').trim();let j=i+1;if(!n||/^[:：]$/.test(n))n=L[j++]||'';
      const bankLine=[L[i],L[j]||'',L[j+1]||''].join(' ');return {name:n.replace(/^[:：]\s*/,'').replace(/\s*(xxx|x{2,}).*$/i,'').trim(),bank:normBank(bankLine)};}}return null;};
  const f=who(/^(จาก|from|ผู้โอน)(?=\s|[:：]|$)\s*[:：]?\s*(.*)$/i),t=who(/^(ไปยัง|ถึง|to|ผู้รับ(?:เงิน)?)(?=\s|[:：]|$)\s*[:：]?\s*(.*)$/i);
  if(f){out.slip.sender=f.name;out.slip.senderBank=BANKS.some(([re])=>re.test(f.bank))?f.bank:'';}
  if(t){out.slip.receiver=t.name;out.slip.receiverBank=BANKS.some(([re])=>re.test(t.bank))?t.bank:'';}
  if(!out.slip.senderBank)out.slip.senderBank=normBank(L.slice(0,4).join(' '))&&BANKS.some(([re])=>re.test(L.slice(0,4).join(' ')))?normBank(L.slice(0,4).join(' ')):'';
  const mm=txt.match(/(บันทึกช่วยจำ|memo|note|หมายเหตุ)\s*[:：]?\s*([^\n]+)/i);if(mm)out.slip.memo=mm[2].trim();
  out.store=out.slip.receiver;return out;}


/* ---- v4.js 298-301 ---- */
/* ---------- scan queue + robust inputs ---------- */
let SCAN=null,SCANQ=[],SCANN=0;
async function onScanFile(inp){}
function scanNext(){SCAN=null;$('scanForm').innerHTML='';if(!SCANQ.length){SCANN=0;return;}const f=SCANQ.shift();analyzeScan(f);}
async function analyzeScan(f){const pos=SCANN-SCANQ.length;
  try{const key=geminiKey();prog('กำลังเตรียมรูป…',.02);
    const big=await compressImg(f,key?1280:1600,key?.8:.9);const thumb=(await compressImg(f,400,.6)).url;let res=null,why='';
    if(key&&navigator.onLine!==false){try{const g0=Date.now();let gmsg='🤖 Gemini กำลังอ่าน…';const tick=()=>prog(gmsg+' ⏱️ '+Math.round((Date.now()-g0)/1000)+' วิ',Math.min(.95,.1+(Date.now()-g0)/120000));tick();const iv=setInterval(tick,1000);GEM_STEP=m=>{gmsg=m;tick();};
        try{res=await geminiReceipt(big.url.split(',')[1],key);}finally{clearInterval(iv);GEM_STEP=()=>{};}}catch(e){why='Gemini ใช้ไม่ได้ ('+(e.message||e)+') → ใช้ตัวอ่านในเครื่องแทน';}}
    if(!res){const c=preprocess(big.canvas);prog('กำลังโหลดตัวอ่านภาษาไทย…',.05);await loadTesseract();
      const w=await Tesseract.createWorker('tha+eng',1,{logger:m=>{if(m.status==='recognizing text')prog('กำลังอ่าน… ✏️',.3+m.progress*.7);else if(/load/.test(m.status))prog('กำลังโหลดภาษา (ครั้งแรกจะนานหน่อย)…',.05+(m.progress||0)*.25);}});
      try{await w.setParameters({preserve_interword_spaces:'1'});const r=await w.recognize(c);window.LAST_OCR=r.data.text;
        res=isSlipText(r.data.text)?parseSlip(r.data.text):Object.assign(parseReceipt(r.data.text),{kind:'receipt'});}finally{try{await w.terminate();}catch(e){}}
      res.engine='🖍️ Tesseract (ในเครื่อง)'+(key?'':' · ใส่ Gemini key ที่ ⚙️ ตั้งค่า เพื่อให้อ่านแม่นขึ้น');}
    SCAN=Object.assign({kind:'receipt',items:[],slip:null},res,{thumb,why,pos,type:'รายจ่าย'});
  }catch(e){toast('😿 '+(e.message||e));SCAN={kind:'receipt',date:'',store:'',total:0,items:[],thumb:'',raw:'',engine:'✋ กรอกเอง ('+(e.message||e)+')',pos,type:'รายจ่าย'};}
  $('scanProg').innerHTML='';renderScanForm();}
document.addEventListener('change',e=>{const t=e.target;if(t&&(t.id==='scanFile'||t.id==='scanLib'))onScanFile(t);},true);
window.addEventListener('error',e=>{try{toast('😿 เกิดข้อผิดพลาด: '+(e.message||e.error));}catch(x){}});
window.addEventListener('unhandledrejection',e=>{try{toast('😿 เกิดข้อผิดพลาด: '+((e.reason&&e.reason.message)||e.reason));}catch(x){}});

/* ---- v4.js 323-379 ---- */
function slipCat(p){const s=((p.slip&&(p.slip.receiver+' '+p.slip.memo))||'').toLowerCase();const lst=S.lists['หมวดรายจ่าย']||[];
  const R=[['ค่าไฟ',/ไฟฟ้า|pea|mea/],['ค่าน้ำดื่ม',/น้ำดื่ม|ประปา/],['ค่าเน็ต',/true|ais|3bb|dtac|เน็ต/],['ชำระหนี้',/บัตรเครดิต|สินเชื่อ|ผ่อน|ชำระหนี้/],['อาหารสด',/ตลาด|ผัก|หมู|ไก่|อาหาร/],['เดินทาง',/grab|bolt|แท็กซี่|น้ำมัน/]];
  for(const [c,re] of R)if(re.test(s)&&lst.includes(c))return c;return p.category||guessCat(p);}
function renderScanForm(){const p=SCAN,t=S.today||todayStr_(),isSlip=p.kind==='slip',inc=p.type==='รายรับ',sl=p.slip||{};
  const cats=(inc?S.lists['หมวดรายรับ']:S.lists['หมวดรายจ่าย'])||[];const cat=inc?cats[0]:(isSlip?slipCat(p):(p.category||guessCat(p)));
  const meth=isSlip?('โอนธนาคาร'+(sl.senderBank&&sl.senderBank!=='พร้อมเพย์'?' '+sl.senderBank:sl.senderBank==='พร้อมเพย์'?' (พร้อมเพย์)':'')):'';
  const ml=(S.lists['วิธีชำระ']||[]).slice();if(meth&&!ml.includes(meth))ml.unshift(meth);
  const remain=SCANQ.length;
  $('scanForm').innerHTML=`${p.thumb?`<img class="rcpt" src="${p.thumb}" alt="">`:''}
  <div class="demo">${isSlip?'<span class="kbadge">🏦 สลิปโอนเงิน</span> ':'<span class="kbadge r">🧾 ใบเสร็จ</span> '}${SCANN>1?`<b>ใบที่ ${p.pos}/${SCANN}</b> · `:''}อ่านโดย: <b>${esc(p.engine||'')}</b><br>ตรวจยอดก่อนบันทึก</div>
  <div class="seg" style="margin-top:8px"><button class="${inc?'out':'on out'}" onclick="scSetType('รายจ่าย')">💸 รายจ่าย</button><button class="${inc?'on in':'in'}" onclick="scSetType('รายรับ')">💰 รายรับ</button></div>
  <div class="row"><div><label>📅 วันที่</label><input id="scDate" type="date" value="${p.date||t}"></div>${isSlip?`<div style="flex:0 0 96px"><label>⏰ เวลา</label><input id="scTime" type="time" value="${esc(p.time||'')}"></div>`:''}</div>
  <label>💰 ${isSlip?'จำนวนเงินที่โอน':'ยอดรวม'}</label><input id="scTotal" type="number" inputmode="decimal" class="amount" style="font-size:22px" value="${p.total||''}">
  <label>${isSlip?(inc?'👤 ผู้โอน (จาก)':'👤 ผู้รับเงิน (ไปยัง)'):'🏪 ร้านค้า'}</label><input id="scStore" value="${esc(isSlip&&inc?(sl.sender||''):(p.store||''))}" placeholder="${isSlip?'ชื่อ':'ชื่อร้าน'}">
  ${isSlip?`<div class="row"><div><label>🏦 ผู้โอน</label><input id="scSender" value="${esc((sl.sender||'')+(sl.senderBank?' · '+sl.senderBank:''))}"></div><div><label>🏦 ผู้รับ</label><input id="scRecv" value="${esc((sl.receiver||'')+(sl.receiverBank?' · '+sl.receiverBank:''))}"></div></div>
   <div class="row"><div><label>🔖 เลขที่รายการ</label><input id="scRef" value="${esc(sl.ref||'')}"></div><div><label>📝 บันทึกช่วยจำ</label><input id="scMemo" value="${esc(sl.memo||'')}"></div></div>`:
   `<label>🧾 รายการในบิล</label><div id="scItems"></div><button class="btn sm ghost" onclick="scAddItem()">＋ เพิ่มรายการ</button>`}
  <label>🏷️ หมวดหมู่</label><select id="scCat">${opts(cats,cat)}</select>
  ${inc?memSelect('scFrom','💰 เงินจากใคร',''):`<div class="row"><div>${memSelect('scFor','🎁 ของใคร/จ่ายให้ใคร','')}</div><div>${memSelect('scPaid','👛 จ่ายโดย','')}</div></div>`}
  <label>💳 วิธีชำระ</label><select id="scMethod">${opts(ml,meth)}</select>
  <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" class="chk" id="scKeep" ${p.thumb?'checked':''}> เก็บรูปย่อไว้ด้วย</label>
  <button class="btn full" id="scSave" onclick="saveScan()">💾 บันทึกลงบัญชี${remain?' แล้วไปใบถัดไป':''}</button>
  ${remain?`<button class="btn full ghost" onclick="toast('ข้ามแล้ว');scanNext()">⏭️ ข้ามใบนี้ (เหลือ ${remain})</button>`:''}
  <button class="btn full ghost" onclick="SCANQ=[];scanNext()">ยกเลิก${remain?'ทั้งหมด':''}</button>
  ${p.raw?`<details style="margin-top:8px"><summary class="muted">ข้อความที่อ่านได้</summary><pre style="white-space:pre-wrap;font-size:12px">${esc(p.raw)}</pre></details>`:''}`;
  if(!isSlip)renderScItems();setTimeout(()=>{const el=$('scanForm');if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'start'});},50);}
function scKeepEdits(){const p=SCAN;if(!p)return;const g=id=>$(id)?$(id).value:undefined;p.date=g('scDate')||p.date;p.total=Number(g('scTotal'))||p.total;if(g('scTime')!==undefined)p.time=g('scTime');
  if(p.kind==='slip'){p.slip.ref=g('scRef');p.slip.memo=g('scMemo');}else if($('scStore'))p.store=g('scStore');}
function scSetType(t){scKeepEdits();SCAN.type=t;renderScanForm();}
function renderScItems(){if(!$('scItems'))return;$('scItems').innerHTML=SCAN.items.map((it,i)=>`<div class="itrow"><input value="${esc(it.name)}" oninput="SCAN.items[${i}].name=this.value"><input class="q" type="number" inputmode="numeric" value="${it.qty||1}" oninput="SCAN.items[${i}].qty=Number(this.value)" title="จำนวน"><input class="p" type="number" inputmode="decimal" value="${it.price}" oninput="SCAN.items[${i}].price=Number(this.value)"><button class="btn sm ghost" onclick="SCAN.items.splice(${i},1);renderScItems()">✕</button></div>`).join('')||'<div class="muted">ไม่พบรายการย่อย</div>';}
function scAddItem(){SCAN.items.push({name:'',qty:1,price:0});renderScItems();}
function shrinkDataUrl(u,max,q){return new Promise(res=>{if(!u)return res('');const i=new Image();i.onload=()=>{const s=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',q));};i.onerror=()=>res('');i.src=u;});}
async function saveScan(){const btn=$('scSave');try{
  const p=SCAN;if(!p)return;const amt=Number($('scTotal').value);if(!amt)return toast('ใส่จำนวนเงินก่อนนะ 💕');
  const isSlip=p.kind==='slip',inc=p.type==='รายรับ',date=$('scDate').value||todayStr_(),time=$('scTime')?$('scTime').value:'';
  const ref=isSlip?$('scRef').value.trim():'';const who=$('scStore').value.trim();
  if(isSlip){const dup=DB.led.find(r=>(ref&&r['เลขอ้างอิง']===ref)||(!ref&&num_(r['จำนวนเงิน (บาท)'])===amt&&r['วันที่']===date&&time&&r['เวลา']===time));
    if(dup&&!confirm('สลิปนี้ดูเหมือนบันทึกไปแล้ว ('+(dup['รายการ']||'')+' '+baht(dup['จำนวนเงิน (บาท)'])+')\nบันทึกซ้ำไหม?'))return toast('ไม่บันทึกซ้ำ 👍');}
  const its=isSlip?[]:p.items.filter(i=>i.name);
  const item=isSlip?(inc?'รับโอนจาก ':'โอนให้ ')+(who||'-'):(who?who+': ':'')+(its.map(i=>i.name).slice(0,4).join(', ')||'ตามบิล');
  const memo=isSlip?$('scMemo').value.trim():'';
  if(btn){btn.disabled=true;btn.textContent='⏳ กำลังบันทึก…';}
  const nid=newLedgerId();
  const row={_row:nid,id:String(nid),updatedAt:nowIso(),'วันที่':date,'ประเภท':inc?'รายรับ':'รายจ่าย','หมวดหมู่':$('scCat').value||'อื่นๆ','รายการ':item,'จำนวนเงิน (บาท)':amt,'วิธีชำระ':$('scMethod').value||'',
    'หมายเหตุ':isSlip?['สลิปโอนเงิน',memo,ref?'Ref '+ref:''].filter(Boolean).join(' · '):'สแกนบิล'};
  if(inc)row['เงินจากใคร']=$('scFrom').value;else{row['ของใคร/จ่ายให้ใคร']=$('scFor').value;row['จ่ายโดย']=$('scPaid').value;}
  if(isSlip){Object.assign(row,{'เวลา':time,'เลขอ้างอิง':ref,'ผู้โอน':$('scSender').value.trim(),'ผู้รับ':$('scRecv').value.trim(),'บันทึกช่วยจำ':memo});}
  else{row['ร้านค้า']=who;row['รายการย่อย']=its.map(i=>i.name+((i.qty||1)>1?' x'+i.qty:'')+' '+i.price).join(' | ');}
  let img=$('scKeep').checked?p.thumb:'';if(img)row['ใบเสร็จ']=img;
  DB.led.push(row);let saved=false,note='';
  for(const step of [0,1,2]){try{localStorage.setItem(LS_KEY,JSON.stringify(DB));saved=true;break;}
    catch(e){if(step===0&&img){img=await shrinkDataUrl(img,240,.5);row['ใบเสร็จ']=img;note=' (ย่อรูปเพิ่ม)';}else{delete row['ใบเสร็จ'];note=' (พื้นที่เต็ม ไม่ได้เก็บรูป)';}}}
  if(!saved){DB.led=DB.led.filter(r=>r!==row);throw new Error('พื้นที่ในเครื่องเต็ม บันทึกไม่ได้ ลองลบรูปบิลเก่าหรือสำรองข้อมูล');}
  try{scheduleSync();}catch(e){}
  toast('บันทึกแล้ว ✅ '+baht(amt)+note);
  if(SCANQ.length){scanNext();return;}
  SCAN=null;SCANN=0;$('scanForm').innerHTML='';HILITE=row._row;if(typeof refreshViews==='function')refreshViews();else go('home');
}catch(e){toast('😿 บันทึกไม่สำเร็จ: '+(e.message||e));if(btn){btn.disabled=false;btn.textContent='💾 บันทึกลงบัญชี';}}}

/* ---- v4.js 460-461 ---- */
function lightbox(src){let d=$('lbox');if(!d){d=document.createElement('div');d.id='lbox';d.onclick=()=>d.classList.remove('show');document.body.appendChild(d);}
  d.innerHTML=`<img src="${src}" alt=""><div class="lbx">✕ แตะเพื่อปิด</div>`;d.classList.add('show');}

/* ---- v4.js 683-858 ---- */
/* ---------- v22: robust iOS photo upload ---------- */
function readBytes(f){const viaFR=()=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error||new Error('FileReader'));r.readAsArrayBuffer(f);});
  const t=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))]);
  return (f.arrayBuffer?t(f.arrayBuffer(),15000):Promise.reject(new Error('no arrayBuffer'))).catch(e=>{gdbg({scan:'arrayBuffer fail',m:String(e&&e.message||e)});return t(viaFR(),15000);});}
function sniffType(buf,f){const b=new Uint8Array(buf.slice(0,12));if(b[0]===0x89&&b[1]===0x50)return 'image/png';if(b[0]===0xFF&&b[1]===0xD8)return 'image/jpeg';
  const s=String.fromCharCode(...b.slice(4,12));if(/ftyp(heic|heix|mif1|hevc)/.test(s))return 'image/heic';return f.type||'image/jpeg';}
decodeImg=async function(file){const errs=[];
  if(window.createImageBitmap){try{const bm=await createImageBitmap(file);return {src:bm,w:bm.width,h:bm.height};}catch(e){errs.push('bitmap:'+e.message);}}
  const viaImg=src=>new Promise((res,rej)=>{const img=new Image();img.onload=()=>res({src:img,w:img.naturalWidth,h:img.naturalHeight});img.onerror=()=>rej(new Error('img'));img.src=src;});
  const u=URL.createObjectURL(file);try{const r=await viaImg(u);setTimeout(()=>URL.revokeObjectURL(u),1500);return r;}catch(e){URL.revokeObjectURL(u);errs.push('blobURL');}
  try{const du=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(file);});return await viaImg(du);}catch(e){errs.push('dataURL');}
  gdbg({scan:'decode fail',type:file.type,size:file.size,errs});
  throw new Error(/heic|heif/i.test(file.type+file.name)?'เปิดรูป HEIC ไม่ได้ ลองแคปหน้าจอรูปนั้นแล้วเลือกใหม่ หรือตั้งกล้องเป็น “เข้ากันได้มากที่สุด”':'อ่านรูปนี้ไม่ได้ ('+(file.type||'ไม่ทราบชนิด')+')');};
onScanFile=async function(inp){let files=[];try{files=[...(inp.files||[])];}catch(e){}
  gdbg({scan:'change',id:inp.id,n:files.length,files:files.map(f=>[f.type,f.size,(f.name||'').slice(-12)])});if(!files.length)return;
  try{if(S.page!=='home')go('home');prog('📥 ได้รับรูปแล้ว กำลังเปิด…',.01);
    const blobs=[];for(const f of files){try{const buf=await readBytes(f);const type=sniffType(buf,f);blobs.push(new File([buf],f.name||('scan.'+type.split('/')[1]),{type}));}
      catch(e){gdbg({scan:'read fail',m:String(e&&e.message||e)});blobs.push(f);}}
    try{inp.value='';}catch(e){}
    const busy=SCANQ.length||SCAN;SCANQ.push(...blobs);SCANN+=blobs.length;if(!busy)scanNext();else{$('scanProg').innerHTML='';toast('เพิ่มเข้าคิว '+blobs.length+' รูป 🧾');}
  }catch(e){gdbg({scan:'pipeline fail',m:String(e&&e.message||e)});$('scanProg').innerHTML='';toast('😿 อัปโหลดรูปไม่สำเร็จ: '+(e.message||e));try{inp.value='';}catch(_){}}};
{const _as=analyzeScan;analyzeScan=async function(f){try{gdbg({scan:'analyze',type:f.type,size:f.size});await _as(f);}catch(e){gdbg({scan:'analyze fail',m:String(e&&e.message||e)});$('scanProg').innerHTML='';toast('😿 '+(e.message||e));}};}
document.addEventListener('click',e=>{const l=e.target.closest&&e.target.closest('label[for=scanFile],label[for=scanLib]');if(l){const i=$(l.htmlFor);if(i)try{i.value='';}catch(_){}}},true);

/* ---------- v23: review form ALWAYS appears after picking ---------- */
let SCAN_LOCK=null,SCANTOK=0;
function manualScan(f,why){const pos=SCANN-SCANQ.length;const o={kind:'receipt',date:S.today||todayStr_(),store:'',total:0,items:[],thumb:'',raw:'',engine:'✋ กรอกเอง'+(why?' ('+why+')':''),why:why||'',pos,type:'รายจ่าย'};
  SCAN_LOCK=o;SCAN=o;$('scanProg').innerHTML='';safeRenderForm();
  if(f)compressImg(f,400,.6).then(r=>{if(SCAN===o){o.thumb=r.url;const im=document.querySelector('#scanForm img');if(im)im.src=r.url;else{scKeepEdits&&scKeepEdits();safeRenderForm();}}}).catch(e=>gdbg({scan:'thumb fail',m:String(e.message||e)}));}
function safeRenderForm(){try{_rsf();if(!$('scanForm').innerHTML.trim())throw new Error('empty form');$('scanForm').scrollIntoView({behavior:'smooth',block:'start'});}
  catch(e){gdbg({scan:'form fail',m:String(e.message||e)});toast('😿 เปิดฟอร์มไม่ได้: '+(e.message||e));
    $('scanForm').innerHTML=`<div class="card"><h2>✋ กรอกเอง</h2><label>วันที่</label><input id="mfD" type="date" value="${S.today}"><label>รายการ/ร้าน</label><input id="mfS"><label>ยอดเงิน</label><input id="mfA" type="number" inputmode="decimal"><button class="btn full" onclick="saveManualMin()">💾 บันทึกลงบัญชี</button></div>`;}}
function saveManualMin(){const a=num_($('mfA').value);if(!a)return toast('ใส่ยอดเงินก่อนนะ');try{LOCAL.addLedger({date:$('mfD').value,type:'รายจ่าย',category:'อื่นๆ',item:$('mfS').value||'สแกนบิล',amount:a,note:'สแกนบิล (กรอกเอง)'});toast('บันทึกแล้ว '+baht(a));SCAN_LOCK=null;scanNext();loadScan();if(typeof renderHome==='function')renderHome();}catch(e){toast('บันทึกไม่สำเร็จ: '+(e.message||e));}}
const _rsf=renderScanForm;renderScanForm=function(){if(SCAN_LOCK&&SCAN!==SCAN_LOCK){gdbg({scan:'late result ignored'});SCAN=SCAN_LOCK;return;}safeRenderForm();};
{const _an=analyzeScan;analyzeScan=async function(f){const tok=++SCANTOK;SCAN_LOCK=null;const T=geminiKey()?130000:90000,t0=Date.now();
  const skip=()=>{if(SCANTOK!==tok||$('scanForm').innerHTML.trim())return;SCANTOK++;manualScan(f,'อ่านอัตโนมัติไม่ทัน');toast('อ่านบิลนานเกินไป เปิดฟอร์มให้กรอกเองนะ ✋');};
  window.scanSkip=()=>{gdbg({scan:'user skip'});skip();};
  const timer=setTimeout(skip,T);
  const iv=setInterval(()=>{if(SCANTOK!==tok){clearInterval(iv);return;}const p=$('scanProg');if(p&&p.innerHTML&&!p.querySelector('.skipbtn'))p.insertAdjacentHTML('beforeend',`<button class="btn sm ghost skipbtn" style="margin-top:6px" onclick="scanSkip()">✋ ข้าม ไปกรอกเอง</button>`);},500);
  try{await _an(f);}catch(e){gdbg({scan:'analyze threw',m:String(e.message||e)});}
  clearTimeout(timer);clearInterval(iv);
  if(SCANTOK===tok&&!$('scanForm').innerHTML.trim()){manualScan(f,'อ่านอัตโนมัติไม่สำเร็จ');}
  if(SCAN&&!SCAN.thumb&&SCANTOK===tok){const o=SCAN;compressImg(f,400,.6).then(r=>{if(SCAN===o&&!o.thumb){o.thumb=r.url;try{scKeepEdits();}catch(e){}SCAN_LOCK=o;safeRenderForm();}}).catch(e=>gdbg({scan:'thumb fail',m:String(e.message||e)}));}
  gdbg({scan:'analyze done',ms:Date.now()-t0,form:!!$('scanForm').innerHTML.trim()});};}
{const _sv=saveScan;saveScan=function(){gdbg({scan:'save click',total:SCAN&&SCAN.total});const n=DB.led.length;let r;try{r=_sv.apply(this,arguments);}catch(e){gdbg({scan:'save threw',m:String(e.message||e)});toast('😿 บันทึกไม่สำเร็จ: '+(e.message||e));}
  Promise.resolve(r).then(()=>{gdbg({scan:'saved',added:DB.led.length-n});if(DB.led.length>n)SCAN_LOCK=null;});return r;};}
{const _sn=scanNext;scanNext=function(){SCAN_LOCK=null;return _sn.apply(this,arguments);};}

/* ---------- v24: memory-light images, crash-safe scan, always-on sync ---------- */
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const STANDALONE=!!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches));
function plog(o){try{const k='hm_scanlog',a=JSON.parse(localStorage.getItem(k)||'[]');a.push(new Date().toLocaleTimeString('th-TH')+' '+(typeof o==='string'?o:JSON.stringify(o)));localStorage.setItem(k,JSON.stringify(a.slice(-25)));}catch(e){}}
{const _g=gdbg;gdbg=function(o){if(o&&o.scan)plog(o);return _g(o);};}
try{const a=JSON.parse(localStorage.getItem('hm_scanlog')||'[]');if(a.length){GDBG.push('— log ก่อนหน้า —',...a.slice(-12));const el=$('gemDbg');if(el)el.textContent=GDBG.join('\n');}}catch(e){}
const IMG_MAX=1280,IMG_PX=2e6;
function fitDims(w,h,max){let s=Math.min(1,max/Math.max(w,h));if(w*h*s*s>IMG_PX)s=Math.sqrt(IMG_PX/(w*h));return [Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s))];}
function freeCanvas(c){try{c.width=c.height=0;}catch(e){}}
// Every image decode in the app goes through here: never builds a full-res canvas.
decodeImg=async function(file,max){max=max||IMG_MAX;const c=document.createElement('canvas'),x=()=>c.getContext('2d');
  if(!IOS&&window.createImageBitmap){try{let bm=await createImageBitmap(file,{resizeWidth:max,resizeQuality:'medium'});
      if(bm.height>max){const w2=Math.round(bm.width*max/bm.height);bm.close();bm=await createImageBitmap(file,{resizeHeight:max,resizeQuality:'medium'});}
      const [w,h]=fitDims(bm.width,bm.height,max);c.width=w;c.height=h;x().drawImage(bm,0,0,w,h);bm.close();return {src:c,w,h};}catch(e){}}
  const u=URL.createObjectURL(file);const img=new Image();img.decoding='async';
  try{await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error('img'));img.src=u;});
    const [w,h]=fitDims(img.naturalWidth,img.naturalHeight,max);c.width=w;c.height=h;x().drawImage(img,0,0,w,h);return {src:c,w,h};}
  catch(e){gdbg({scan:'decode fail',type:file.type,size:file.size});throw new Error(/heic|heif/i.test(file.type+file.name)?'เปิดรูป HEIC ไม่ได้ ลองแคปหน้าจอรูปนั้นแล้วเลือกใหม่':'อ่านรูปนี้ไม่ได้ ('+(file.type||'?')+')');}
  finally{URL.revokeObjectURL(u);img.onload=img.onerror=null;img.src='';}};
compressImg=async function(file,max,q){const d=await decodeImg(file,Math.max(max,1));let c=d.src;
  if(Math.max(d.w,d.h)>max){const [w,h]=fitDims(d.w,d.h,max);const c2=document.createElement('canvas');c2.width=w;c2.height=h;const g=c2.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(c,0,0,w,h);freeCanvas(c);c=c2;}
  return {url:c.toDataURL('image/jpeg',q),canvas:c};};
const toBlob=(c,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('toBlob')),'image/jpeg',q));
const blobB64=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(r.error);r.readAsDataURL(b);});
async function smallJpeg(file){const d=await decodeImg(file,IMG_MAX);const c=d.src;const g=document.createElement('canvas');g.width=c.width;g.height=c.height;const x=g.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,g.width,g.height);x.drawImage(c,0,0);freeCanvas(c);
  const b=await toBlob(g,.8);freeCanvas(g);return b;}
function scanFit(w,h){
  const long=Math.max(w,h),short=Math.min(w,h);
  let s=1;
  if(short<1000&&long>0)s=Math.min(1.15,1000/short);
  if(long*s>2200)s=2200/long;
  if(w*h*s*s>2.8e6)s=Math.sqrt(2.8e6/(w*h));
  return [Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s))];
}
async function scanJpeg(file){
  const d=await decodeImg(file,2200);const c=d.src;
  const [w,h]=scanFit(c.width,c.height);
  const g=document.createElement('canvas');g.width=w;g.height=h;const x=g.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(c,0,0,w,h);freeCanvas(c);
  const b=await toBlob(g,.86);freeCanvas(g);return b;
}
if(IOS&&STANDALONE){const l=$('scanLib');if(l)l.removeAttribute('multiple');}
onScanFile=async function(inp){let files=[];try{files=[...(inp.files||[])];}catch(e){}
  plog({scan:'picked',id:inp.id,n:files.length,f:files.map(f=>[f.type,Math.round(f.size/1024)+'KB'])});if(!files.length)return;
  try{if(S.page!=='home')go('home');prog('📥 ได้รับรูปแล้ว กำลังย่อรูป…',.02);const out=[];
    for(let i=0;i<files.length;i++){prog(`📐 ย่อรูป ${i+1}/${files.length}…`,.03);try{const b=await smallJpeg(files[i]);out.push(b);plog({scan:'shrunk',kb:Math.round(b.size/1024)});}
      catch(e){toast('😿 '+(e.message||e));plog({scan:'shrink fail',m:String(e.message||e)});}await new Promise(r=>setTimeout(r,30));}
    try{inp.value='';}catch(e){}
    if(!out.length){$('scanProg').innerHTML='';return;}
    const busy=SCANQ.length||SCAN;SCANQ.push(...out);SCANN+=out.length;if(!busy)scanNext();else{$('scanProg').innerHTML='';toast('เพิ่มเข้าคิว '+out.length+' รูป 🧾');}
  }catch(e){plog({scan:'pipeline fail',m:String(e.message||e)});$('scanProg').innerHTML='';toast('😿 อัปโหลดรูปไม่สำเร็จ: '+(e.message||e));}};
let SCAN_BLOB=null;
function saveDraft(){try{if(SCAN){scKeepEdits&&$('scDate')&&scKeepEdits();const o=Object.assign({},SCAN);delete o.raw;localStorage.setItem('hm_scan_draft',JSON.stringify(o));}}catch(e){}}
const clearDraft=()=>{try{localStorage.removeItem('hm_scan_draft');}catch(e){}};
async function runTess(f){const d=await decodeImg(f,1600);const c=preprocess(d.src);prog('กำลังโหลดตัวอ่านภาษาไทย…',.05);await loadTesseract();
  const w=await Tesseract.createWorker('tha+eng',1,{logger:m=>{if(m.status==='recognizing text')prog('กำลังอ่าน… ✏️',.3+m.progress*.7);else if(/load/.test(m.status))prog('กำลังโหลดภาษา (ครั้งแรกจะนานหน่อย)…',.1);}});
  try{await w.setParameters({preserve_interword_spaces:'1'});const r=await w.recognize(c);window.LAST_OCR=r.data.text;
    const res=isSlipText(r.data.text)?parseSlip(r.data.text):Object.assign(parseReceipt(r.data.text),{kind:'receipt'});res.engine='🖍️ Tesseract (ในเครื่อง)';return res;}
  finally{try{await w.terminate();}catch(e){}freeCanvas(c);freeCanvas(d.src);}}
analyzeScan=async function(f){const pos=SCANN-SCANQ.length,tok=++SCANTOK;SCAN_BLOB=f;SCAN_LOCK=null;let res=null,why='',thumb='';plog({scan:'analyze',kb:Math.round(f.size/1024)});
  window.scanSkip=()=>{SCANTOK++;finish(null,'กรอกเอง');};
  const finish=(r,w)=>{const base={kind:'receipt',date:S.today||todayStr_(),store:'',total:0,items:[],slip:null,engine:'✋ กรอกเอง'+(w?' ('+w+')':'')};
    SCAN=Object.assign(base,r||{},{thumb,why:w||'',pos,type:(r&&r.type)||'รายจ่าย',canLocal:!r});SCAN_LOCK=SCAN;$('scanProg').innerHTML='';renderScanForm();
    if(!r){$('scanForm').insertAdjacentHTML('afterbegin',`<div class="failbox"><p>${esc(w||'อ่านบิลอัตโนมัติไม่สำเร็จ')}</p><button class="btn full sec" type="button" onclick="retryScan()">ลองอ่านอีกครั้ง</button></div><button class="btn full ghost" id="tessBtn" onclick="scanLocal()">ลองอ่านในเครื่อง</button>`);}
    saveDraft();plog({scan:'form',engine:SCAN.engine});};
  try{prog('กำลังเตรียมรูป…',.05);thumb=(await compressImg(f,240,.6)).url;const key=geminiKey();
    if(key&&navigator.onLine!==false){const g0=Date.now();let gm='🤖 Gemini กำลังอ่าน…';const tick=()=>{if(SCANTOK===tok)prog(gm+' ⏱️ '+Math.round((Date.now()-g0)/1000)+' วิ',Math.min(.95,.1+(Date.now()-g0)/120000));
        const p=$('scanProg');if(p&&!p.querySelector('.skipbtn'))p.insertAdjacentHTML('beforeend','<button class="btn sm ghost skipbtn" onclick="scanSkip()">✋ ข้าม ไปกรอกเอง</button>');};
      tick();const iv=setInterval(tick,1000);GEM_STEP=m=>{gm=m;};
      try{let b64=await blobB64(f);const pr=geminiReceipt(b64,key);b64=null;res=await Promise.race([pr,new Promise((_,rej)=>setTimeout(()=>{const x=new Error('อ่านบิลนานเกินไป');x.timeout=true;rej(x);},120000))]);}
      catch(e){why=e.friendly||friendlyGeminiError(e);gdbg({scan:'gemini fail',status:e.status||null,msg:String(e.apiMsg||e.message||e).slice(0,240)});}finally{clearInterval(iv);GEM_STEP=()=>{};}}
    else if(!IOS){try{res=await runTess(f);}catch(e){why=e.message||String(e);}}
    else why='ยังไม่มีคีย์ Gemini ใส่ที่ตั้งค่า หรือกรอกเองได้';
  }catch(e){why=friendlyGeminiError(e);plog({scan:'analyze fail',m:why});}
  if(SCANTOK!==tok)return;finish(res,res?'':why);};
async function retryScan(){if(!SCAN_BLOB)return toast('ไม่มีรูปแล้ว ลองเลือกรูปใหม่');const f=SCAN_BLOB;SCAN_LOCK=null;$('scanForm').innerHTML='';await analyzeScan(f);}
async function scanLocal(){if(!SCAN_BLOB)return toast('ไม่มีรูปแล้ว ลองเลือกรูปใหม่');scKeepEdits();const keep=SCAN;$('tessBtn')&&$('tessBtn').remove();
  try{const r=await runTess(SCAN_BLOB);SCAN=Object.assign({},keep,r,{thumb:keep.thumb,pos:keep.pos,type:keep.type,canLocal:false});SCAN_LOCK=SCAN;$('scanProg').innerHTML='';renderScanForm();saveDraft();}
  catch(e){$('scanProg').innerHTML='';toast('😿 อ่านในเครื่องไม่ได้: '+(e.message||e));}}
{const _sn=scanNext;scanNext=function(){clearDraft();SCAN_BLOB=null;return _sn.apply(this,arguments);};}
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#scanForm')){clearTimeout(window._dft);window._dft=setTimeout(saveDraft,800);}});
setTimeout(()=>{try{const d=JSON.parse(localStorage.getItem('hm_scan_draft')||'null');if(d&&!SCAN){go('home');SCAN=d;SCAN_LOCK=d;renderScanForm();toast('กู้รายการที่ค้างไว้');plog({scan:'draft restored'});}}catch(e){clearDraft();}},300);
// shrink already-stored big images once per open
setTimeout(async()=>{let n=0;const dl=u=>fetch(u).then(r=>r.blob());
  for(const r of DB.led){if(r['ใบเสร็จ']&&r['ใบเสร็จ'].length>50000){try{r['ใบเสร็จ']=(await compressImg(await dl(r['ใบเสร็จ']),320,.6)).url;n++;}catch(e){}}}
  for(const m of DB.members||[]){if(m.photo&&m.photo.length>25000){try{m.photo=await squareThumb(await dl(m.photo),128);n++;}catch(e){}}}
  if(n){persist();plog('recompressed '+n);}},2500);
/* ---------- v25: release scan memory, fresh file input per pick ---------- */
function scanCleanup(full){if(!full||typeof SIDX==="undefined"||SIDX<0)SCAN_BLOB=null;window.LAST_OCR=null;if(full&&(typeof SIDX==="undefined"||SIDX<0)){SCANQ.length=0;SCANN=0;}
  if(SCAN){SCAN.raw='';}document.querySelectorAll('#scanForm img').forEach(i=>{if(SCAN&&SCAN.thumb&&i.src!==SCAN.thumb&&i.src.length>SCAN.thumb.length)i.src=SCAN.thumb;});
  if(GDBG.length>30)GDBG.splice(0,GDBG.length-30);}
function freshInput(id){const o=$(id);if(!o)return;const n=document.createElement('input');n.type='file';n.id=id;n.className=o.className;n.accept=o.accept;
  if(o.hasAttribute('capture'))n.setAttribute('capture',o.getAttribute('capture'));if(o.multiple&&!(IOS&&STANDALONE))n.multiple=true;o.replaceWith(n);}
function memHint(){const imgs=[...document.images];let ls=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ls+=(localStorage.getItem(k)||'').length;}}catch(e){}
  return {q:SCANQ.length,blob:SCAN_BLOB?Math.round(SCAN_BLOB.size/1024):0,form:!!SCAN,imgs:imgs.length,imgKB:Math.round(imgs.reduce((s,i)=>s+(i.currentSrc||i.src||'').length,0)/1024),lsKB:Math.round(ls/1024),
    heap:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576)+'MB':undefined};}
document.addEventListener('click',e=>{const l=e.target.closest&&e.target.closest('label[for=scanFile],label[for=scanLib]');if(!l)return;
  scanCleanup(!SCAN);freshInput(l.htmlFor);plog(Object.assign({scan:'prepick',src:l.htmlFor},memHint()));},true);
{const _sp=scanPick;scanPick=function(src,viaLabel){if(!viaLabel){scanCleanup(!SCAN);freshInput(src==='lib'?'scanLib':'scanFile');}return _sp(src,viaLabel);};}
{const _sn3=scanNext;scanNext=function(){scanCleanup(false);const r=_sn3.apply(this,arguments);if(!SCANQ.length&&!SCAN)scanCleanup(true);return r;};}
{const _lr2=ledRow;ledRow=function(r){return _lr2(r).replace('<img class="thumb"','<img class="thumb" loading="lazy" decoding="async"');};}
{const _sv2=saveScan;saveScan=async function(){const r=await _sv2.apply(this,arguments);if(!SCAN&&!SCANQ.length&&!$('scanProg').innerHTML.trim()){clearDraft();scanCleanup(true);}return r;};}

/* ---------- v26: up to 5 images, File-ref queue, one at a time ---------- */
const SCAN_MAX=5;let STRIP=[],SIDX=-1;
function stripSave(){try{if(STRIP.length)localStorage.setItem('hm_scan_q',JSON.stringify({idx:SIDX,total:STRIP.length,st:STRIP.map(s=>s.st)}));else localStorage.removeItem('hm_scan_q');}catch(e){}}
function renderStrip(){const el=$('scanStrip');if(!el)return;el.innerHTML=STRIP.length>1?STRIP.map((s,i)=>`<span class="${s.st}">${s.thumb?`<img src="${s.thumb}" alt="">`:s.st==='done'?'✅':s.st==='skip'?'⏭️':i+1}</span>`).join(''):'';stripSave();}
function stripEnd(){STRIP=[];SIDX=-1;renderStrip();}
{const fi=freshInput;freshInput=function(id){fi(id);const n=$(id);if(n&&id==='scanLib')n.multiple=true;};}
{const l=$('scanLib');if(l)l.multiple=true;}
onScanFile=function(inp){let files=[];try{files=[...(inp.files||[])];}catch(e){}
  plog({scan:'picked',id:inp.id,n:files.length,f:files.slice(0,7).map(f=>[f.type,Math.round(f.size/1024)+'KB'])});
  freshInput(inp.id); // keep File refs alive on the detached input; new empty input for next pick
  if(!files.length)return;
  const room=SCAN_MAX-(SCAN?SCANQ.length+1:0);if(room<=0)return toast('ยังมีรูปค้างอยู่ 5 รูป ทำให้เสร็จก่อนนะ');
  if(files.length>room){files=files.slice(0,room);toast(`เลือกได้ครั้งละ ${SCAN_MAX} รูป ใช้ ${room} รูปแรกนะ`);}
  if(S.page!=='home')go('home');
  const busy=!!SCAN||SIDX>=0;if(!busy){STRIP=[];SIDX=-1;SCANQ.length=0;}SCANQ.push(...files);files.forEach(()=>STRIP.push({st:'',thumb:''}));SCANN=STRIP.length;renderStrip();
  if(!busy)scanNext();else toast('เพิ่มเข้าคิว '+files.length+' รูป 🧾');};
scanNext=function(){if(STRIP[SIDX]&&STRIP[SIDX].st==='cur')STRIP[SIDX].st='skip';
  scanCleanup(false);clearDraft();SCAN=null;SCAN_LOCK=null;SCAN_BLOB=null;$('scanForm').innerHTML='';
  if(!SCANQ.length){plog({scan:'queue done'});stripEnd();scanCleanup(true);$('scanProg').innerHTML='';return;}
  let f=SCANQ.shift();SIDX++;if(STRIP[SIDX])STRIP[SIDX].st='cur';renderStrip();plog({scan:'next',i:SIDX+1,of:STRIP.length,kb:Math.round(f.size/1024)});
  prog(`📐 ย่อรูปใบที่ ${SIDX+1}/${STRIP.length}…`,.03);
  scanJpeg(f).then(b=>{f=null;plog({scan:'shrunk',kb:Math.round(b.size/1024)});return analyzeScan(b);})
   .catch(e=>{f=null;plog({scan:'shrink fail',m:String(e.message||e)});toast('😿 '+(e.message||e));SCAN={kind:'receipt',date:S.today,store:'',total:0,items:[],thumb:'',engine:'✋ กรอกเอง (เปิดรูปไม่ได้)',pos:SIDX+1,type:'รายจ่าย'};SCAN_LOCK=SCAN;$('scanProg').innerHTML='';renderScanForm();});};
// pos/thumb into strip whenever the form renders
{const _r=renderScanForm;renderScanForm=function(){if(SCAN&&SIDX>=0){SCAN.pos=SIDX+1;if(STRIP[SIDX]&&SCAN.thumb)STRIP[SIDX].thumb=SCAN.thumb;renderStrip();}SCANN=Math.max(STRIP.length,1);return _r.apply(this,arguments);};}
{const _s=saveScan;saveScan=async function(){const i=SIDX,n=DB.led.length;const r=await _s.apply(this,arguments);if(DB.led.length>n&&STRIP[i]){STRIP[i].st='done';renderStrip();plog({scan:'saved',i:i+1});}
  if(!SCAN&&!SCANQ.length&&!$('scanProg').innerHTML.trim()){stripEnd();clearDraft();scanCleanup(true);}return r;};}
// resume note after reload: File refs are gone
setTimeout(()=>{try{const q=JSON.parse(localStorage.getItem('hm_scan_q')||'null');if(!q)return;localStorage.removeItem('hm_scan_q');const left=q.total-q.idx-1;
  if(left>0)setTimeout(()=>toast(`แอปรีโหลด รูปที่เหลือ ${left} รูปต้องเลือกใหม่นะ 🙏`),1800);plog({scan:'resume',idx:q.idx,total:q.total});}catch(e){}},500);
