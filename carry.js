/* Carry only unpaid principal; every month's actual payments and receipts stay in that month. */
const carryMonthValid=k=>typeof k==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(k);
const isCarry=r=>carryMonthValid(r?.carryFromMonth)&&typeof r?.carryFromId==='string'&&r.carryFromId.length>0;
const balanceDue=r=>Math.max(0,r.amount-r.paid);
const carryKey=(month,id)=>JSON.stringify([month,id]);
const hasCarryActivity=r=>r.paid>0||!!(r.receipts?.length||r.date||r.reference||r.notes);
function withoutCarry(r){const {carryFromMonth,carryFromId,...original}=r;return original}
function carryDependents(state,month,id){
 return Object.entries(state.months).flatMap(([k,rows])=>rows.filter(r=>isCarry(r)&&r.carryFromMonth===month&&r.carryFromId===id).map(row=>({month:k,row})));
}
function reconcileCarry(state,makeId){
 const chains=new Map();let changed=false;
 for(const month of Object.keys(state.months).sort()){
  const input=state.months[month],ordinary=[],prior=new Map();
  for(const r of input){
   if(!isCarry(r)){ordinary.push(r);continue}
   const key=carryKey(r.carryFromMonth,r.carryFromId);
   // Preserve imported orphan records and anomalous duplicate records with real activity.
   if(r.carryFromMonth>=month||!chains.has(key)){ordinary.push(withoutCarry(r));continue}
   if(prior.has(key)){if(hasCarryActivity(r))ordinary.push(withoutCarry(r));continue}
   prior.set(key,r);
  }
  const carry=[];
  for(const [key,c] of chains){
   const existing=prior.get(key);
   if(c.balance===0&&(!existing||!hasCarryActivity(existing)))continue;
   const r={...(existing||{id:makeId(),paid:0,date:'',reference:'',notes:'',receipts:[]}),
    description:c.source.description,category:c.source.category,amount:c.balance,
    dueDate:c.source.dueDate||'',priority:c.source.priority,
    partialAllowed:existing?existing.partialAllowed===true:c.source.partialAllowed===true,
    mandatoryKey:'',carryFromMonth:c.month,carryFromId:c.source.id};
   carry.push(existing&&JSON.stringify(existing)===JSON.stringify(r)?existing:r);
   c.balance=balanceDue(r);
  }
  const next=[...ordinary,...carry];
  if(JSON.stringify(input)!==JSON.stringify(next)){state.months[month]=next;changed=true}
  for(const r of ordinary)chains.set(carryKey(month,r.id),{month,source:r,balance:balanceDue(r)});
 }
 return changed;
}
function createLedgerMonth(state,month,copySettled,makeId){
 if(!carryMonthValid(month)||Object.hasOwn(state.months,month))throw Error('Bulan tidak sah atau sudah wujud.');
 const previous=Object.keys(state.months).filter(k=>k<month).sort().at(-1);
 const templates=previous?state.months[previous]:[];
 const recurring=new Set();
 state.months[month]=templates.filter(r=>{
  if(isCarry(r))return false;
  if(r.mandatoryKey){if(recurring.has(r.mandatoryKey))return false;recurring.add(r.mandatoryKey);return true}
  return copySettled&&r.paid>=r.amount;
 }).map(r=>({...withoutCarry(r),id:makeId(),paid:0,date:'',reference:'',receipts:[],dueDate:'',partialAllowed:false}));
 state.incomes[month]={salary:null,extra:null};state.selected=month;
 reconcileCarry(state,makeId);
}
if(typeof module!=='undefined')module.exports={isCarry,balanceDue,hasCarryActivity,carryDependents,reconcileCarry,createLedgerMonth};
