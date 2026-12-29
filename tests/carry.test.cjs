const {test}=require('node:test');
const assert=require('node:assert/strict');
const {isCarry,balanceDue,hasCarryActivity,carryDependents,reconcileCarry,createLedgerMonth}=require('../carry');
const {paymentReportData}=require('../report');
let sequence=0;const uid=()=> 'test-'+(++sequence);
const row=(id,amount,paid=0,fields={})=>({id,description:id,category:'Ujian',amount,paid,date:'',reference:'',notes:'',receipts:[],dueDate:'',priority:'essential',partialAllowed:true,mandatoryKey:'',...fields});
const ledger=months=>({months,incomes:{},selected:Object.keys(months).at(-1)});
const carried=(s,k,id)=>s.months[k].find(r=>r.carryFromId===id);
test('RM100 paid RM40, RM20 in Jan, RM40 in Feb; no carry in March',()=>{
 const s=ledger({'2026-12':[row('repair',10000,4000)]});
 createLedgerMonth(s,'2027-01',false,uid);let a=carried(s,'2027-01','repair');
 assert.equal(a.amount,6000);assert.equal(a.paid,0);assert.deepEqual(a.receipts,[]);
 a.paid=2000;a.receipts=[{id:'receipt-jan'}];a.reference='JAN';reconcileCarry(s,uid);
 createLedgerMonth(s,'2027-02',false,uid);let b=carried(s,'2027-02','repair');
 assert.equal(b.amount,4000);assert.equal(b.paid,0);assert.deepEqual(b.receipts,[]);
 b.paid=4000;createLedgerMonth(s,'2027-03',false,uid);
 assert.deepEqual(s.months['2027-03'],[]);assert.equal(s.months['2026-12'][0].paid,4000);
 assert.equal(carried(s,'2027-01','repair').reference,'JAN');assert.equal(reconcileCarry(s,uid),false);
 assert.equal(carryDependents(s,'2026-12','repair').length,2);
});
test('recurring bill is independent of its arrears, copy only settled originals',()=>{
 const s=ledger({'2026-12':[row('loan',10000,4000,{mandatoryKey:'loan'}),row('food',2000,2000),row('repair',5000,0)]});
 createLedgerMonth(s,'2027-01',true,uid);
 const next=s.months['2027-01'];assert.equal(next.length,4);
 assert.equal(next.filter(r=>r.mandatoryKey==='loan').length,1);
 assert.equal(carried(s,'2027-01','loan').amount,6000);
 assert.equal(carried(s,'2027-01','repair').amount,5000);
 assert.equal(next.find(r=>r.description==='food').paid,0);
 assert.equal(reconcileCarry(s,uid),false);
});
test('existing later ledger reconciles, including nonconsecutive months',()=>{
 const s=ledger({'2026-12':[row('bill',10000,4000)],'2027-02':[row('new',2000,0)],'2027-04':[]});
 assert.equal(reconcileCarry(s,uid),true);
 assert.equal(carried(s,'2027-02','bill').amount,6000);
 carried(s,'2027-02','bill').paid=1500;reconcileCarry(s,uid);
 assert.equal(carried(s,'2027-04','bill').amount,4500);
 assert.equal(carried(s,'2027-04','new').amount,2000);
 assert.equal(reconcileCarry(s,uid),false);
});
test('recalculating earlier payments preserves later actual payment and evidence',()=>{
 const s=ledger({'2026-12':[row('bill',10000,4000)],'2027-01':[],'2027-02':[]});
 reconcileCarry(s,uid);const jan=carried(s,'2027-01','bill');jan.paid=2000;jan.receipts=[{id:'j'}];
 reconcileCarry(s,uid);s.months['2026-12'][0].paid=10000;reconcileCarry(s,uid);
 assert.equal(carried(s,'2027-01','bill').amount,0);assert.equal(carried(s,'2027-01','bill').paid,2000);
 assert.equal(carried(s,'2027-01','bill').receipts[0].id,'j');assert.equal(carried(s,'2027-02','bill'),undefined);
 assert.ok(carryDependents(s,'2026-12','bill').some(d=>hasCarryActivity(d.row)));
});
test('report unpaid is not reduced by another record overpaid',()=>{
 const rows=[row('bill',10000,4000,{carryFromMonth:'2026-12',carryFromId:'old'}),row('other',1000,2000),row('unpaid',3000)];
 assert.deepEqual(paymentReportData(rows),{amount:14000,paid:6000,unpaid:9000,excess:1000,carriedIn:10000,payments:2,carriedOut:9000});
 assert.equal(balanceDue(rows[1]),0);
});
test('orphan or malformed carry remains intact as independent record',()=>{
 const s=ledger({'2027-01':[row('orphan',1000,300,{carryFromMonth:'2026-12',carryFromId:'absent',receipts:[{id:'j'}]})]});
 reconcileCarry(s,uid);assert.equal(isCarry(s.months['2027-01'][0]),false);assert.equal(s.months['2027-01'][0].paid,300);
 assert.equal(s.months['2027-01'][0].receipts[0].id,'j');
});
test('serialization and reloading never duplicate the same arrears',()=>{
 const s=ledger({'2026-12':[row('id1',10000,4000)],'2027-01':[],'2027-02':[]});
 reconcileCarry(s,uid);const copy=JSON.parse(JSON.stringify(s));assert.equal(reconcileCarry(copy,uid),false);assert.deepEqual(copy,s);
});
