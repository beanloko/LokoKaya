/* Financial planning calculations in integer cents; no automatic transactions. */
const PRIORITIES={critical:'Keutamaan tertinggi',essential:'Keperluan asas',contractual:'Komitmen berjadual',flexible:'Boleh semak semula'};
const PRIORITY_RANK={critical:0,essential:1,contractual:2,flexible:3};
const defaultPriority=r=>{
 if(r.priority && Object.prototype.hasOwnProperty.call(PRIORITIES,r.priority))return r.priority;
 const c=(r.category||'').toLowerCase(),d=(r.description||'').toLowerCase();
 if(/loan rumah|sewa rumah|gadai janji/.test(d))return 'critical';
 if(/utiliti|sekolah|pendidikan|pengangkutan anak|makanan|barang dapur|rumah/.test(c))return 'essential';
 if(/servis kereta|repair kereta/.test(d))return 'essential';
 if(/hutang|pinjaman|langganan/.test(c))return 'contractual';
 return 'flexible';
};
const emptyIncome=()=>({salary:null,extra:null});
const makeMonthlyBudget=(rows,income)=>{
 const s=calculate(rows);const entered=income?.salary!==null&&income?.salary!==undefined||income?.extra!==null&&income?.extra!==undefined;
 const total=entered?(income.salary||0)+(income.extra||0):null;
 return { ...s,entered,income:total,projected:entered?total-s.paid-s.unpaid:null,cash:entered?total-s.paid:null };
};
const dueOrder=(a,b)=>PRIORITY_RANK[defaultPriority(a)]-PRIORITY_RANK[defaultPriority(b)]||(a.dueDate||'9999-12-31').localeCompare(b.dueDate||'9999-12-31');
function paymentPlan(rows,income){
 const b=makeMonthlyBudget(rows,income);
 const unsettled=rows.filter(r=>r.amount>r.paid).sort(dueOrder);
 if(!b.entered)return {budget:b,items:unsettled.map(r=>({row:r,action:'Masukkan pendapatan',amount:null})),left:null};
 let available=Math.max(0,b.cash),blocked=false;
 const items=unsettled.map(r=>{
  const outstanding=r.amount-r.paid;
  if(blocked)return {row:r,action:'Semak selepas komitmen lebih utama',amount:0};
  if(available>=outstanding){available-=outstanding;return {row:r,action:'Cadangan bayar penuh',amount:outstanding}}
  if(available>0&&r.partialAllowed===true){const amount=available;available=0;blocked=true;return {row:r,action:'Separa — telah dibenarkan',amount}}
  const hold=available;
  blocked=true;
  return {row:r,action:defaultPriority(r)==='flexible'?'Semak kos atau tangguh jika dibenarkan':'Mohon pelan bayaran separa — perlu persetujuan',amount:0,reserved:hold};
 });
 return {budget:b,items,left:available};
}
function ensureMandatory(rows,templates){
 const result=rows.slice();
 const normalize=s=>String(s||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,' ');
 for(const t of templates){
  let idx=result.findIndex(r=>r.mandatoryKey===t.mandatoryKey);
  if(idx<0)idx=result.findIndex(r=>normalize(r.description)===normalize(t.description));
  if(idx<0){result.push({...t,receipts:[]});continue}
  if(!result[idx].mandatoryKey)result[idx]={...result[idx],mandatoryKey:t.mandatoryKey,priority:t.priority,partialAllowed:!!result[idx].partialAllowed};
 }
 return result;
}
if(typeof module!=='undefined')module.exports={PRIORITIES,PRIORITY_RANK,defaultPriority,emptyIncome,makeMonthlyBudget,paymentPlan,ensureMandatory};
