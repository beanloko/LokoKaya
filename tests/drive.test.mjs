import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
globalThis.crypto??=webcrypto;
const source=await readFile(new URL('../drive.js',import.meta.url),'utf8');
const {DriveStore}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const db=new Map(),uploads=new Map();let seq=0;
const res=(v,status=200,h={})=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json',...h}});
function saveMeta(meta,blob){const id='file'+(++seq);const f={...meta,id,version:'1'};db.set(id,{f,blob});return f;}
const fetchMock=async(url,options={})=>{
 const u=new URL(url),method=options.method||'GET';const token=options.headers.get('authorization');
 if(token==='Bearer expired')return res({error:{}},401);
 assert.equal(token,'Bearer test-token');
 if(u.pathname.endsWith('/about'))return res({user:{emailAddress:'test@example.invalid'}});
 if(u.pathname.endsWith('/files')&&method==='GET'){
  const q=u.searchParams.get('q')||'';
  const files=[...db.values()].map(x=>x.f).filter(f=>{
   for(const m of q.matchAll(/appProperties has \{ key='([^']+)' and value='([^']+)' \}/g))if(f.appProperties?.[m[1]]!==m[2])return false;
   for(const m of q.matchAll(/'([^']+)' in parents/g))if(!f.parents?.includes(m[1]))return false;
   if(q.includes("mimeType = 'application/vnd.google-apps.folder'")&&f.mimeType!=='application/vnd.google-apps.folder')return false;
   return true;
  });return res({files});
 }
 if(u.pathname.endsWith('/files')&&method==='POST'){
  const type=u.searchParams.get('uploadType');
  if(type==='multipart'){
   const raw=await options.body.text(),boundary=options.headers.get('content-type').split('boundary=')[1],parts=raw.split('--'+boundary);
   const meta=JSON.parse(parts[1].split('\r\n\r\n')[1].trim());
   const data=parts[2].split('\r\n\r\n')[1].slice(0,-2);
   return res(saveMeta(meta,new Blob([data],{type:meta.mimeType})));
  }
  if(type==='resumable'){
   const key='upload'+(++seq);uploads.set(key,JSON.parse(options.body));return res({},200,{location:'https://www.googleapis.com/upload/drive/v3/files?upload_id='+key});
  }
  return res(saveMeta(JSON.parse(options.body),null));
 }
 if(u.searchParams.has('upload_id')&&method==='PUT'){
  const meta=uploads.get(u.searchParams.get('upload_id'));return res(saveMeta(meta,options.body));
 }
 const id=u.pathname.split('/').at(-1),item=db.get(id);
 if(!item)return res({},404);
 if(method==='GET'&&u.searchParams.get('alt')==='media')return new Response(item.blob,{headers:{etag:'"v'+item.f.version+'"'}});
 if(method==='GET')return res(item.f);
 if(method==='PATCH'){
  if(options.headers.has('if-match')&&options.headers.get('if-match')!=='"v'+item.f.version+'"')return res({},412);
  item.f.version=String(Number(item.f.version)+1);item.blob=options.body;return res(item.f,200,{etag:'"v'+item.f.version+'"'});
 }
 throw Error('Unexpected mock request');
};
const store=new DriveStore('test-token',fetchMock);
await assert.rejects(()=>store.verifyAccount('different@example.invalid'),/tidak sepadan/);
await store.verifyAccount('TEST@example.invalid');
assert.equal(await store.open(),null);
const dummy={version:1,months:{'2026-12':[]},incomes:{},selected:'2026-12'};
assert.equal(await store.save(dummy,0),1);
const other=new DriveStore('test-token',fetchMock);
assert.deepEqual((await other.open()).state,dummy);
// Drive can change metadata versions independently of the JSON record.
db.get(store.manifest.id).f.version='10';
assert.equal(await store.save({...dummy,selected:'2027-01'},1),2);
await assert.rejects(()=>other.save(dummy,1),e=>e.status===412);
const file=new Blob(['dummy receipt text'],{type:'application/pdf'});
const first=await store.putReceipt('dummy-id',file,'2026-12','dummy.pdf');
assert.equal(await store.putReceipt('dummy-id',file,'2026-12','dummy.pdf'),first);
assert.equal(await (await store.getReceipt('dummy-id')).text(),'dummy receipt text');
assert.equal(await store.getReceipt('missing-id'),null);
assert.equal(await store.hasReceipt('dummy-id',await store.receipts()),true);
const large=new Blob([new Uint8Array(6*1024*1024)],{type:'application/pdf'});
await store.putReceipt('dummy-big',large,'2026-12','dummy-big.pdf');
assert.equal((await store.getReceipt('dummy-big')).size,large.size);
store.token='expired';
await assert.rejects(()=>store.receipts(),e=>e.status===401);
await store.verifyAccount('test@example.invalid','test-token');
assert.equal((await store.receipts()).length,2);
console.log('PASS: identity, folders, records, version conflict, receipt upload/download, resumable upload, reconnect.');
