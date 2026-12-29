/* Private, local rendering and printing; no network requests. */
function paymentReportData(rows){
 const totals=rows.reduce((s,r)=>{
  const remaining=Math.max(0,r.amount-r.paid);
  s.amount+=r.amount;s.paid+=r.paid;s.unpaid+=remaining;s.excess+=Math.max(0,r.paid-r.amount);
  if(r.carryFromMonth&&r.carryFromId)s.carriedIn+=r.amount;
  if(r.paid>0)s.payments++;
  return s;
 },{amount:0,paid:0,unpaid:0,excess:0,carriedIn:0,payments:0});
 return {...totals,carriedOut:totals.unpaid};
}
function renderPaymentReport(host,rows,month,formatMonth,formatMoney,formatDate){
 const data=paymentReportData(rows);
 host.replaceChildren();
 function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
 const head=el('div',undefined,'report-heading');
 head.append(el('h2','LokoKaya — Laporan bayaran'),el('p',formatMonth(month),'report-month'));
 host.append(head);
 const summary=el('div',undefined,'report-summary');
 for(const [label,value] of [['Jumlah peruntukan',data.amount],['Jumlah dibayar',data.paid],['Baki akhir bulan',data.unpaid],['Tunggakan dibawa masuk',data.carriedIn],['Baki ke bulan berikut',data.carriedOut],['Lebihan bayaran',data.excess]]){
  const box=el('div',undefined,'report-stat');box.append(el('span',label),el('strong',formatMoney(value)));summary.append(box);
 }
 host.append(summary,el('p','Bayaran dipaparkan mengikut rekod bulan ini. Baki akhir ialah jumlah belum selesai pada bulan ini, sebelum bayaran bulan seterusnya.','report-note'));
 const table=el('table',undefined,'payment-report-table'),thead=el('thead'),header=el('tr');
 for(const label of ['Perbelanjaan / asal','Peruntukan','Dibayar','Baki','Status','Tarikh / No. rujukan'])header.append(el('th',label));
 thead.append(header);table.append(thead);
 const body=el('tbody');
 for(const r of rows){
  const tr=el('tr'),name=el('td');name.append(el('strong',r.description),el('small',r.category+(r.carryFromMonth?' · Asal '+formatMonth(r.carryFromMonth):'')));
  tr.append(name,el('td',formatMoney(r.amount),'report-money'),el('td',formatMoney(r.paid),'report-money'),el('td',formatMoney(Math.max(0,r.amount-r.paid)),'report-money'),
   el('td',r.paid>r.amount?'Lebihan':r.paid>=r.amount?'Selesai':r.paid>0?'Separa':'Belum bayar'));
  const details=el('td');details.append(el('span',formatDate(r.date)));if(r.reference)details.append(el('small','Ref: '+r.reference));tr.append(details);body.append(tr);
 }
 if(!rows.length){const tr=el('tr'),td=el('td','Tiada rekod.');td.colSpan=6;tr.append(td);body.append(tr)}
 table.append(body);
 const footer=el('tfoot'),total=el('tr');for(const value of ['Jumlah',formatMoney(data.amount),formatMoney(data.paid),formatMoney(data.unpaid),'',''])total.append(el('td',value));footer.append(total);table.append(footer);
 const wrap=el('div',undefined,'report-table-wrap');wrap.append(table);host.append(wrap);
}
function printPaymentReport(host,month){
 const target=document.getElementById('printReport');if(!target)return;
 target.replaceChildren(...[...host.children].map(child=>child.cloneNode(true)));
 const oldTitle=document.title;document.title='LokoKaya-Laporan-Bayaran-'+month;
 document.body.classList.add('printing-report');
 const cleanup=()=>{document.body.classList.remove('printing-report');target.replaceChildren();document.title=oldTitle;window.removeEventListener('afterprint',cleanup)};
 window.addEventListener('afterprint',cleanup,{once:true});
 try{window.print()}catch(error){cleanup();throw error}
}
if(typeof module!=='undefined')module.exports={paymentReportData};
