(()=>{'use strict';const $=id=>document.getElementById(id);
 try{
  const expense={id:'sample-repair',description:'Contoh pembaikan',category:'Kenderaan',amount:10000,paid:4000,date:'2026-12-29',reference:'UJIAN-001',notes:'',receipts:[],dueDate:'',priority:'essential',partialAllowed:true,mandatoryKey:''};
  let n=0;const uid=()=>String(++n),s={months:{'2026-12':[expense]},incomes:{},selected:'2026-12'};
  const find=k=>s.months[k].find(r=>r.carryFromId===expense.id);
  const check=(value,message)=>{if(!value)throw Error(message)};
  createLedgerMonth(s,'2027-01',false,uid);check(find('2027-01').amount===6000,'Baki Januari');
  find('2027-01').paid=2000;find('2027-01').date='2027-01-03';find('2027-01').reference='UJIAN-002';
  createLedgerMonth(s,'2027-02',false,uid);check(find('2027-02').amount===4000,'Baki Februari');
  find('2027-02').paid=4000;createLedgerMonth(s,'2027-03',false,uid);
  check(!find('2027-03'),'Baki telah lunas');check(!reconcileCarry(s,uid),'Konsisten');
  const formatMonth=k=>({'2027-01':'Januari 2027','2026-12':'Disember 2026'})[k]||k;
  const jan=s.months['2027-01'];renderPaymentReport($('reportDocument'),jan,'2027-01',formatMonth,money,d=>d?d.split('-').reverse().join('/'):'—');
  check($('reportDocument').textContent.includes('RM40.00'),'Jumlah laporan');
  const originalPrint=window.print;
  try{
   let called=false;window.print=()=>{called=true;check(document.body.classList.contains('printing-report'),'Mod cetak');check($('printReport').textContent.includes('RM40.00'),'Kandungan cetak')};
   printPaymentReport($('reportDocument'),'2027-01');check(called,'Panggilan cetak');window.dispatchEvent(new Event('afterprint'));
  }finally{window.print=originalPrint}
  check(!$('printReport').children.length,'Pembersihan cetak');
  $('printPayment').onclick=()=>printPaymentReport($('reportDocument'),'2027-01');
  $('testResult').textContent='LULUS: RM100 → RM60 (Jan) → RM40 (Feb) → RM0 (Mac). Laporan, mod cetak dan pembersihan PDF disahkan.';
 }catch(e){$('testResult').textContent='GAGAL: '+e.message;console.error(e)}
})();
