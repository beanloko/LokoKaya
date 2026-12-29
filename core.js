const money = cents => 'RM' + (cents / 100).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
const toCents = value => Math.round(Number(value || 0)*100);
const statusOf = r => r.paid > r.amount ? 'over' : r.paid === r.amount ? 'paid' : r.paid > 0 ? 'partial' : 'pending';
const calculate = rows => rows.reduce((s,r)=>{
  s.amount+=r.amount;s.paid+=r.paid;s.balance+=r.amount-r.paid;
  s.applied+=Math.min(r.amount,r.paid);s.unpaid+=Math.max(0,r.amount-r.paid);s.excess+=Math.max(0,r.paid-r.amount);
  if(r.paid>=r.amount)s.completed++;else s.pending++;
  return s;
},{amount:0,paid:0,balance:0,applied:0,unpaid:0,excess:0,completed:0,pending:0});
const categoryTotals = rows => [...rows.reduce((m,r)=>m.set(r.category,(m.get(r.category)||0)+r.amount),new Map())].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
if(typeof module!=='undefined')module.exports={money,toCents,statusOf,calculate,categoryTotals};
