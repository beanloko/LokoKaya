/* Receipt parsing and browser-local OCR. Nothing is sent to external services. */
function receiptFields(text){
 const lines=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const validDate=(y,m,d)=>{y=+y;m=+m;d=+d;if(y<100)y+=2000;const dt=new Date(Date.UTC(y,m-1,d));return y>=2000&&y<=2100&&dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-'):''};
 const findDate=line=>{let m=line.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);if(m)return validDate(m[1],m[2],m[3]);m=line.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b/);if(m)return validDate(m[3],m[2],m[1]);m=line.match(/\b(\d{1,2})[\s-]+(jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:ch)?|mac|apr(?:il)?|may|mei|jun(?:e)?|jul(?:y|ai)?|aug(?:ust)?|ogos|sep(?:t(?:ember)?)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dis(?:ember)?)[\s,-]+(20\d{2}|\d{2})\b/i);if(m){const map={jan:1,feb:2,mar:3,mac:3,apr:4,may:5,mei:5,jun:6,jul:7,aug:8,ogo:8,sep:9,oct:10,okt:10,nov:11,dec:12,dis:12};return validDate(m[3],map[m[2].slice(0,3).toLowerCase()],m[1])}return ''};
 const dateLabels=/\b(?:date(?:\s*(?:paid|and time))?|tarikh(?:\s*(?:bayaran|transaksi))?|transaction date|payment date)\b/i;
 let date='';for(let i=0;i<lines.length;i++)if(dateLabels.test(lines[i])){date=findDate(lines[i])||findDate(lines[i+1]||'');if(date)break}
 if(!date){const set=[...new Set(lines.map(findDate).filter(Boolean))];if(set.length===1)date=set[0]}
 const refs=/\b(?:transaction\s*(?:id|no\.?|number|reference)|reference\s*(?:no\.?|number|id)?|ref\s*(?:no\.?|number|id)?|no\.?\s*rujukan|nombor\s*rujukan|rujukan(?:\s*(?:transaksi|bayaran))?|id\s*transaksi)\b[\s:#.-]*/i;
 let reference='';for(let i=0;i<lines.length;i++){let m=lines[i].match(refs);if(!m)continue;let value=lines[i].slice(m.index+m[0].length).trim()||lines[i+1]||'';let token=value.match(/^[A-Z0-9][A-Z0-9\s/-]{3,45}/i)?.[0]?.trim();if(token&&/\d/.test(token)&&!findDate(token)){reference=token;break}}
 const parseRM=line=>{const m=line.match(/(?:\b(?:RM|MYR)\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})\b/i);if(!m)return null;const n=Number(m[1].replace(/,/g,''));return Number.isFinite(n)&&n>=0?Math.round(n*100):null};
 const totalLabels=/\b(?:total\s*(?:paid|payment|amount)|amount\s*(?:paid|transferred|payment)|payment\s*amount|jumlah\s*(?:bayaran|dibayar|pembayaran|akhir)|amaun\s*(?:bayaran|dibayar|transaksi)|grand\s*total|jumlah(?:\s*:|\s+RM)|total(?:\s*:|\s+RM))\b/i;
 let amount=null;
 for(let i=0;i<lines.length;i++){if(!totalLabels.test(lines[i])||/balance|baki|tax|cukai|fee|caj|subtotal/i.test(lines[i]))continue;amount=parseRM(lines[i])??parseRM(lines[i+1]||'');if(amount!==null)break}
 if(amount===null){const hits=[...new Set(lines.filter(l=>/\b(?:RM|MYR)\s*\d/i.test(l)&&!/(balance|baki|tax|cukai|fee|caj|subtotal)/i.test(l)).map(parseRM).filter(n=>n!==null))];if(hits.length===1)amount=hits[0]}
 return {date,reference,amount};
}
const LegacyReceiptStorage={
 db:null,
 async open(){if(this.db)return this.db;return new Promise((resolve,reject)=>{const request=indexedDB.open('lokokaya-public-receipts',1);request.onupgradeneeded=()=>request.result.createObjectStore('receipts');request.onsuccess=()=>{this.db=request.result;resolve(this.db)};request.onerror=()=>reject(request.error)})},
 async put(id,file){let db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('receipts','readwrite');tx.objectStore('receipts').put(file,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})},
 async get(id){let db=await this.open();return new Promise((resolve,reject)=>{let r=db.transaction('receipts','readonly').objectStore('receipts').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
};
// Originals from the old browser database remain untouched after migration.
const ReceiptStorage={
 async put(id,file,month){return window.LokoKayaCloud.putReceipt(id,file,month,file.name)},
 async get(id){return window.LokoKayaCloud.getReceipt(id)}
};
// Resolve assets relative to this script, including when used by a test page.
const receiptAssetBase=typeof document!=='undefined'&&document.currentScript?.src?new URL('.',document.currentScript.src).href:null;
const receiptAsset=path=>new URL(path,receiptAssetBase||location.href).href;
let ocrLibPromise=null;
function loadOcr(){if(window.Tesseract)return Promise.resolve(window.Tesseract);if(!ocrLibPromise)ocrLibPromise=new Promise((res,rej)=>{const s=document.createElement('script');s.src=receiptAsset('vendor/ocr/tesseract.min.js')+'?v=ocr1';s.onload=()=>res(window.Tesseract);s.onerror=()=>{ocrLibPromise=null;rej(Error('Modul OCR tidak dapat dimuatkan.'))};document.head.append(s)});return ocrLibPromise}
async function scanReceipt(file,onProgress){
 const base=receiptAsset('vendor/ocr/');
 let worker=null,pdf=null,canvas=null;
 try{
  const deadline=(promise,ms)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('OCR mengambil masa terlalu lama.')),ms);promise.then(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})});
  const api=async()=>{if(worker)return worker;const Tesseract=await loadOcr();let timedOut=false;const pending=Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',workerBlobURL:false,corePath:base+'tesseract-core-lstm.js',langPath:base,gzip:true,cacheMethod:'none',errorHandler:()=>{},logger:m=>{if(m.status==='recognizing text')onProgress('Membaca teks… '+Math.round(m.progress*100)+'%');else if(m.status==='loading language traineddata')onProgress('Memuatkan model bahasa…');else onProgress('Menyediakan OCR…')}});pending.then(w=>{if(timedOut)w.terminate()}).catch(()=>{});try{worker=await deadline(pending,40000)}catch(e){timedOut=true;throw e}return worker};
  const recognize=async(input)=>{let w=await api();const result=await deadline(w.recognize(input),45000);return result.data.text||''};
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
   onProgress('Membaca dokumen PDF…');const lib=await import(receiptAsset('vendor/pdf/pdf.min.mjs'));lib.GlobalWorkerOptions.workerSrc=receiptAsset('vendor/pdf/pdf.worker.min.mjs');
   pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;let text='';
   for(let i=1;i<=Math.min(pdf.numPages,3);i++){
    const page=await pdf.getPage(i),content=await page.getTextContent();
    let native=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').trim();
    if(native.length>20){text+=native+'\n';const found=receiptFields(native);if(found.amount!==null&&found.date&&found.reference)continue}
    onProgress('Mengimbas halaman '+i+'…');const vp=page.getViewport({scale:Math.min(2.0,1800/page.getViewport({scale:1}).width)});
    canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;text+=(await recognize(canvas))+'\n';
   }
   return text;
  }
  return await recognize(file);
 }finally{if(worker)try{await worker.terminate()}catch{};if(pdf)try{await pdf.destroy()}catch{}}
}
if(typeof module!=='undefined')module.exports={receiptFields};
