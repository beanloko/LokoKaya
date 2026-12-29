'use strict';
const cases=[
  ['Gambar PNG','resit-contoh.png','image/png'],
  ['PDF dengan teks','resit-teks-contoh.pdf','application/pdf'],
  ['PDF hasil imbasan','resit-imbasan-contoh.pdf','application/pdf']
];
const run=document.getElementById('run'),result=document.getElementById('result'),list=document.getElementById('cases');
run.onclick=async()=>{
 run.disabled=true;list.replaceChildren();let pass=0;
 for(const [label,name,mime] of cases){
  const li=document.createElement('li');list.appendChild(li);li.textContent=label+' — menyediakan fail…';
  try{
   const r=await fetch('./fixtures/'+name,{cache:'no-store'});if(!r.ok)throw Error('Fail ujian: HTTP '+r.status);
   const file=new File([await r.blob()],name,{type:mime});
   const text=await scanReceipt(file,msg=>{li.textContent=label+' — '+msg});
   const f=receiptFields(text);const ok=f.amount===12345&&f.date==='2026-12-29'&&f.reference.replace(/\s+/g,'').toUpperCase()==='LKTEST123456';
   if(ok)pass++;
   li.textContent=label+' — '+(ok?'LULUS':'GAGAL')+'\nJumlah: '+String(f.amount===null?'—':(f.amount/100).toFixed(2))+' | Tarikh: '+(f.date||'—')+' | Rujukan: '+(f.reference||'—');
   if(!ok)li.textContent+='\nTeks dibaca: '+text.slice(0,400);
  }catch(e){li.textContent=label+' — GAGAL: '+String(e.message||e).slice(0,200)}
 }
 result.textContent=pass===cases.length?'LULUS '+pass+'/'+cases.length+' ujian.':'GAGAL — '+pass+'/'+cases.length+' ujian lulus.';
 run.disabled=false;
};
