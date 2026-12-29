'use strict';
const $=id=>document.getElementById(id);
const months=['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];
const defaults=()=>{const now=new Date(),k=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');return {version:1,december2026Imported:true,mandatoryV1:true,selected:k,incomes:{},months:{[k]:[]}}};
const statusNames={paid:'Selesai',partial:'Separa',pending:'Belum bayar',over:'Lebihan'};
const formatMonth=k=>{const [y,m]=k.split('-');return months[Number(m)-1]+' '+y};
const validMonth=k=>typeof k==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(k);
const uid=()=>crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2);
const today=()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const formatDate=d=>d ? d.split('-').reverse().join('/') : '—';
function sanitize(s){
 if(!s||s.version!==1||!s.months||typeof s.months!=='object'||Array.isArray(s.months))throw Error('Format sandaran tidak sah.');
 let ks=Object.keys(s.months);if(!ks.length||ks.length>1200||ks.some(k=>!validMonth(k)))throw Error('Bulan dalam sandaran tidak sah.');
 let normalized={};
 for(let k of ks){const list=s.months[k];if(!Array.isArray(list)||list.length>10000)throw Error('Senarai rekod tidak sah.');
  normalized[k]=list.map(r=>{
   if(!r||typeof r.description!=='string'||!r.description.trim()||typeof r.category!=='string'||!r.category.trim()||!Number.isSafeInteger(r.amount)||!Number.isSafeInteger(r.paid)||r.amount<0||r.paid<0||r.amount>9999999900||r.paid>9999999900)throw Error('Terdapat rekod tidak sah.');
   const bounded=(v,n)=>typeof v==='string'?v.slice(0,n):'';
   const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
   const receipts=Array.isArray(r.receipts)?r.receipts.filter(a=>a&&typeof a.id==='string'&&Number.isSafeInteger(a.amount)&&a.amount>=0).slice(0,1000).map(a=>({id:bounded(a.id,140),name:bounded(a.name,250),amount:a.amount,date:validDate(a.date),reference:bounded(a.reference,100),mode:a.mode==='existing'?'existing':'new'})):[];
   return {id:typeof r.id==='string'&&r.id.length<150?r.id:uid(),description:r.description.slice(0,150),category:r.category.slice(0,80),amount:r.amount,paid:r.paid,date:validDate(r.date),notes:bounded(r.notes,500),reference:bounded(r.reference,100),dueDate:validDate(r.dueDate),priority:defaultPriority(r),partialAllowed:r.partialAllowed===true,mandatoryKey:bounded(r.mandatoryKey,80),receipts,...(validMonth(r.carryFromMonth)&&typeof r.carryFromId==='string'&&r.carryFromId.length>0&&r.carryFromId.length<150?{carryFromMonth:r.carryFromMonth,carryFromId:r.carryFromId}:{})}
  });
 }
 const incomes={};for(const k of ks){const d=s.incomes?.[k];const clean=v=>Number.isSafeInteger(v)&&v>=0&&v<=9999999900?v:null;if(d)incomes[k]={salary:clean(d.salary),extra:clean(d.extra)}}
 return {version:1,december2026Imported:s.december2026Imported===true,mandatoryV1:s.mandatoryV1===true,selected:ks.includes(s.selected)?s.selected:ks.sort().at(-1),months:normalized,incomes}
}
let state=defaults();
const cloud=window.LokoKayaCloud;
if(!cloud)throw Error('Akses tidak disahkan.');
if(cloud.initial!==null)state=sanitize(cloud.initial);
let editing=null,deleting=null;
const rows=()=>state.months[state.selected];
const income=()=>state.incomes[state.selected]||emptyIncome();
function persist(){reconcileCarry(state,uid);return cloud.queue(state)}

function toast(message){let el=$('toast');el.textContent=message;el.hidden=false;clearTimeout(toast.timeout);toast.timeout=setTimeout(()=>el.hidden=true,3300)}
const formatMoney=money;
const set=(id,value)=>{$(id).textContent=value};
const setOptions=(el,values,current,includeAll)=>{el.replaceChildren();if(includeAll)el.append(new Option('Semua kategori',''));for(const [value,label] of values)el.append(new Option(label,value));if([...el.options].some(o=>o.value===current))el.value=current};
const allCategories=()=>[...new Set([...SOURCE.map(r=>r.category),...Object.values(state.months).flat().map(r=>r.category)])].sort((a,b)=>a.localeCompare(b,'ms'));
function renderIncome(){
 const p=paymentPlan(rows(),income()),b=p.budget;
 const renderMoney=(id,value)=>{set(id,value===null?'—':money(value));$(id).classList.toggle('deficit',value!==null&&value<0);$(id).classList.toggle('surplus',value!==null&&value>=0&&id!=='incomeTotal')};
 renderMoney('incomeTotal',b.income);renderMoney('budgetBalance',b.projected);renderMoney('cashBalance',b.cash);
 set('incomeMessage',!b.entered?'Masukkan gaji dan/atau pendapatan tambahan untuk mengira baki.':b.projected<0?'Anggaran kekurangan '+money(-b.projected)+' selepas semua peruntukan. Semak cadangan bayaran di bawah.':'Peruntukan bulan ini berada dalam jumlah pendapatan yang direkodkan.');
 $('incomeMessage').classList.toggle('warning',b.entered&&b.projected<0);
 const compulsory=rows().filter(r=>r.mandatoryKey).reduce((a,r)=>a+r.amount,0);
 set('mandatoryTotal','Wajib: '+money(compulsory));
 const advice=$('paymentAdvice');advice.replaceChildren();const list=document.createElement('div');list.className='advice-list';
 if(!p.items.length){const msg=document.createElement('p');msg.className='muted';msg.textContent='Tiada baki perbelanjaan belum selesai.';list.append(msg)}
 for(const item of p.items){const r=item.row,el=document.createElement('div');el.className='advice-row';const desc=document.createElement('div'),name=document.createElement('b'),info=document.createElement('small'),amt=document.createElement('div');name.textContent=r.description;info.textContent=PRIORITIES[defaultPriority(r)]+' · '+item.action+(r.dueDate?' · Akhir '+formatDate(r.dueDate):'');desc.append(name,info);amt.className='amount';amt.textContent=item.amount===null?money(r.amount-r.paid):item.amount===0?'—':money(item.amount);el.append(desc,amt);list.append(el)}
 advice.append(list);
 const inc=$('incomeAdvice');inc.replaceChildren();const body=document.createElement('div');body.className='income-advice';const box=document.createElement('div');box.className='income-target';const label=document.createElement('span'),value=document.createElement('strong');label.textContent=b.entered?(b.projected<0?'Sasaran untuk tutup kekurangan':'Lebihan anggaran bulan ini'):'Sasaran pendapatan tambahan';value.textContent=b.entered?money(Math.abs(b.projected)):'Masukkan pendapatan';box.append(label,value);body.append(box);
 const ul=document.createElement('ul');const tips=['Gunakan kemahiran yang ada: reka poster, sunting video atau bantu kerja digital dengan kebenaran yang sesuai.','Bantu mengajar subjek yang dikuasai atau lakukan tugasan sambilan yang sesuai dan selamat.','Semak barang yang tidak digunakan untuk dijual dengan bantuan penjaga jika diperlukan.','Bandingkan kos dan masa sebelum menerima tugasan; rekod hanya pendapatan bersih yang diterima.'];
 for(const tip of tips){const li=document.createElement('li');li.textContent=tip;ul.append(li)}body.append(ul);inc.append(body);
}
function renderSummary(){
 let r=rows(),s=calculate(r),percent=s.amount?Math.min(100,Math.round(s.applied/s.amount*100)):0;
 set('monthTitle',formatMonth(state.selected));set('totalAmount',money(s.amount));set('entryCount',r.length+' rekod perbelanjaan');set('totalPaid',money(s.paid));set('paidCaption',s.completed+' daripada '+r.length+' rekod selesai');set('totalBalance',money(s.unpaid));set('balanceCaption','Baki belum selesai pada bulan ini');document.querySelector('.metric.balance').classList.toggle('negative',s.unpaid>0);
 set('progressPercent',s.amount?percent+'%':'—');$('progressBar').style.width=percent+'%';$('progress').setAttribute('aria-valuenow',percent);set('progressPaid',money(s.applied));set('progressUnpaid',money(s.unpaid));set('completedCount',s.completed);set('pendingCount',s.pending);set('excess',money(s.excess)); 
 set('countAll',r.length);set('countDone',s.completed);set('countPending',s.pending);renderIncome();
 const chart=$('categoryChart');chart.replaceChildren();const cats=categoryTotals(r);
 if(!cats.length){const msg=document.createElement('div');msg.className='empty-categories';msg.textContent='Belum ada rekod untuk bulan ini.';chart.append(msg)}
 for(const [cat,total] of cats){
   const row=document.createElement('div');row.className='category-row';
   const label=document.createElement('div');label.textContent=cat;label.title=cat;
   const track=document.createElement('div');track.className='cat-track';
   const fill=document.createElement('div');fill.className='cat-fill';fill.style.width=(s.amount?Math.max(0,total/s.amount*100):0)+'%';track.append(fill);
   const value=document.createElement('span');value.className='cat-value';value.textContent=money(total);row.append(label,track,value);chart.append(row)
 }
}
function filteredRows(){const q=$('search').value.trim().toLocaleLowerCase('ms'),cat=$('categoryFilter').value,status=$('statusFilter').value;return rows().filter(r=>(!q||[r.description,r.category,r.notes,r.reference||''].some(v=>String(v||'').toLocaleLowerCase('ms').includes(q)))&&(!cat||r.category===cat)&&(!status||(status==='done'?r.paid>=r.amount:status==='notdone'?r.paid<r.amount:statusOf(r)===status)))}
function syncTabs(){document.querySelectorAll('.ptab').forEach(b=>{const active=b.dataset.status===$('statusFilter').value;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))})}
function cell(row,text,cls){const e=document.createElement('td');e.textContent=text;if(cls)e.className=cls;row.append(e);return e}
function action(label,fn,cls=''){const b=document.createElement('button');b.type='button';b.className='row-action '+cls;b.textContent=label;b.addEventListener('click',fn);return b}
function renderRows(){
 const results=filteredRows(), table=$('expenseRows'),s=calculate(results);table.replaceChildren();
 set('filterCount',results.length+' daripada '+rows().length+' rekod');syncTabs();
 for(const r of results){
  let tr=document.createElement('tr'),first=cell(tr,'','description'),label=document.createElement('span');label.textContent=r.description;first.append(label);if(r.mandatoryKey){const tag=document.createElement('span');tag.className='mandatory-tag';tag.textContent='Wajib';first.append(tag)}if(isCarry(r)){const tag=document.createElement('span');tag.className='carry-tag';tag.textContent='Tunggakan · '+formatMonth(r.carryFromMonth);first.append(tag)}let cat=document.createElement('span');cat.className='category-label';cat.textContent=r.category;first.append(cat);
  if(r.notes){first.title='Catatan: '+r.notes}
  cell(tr,money(r.amount),'money');cell(tr,money(r.paid),'money');cell(tr,money(balanceDue(r)),'money '+(r.amount>r.paid?'due':''));
  const stat=cell(tr,'');const badge=document.createElement('span');badge.className='status '+statusOf(r);badge.textContent=statusNames[statusOf(r)];stat.append(badge);
  const dateCell=cell(tr,formatDate(r.date),'date-cell');if(r.reference){const ref=document.createElement('span');ref.className='record-ref';ref.textContent='Ref: '+r.reference;dateCell.append(ref)}const td=cell(tr,'');let actions=document.createElement('div');actions.className='actions';
  if(r.paid<r.amount)actions.append(action('Bayar',()=>openEdit(r,true)));
  actions.append(action('Resit'+(r.receipts?.length?' ('+r.receipts.length+')':''),()=>openReceipt(r)),action('Sunting',()=>openEdit(r)));if(isCarry(r))actions.append(action('Asal',()=>{state.selected=r.carryFromMonth;persist();refresh(true)}));else actions.append(action('Padam',()=>openDelete(r),'delete'));td.append(actions);table.append(tr)
 }
 if(!results.length){const tr=document.createElement('tr'),td=cell(tr,'Tiada rekod untuk dipaparkan.','empty');td.colSpan=7;table.append(tr)}
 set('filteredAmount',money(s.amount));set('filteredPaid',money(s.paid));set('filteredBalance',money(s.unpaid))
}
function refresh(resetFilters=false){
 const picker=$('monthPicker');setOptions(picker,Object.keys(state.months).sort().reverse().map(k=>[k,formatMonth(k)]),state.selected,false);
 const cats=[...new Set(rows().map(r=>r.category))].sort((a,b)=>a.localeCompare(b));setOptions($('categoryFilter'),cats.map(c=>[c,c]),resetFilters?'':$('categoryFilter').value,true);
 if(resetFilters){$('search').value='';$('statusFilter').value=''}
 $('categoriesList').replaceChildren(...allCategories().map(c=>new Option(c,c)));const i=income();$('salaryInput').value=i.salary===null||i.salary===undefined?'':(i.salary/100).toFixed(2);$('extraInput').value=i.extra===null||i.extra===undefined?'':(i.extra/100).toFixed(2);renderSummary();renderRows();refreshReport()
}
function refreshReport(){if(!$('reportPanel').hidden)renderPaymentReport($('reportDocument'),rows(),state.selected,formatMonth,money,formatDate)}
$('openReport').onclick=()=>{$('reportPanel').hidden=false;refreshReport();$('reportPanel').scrollIntoView({behavior:'smooth',block:'start'})};
$('closeReport').onclick=()=>{$('reportPanel').hidden=true;$('openReport').focus()};
$('printPayment').onclick=()=>{refreshReport();printPaymentReport($('reportDocument'),state.selected)};
function openEdit(r=null,pay=false){
 editing=r?.id||null;$('dialogTitle').textContent=pay?'Rekod bayaran':r?'Sunting rekod':'Tambah rekod';
 $('description').value=r?.description||'';$('category').value=r?.category||'';$('amount').value=r?(r.amount/100).toFixed(2):'';
 $('paid').value=r?((pay?r.amount:r.paid)/100).toFixed(2):'0.00';$('date').value=pay?today():r?.date||'';$('notes').value=r?.notes||'';$('reference').value=r?.reference||'';$('priority').value=r?defaultPriority(r):'flexible';$('dueDate').value=r?.dueDate||'';$('partialAllowed').checked=r?.partialAllowed===true;$('recurring').checked=!!r?.mandatoryKey;
 const carried=isCarry(r);for(const id of ['description','category','amount','dueDate'])$(id).readOnly=carried;$('priority').disabled=carried;$('recurring').disabled=carried;$('editCarryNote').hidden=!carried;showEditBalance();$('editDialog').showModal();if(pay)$('paid').focus();else $('description').focus()
}
function showEditBalance(){set('editBalance',money(Math.max(0,toCents($('amount').value)-toCents($('paid').value))))}
function openDelete(r){if(isCarry(r))return;if(carryDependents(state,state.selected,r.id).some(d=>hasCarryActivity(d.row))){toast('Rekod ini mempunyai bayaran atau catatan bulan seterusnya. Semak rekod tunggakan dahulu.');return}deleting=r.id;set('deleteMessage','Rekod “'+r.description+'” akan dipadam daripada '+formatMonth(state.selected)+'.');$('deleteDialog').showModal()}
$('expenseForm').addEventListener('submit',e=>{e.preventDefault();let description=$('description').value.trim(),category=$('category').value.trim();if(!description||!category){toast('Sila isi butiran dan kategori.');return}
 const previous=rows().find(r=>r.id===editing);
 const record={...previous,id:editing||uid(),description,category,amount:isCarry(previous)?previous.amount:toCents($('amount').value),paid:toCents($('paid').value),date:$('date').value,notes:$('notes').value.trim(),reference:$('reference').value.trim(),priority:$('priority').value,dueDate:$('dueDate').value,partialAllowed:$('partialAllowed').checked,mandatoryKey:!isCarry(previous)&&$('recurring').checked?(previous?.mandatoryKey||'recurring-'+uid()):'',receipts:previous?.receipts||[]};if(editing){const idx=rows().findIndex(r=>r.id===editing);if(idx>=0)rows()[idx]=record}else rows().push(record);
 persist();refresh();$('editDialog').close();toast('Rekod dikemas kini. Semak status penyegerakan.')});
$('deleteForm').addEventListener('submit',e=>{e.preventDefault();const origin=state.selected;const dependents=carryDependents(state,origin,deleting);if(dependents.some(d=>hasCarryActivity(d.row))){$('deleteDialog').close();toast('Rekod tidak boleh dipadam kerana terdapat rekod bayaran atau catatan selepas bulan asal.');return}for(const d of dependents)state.months[d.month]=state.months[d.month].filter(r=>r!==d.row);state.months[origin]=rows().filter(r=>r.id!==deleting);persist();refresh();$('deleteDialog').close();toast('Rekod dipadam daripada paparan. Semak status penyegerakan.')});
$('addRow').onclick=()=>openEdit();$('amount').oninput=showEditBalance;$('paid').oninput=showEditBalance;
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('monthPicker').onchange=e=>{state.selected=e.target.value;persist();refresh(true)};
$('newMonth').onclick=()=>{let [year,month]=state.selected.split('-').map(Number);month++;if(month>12){month=1;year++}$('newMonthValue').value=year+'-'+String(month).padStart(2,'0');$('copyMonth').checked=false;set('monthError','');$('monthDialog').showModal()};
$('monthForm').addEventListener('submit',e=>{e.preventDefault();let k=$('newMonthValue').value;if(!validMonth(k)){set('monthError','Sila pilih bulan yang sah.');return}if(state.months[k]){set('monthError','Bulan ini sudah wujud. Pilih melalui senarai bulan.');return}
 createLedgerMonth(state,k,$('copyMonth').checked,uid);persist();refresh(true);$('monthDialog').close();toast('Bulan baharu dicipta. Semak status penyegerakan.')});
['search','categoryFilter','statusFilter'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',renderRows));
document.querySelectorAll('.ptab').forEach(b=>b.addEventListener('click',()=>{$('statusFilter').value=b.dataset.status;$('categoryFilter').value='';$('search').value='';renderRows()}));
for(const [id,field] of [['salaryInput','salary'],['extraInput','extra']])$(id).addEventListener('input',()=>{const el=$(id);if(!el.validity.valid)return;state.incomes[state.selected]={...income(),[field]:el.value===''?null:toCents(el.value)};persist();renderIncome()});
function download(name,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function csvField(value){let s=String(value??'');if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+(\.\d+)?$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
$('exportCsv').onclick=()=>{let r=rows();const values=[['Bulan','Kategori','Butiran','Peruntukan (RM)','Dibayar (RM)','Baki (RM)','Status','Tarikh bayar','No. rujukan','Catatan'],...r.map(x=>[state.selected,x.category,x.description,(x.amount/100).toFixed(2),(x.paid/100).toFixed(2),(balanceDue(x)/100).toFixed(2),statusNames[statusOf(x)],x.date,x.reference||'',x.notes])];let s=calculate(r);values.push(['','','JUMLAH',(s.amount/100).toFixed(2),(s.paid/100).toFixed(2),(s.unpaid/100).toFixed(2),'','','','']);download('belanja-'+state.selected+'.csv','\uFEFF'+values.map(v=>v.map(csvField).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast('Eksport CSV disediakan.')};
$('backup').onclick=()=>download('lokokaya-sandaran-'+today()+'.json',JSON.stringify(state,null,2),'application/json');
$('restore').onclick=()=>$('restoreFile').click();
$('restoreFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error('Fail terlalu besar.');const restored=sanitize(JSON.parse(await file.text()));if(!confirm('Pulihkan sandaran ini? Semua rekod dalam akaun LokoKaya anda akan digantikan.'))return;state=restored;state.december2026Imported=true;state.mandatoryV1=true;persist();refresh(true);toast('Sandaran dimuatkan. Semak status penyegerakan.')}catch(err){toast('Gagal memulihkan: '+err.message)}finally{e.target.value=''}};
let receiptTarget=null,receiptToken=0,receiptUpload=null,receiptScanRunning=false,receiptUrl=null;
function renderReceiptHistory(r){
 const history=$('receiptHistory');history.replaceChildren();
 for(const a of r.receipts||[]){
  const el=document.createElement('div');el.className='receipt-entry';const left=document.createElement('div'),name=document.createElement('b'),details=document.createElement('small');name.textContent=a.name||'Resit';details.textContent=money(a.amount)+' · '+formatDate(a.date)+(a.reference?' · '+a.reference:'');left.append(name,details);
  const button=action('Buka resit',async()=>{try{const file=await ReceiptStorage.get(a.id);if(!file){toast('Fail resit tidak ditemui dalam Google Drive. Semak peranti asal jika ini resit lama.');return}download(a.name||'resit',file,file.type||'application/octet-stream')}catch{toast('Resit tidak dapat dibuka.')}});el.append(left,button);history.append(el)
 }
}
function openReceipt(r){
 receiptTarget={month:state.selected,id:r.id};receiptToken++;receiptScanRunning=false;receiptUpload=null;
 if(receiptUrl){URL.revokeObjectURL(receiptUrl);receiptUrl=null}
 $('receiptForm').reset();$('receiptFile').disabled=false;$('saveReceipt').disabled=false;$('receiptPreview').replaceChildren();
 $('receiptMode').value=r.paid>=r.amount?'existing':'new';set('receiptError','');set('receiptScanStatus','Pilih resit untuk dibaca secara automatik.');
 set('receiptItem',r.description+'  |  Baki '+money(balanceDue(r)));renderReceiptHistory(r);$('receiptDialog').showModal()
}
function fillReceipt(text){
 const data=receiptFields(text);$('receiptAmount').value=data.amount===null?'':(data.amount/100).toFixed(2);$('receiptDate').value=data.date;$('receiptReference').value=data.reference;$('receiptConfirm').checked=false;
 const count=(data.amount===null?0:1)+(data.date?1:0)+(data.reference?1:0);
 set('receiptScanStatus',count===3?'Bacaan selesai. Sila semak ketiga-tiga maklumat sebelum simpan.':count?'Sebahagian maklumat ditemui. Lengkapkan medan yang belum diisi.':'Maklumat tidak dapat dikenal pasti. Masukkan secara manual berdasarkan resit.');
}
$('receiptFile').addEventListener('change',async()=>{
 const file=$('receiptFile').files[0];let token=++receiptToken;receiptUpload=null;set('receiptError','');$('receiptConfirm').checked=false;$('receiptPreview').replaceChildren();if(receiptUrl){URL.revokeObjectURL(receiptUrl);receiptUrl=null}
 if(!file)return;if(file.size>12*1024*1024||file.size===0||!(/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type)||/\.(jpe?g|png|webp|pdf)$/i.test(file.name))){$('receiptFile').value='';set('receiptError','Gunakan JPEG, PNG, WebP atau PDF yang sah sehingga 12 MB.');return}
 receiptUpload=file;if(file.type.startsWith('image/')){const img=document.createElement('img');img.className='receipt-img';img.alt='Pratonton resit yang dipilih';receiptUrl=URL.createObjectURL(file);img.src=receiptUrl;$('receiptPreview').append(img)}
 $('receiptAmount').value='';$('receiptDate').value='';$('receiptReference').value='';$('receiptText').value='';receiptScanRunning=true;$('saveReceipt').disabled=true;$('receiptFile').disabled=true;
 try {
  set('receiptScanStatus','Menyediakan bacaan resit secara tempatan…');
  const result=await scanReceipt(file,msg=>{if(receiptToken===token)set('receiptScanStatus',msg)});
  if(receiptToken===token){$('receiptText').value=result.slice(0,28000);fillReceipt(result)}
 }catch(err){if(receiptToken===token)set('receiptScanStatus',err.message==='Modul OCR tidak dapat dimuatkan.'?'Modul OCR gagal dimuatkan. Muat semula halaman dan cuba lagi. Anda juga boleh isi maklumat secara manual.':err.message==='OCR mengambil masa terlalu lama.'?'OCR mengambil masa terlalu lama. Cuba gambar yang lebih kecil atau jelas, atau isi maklumat secara manual.':'OCR tidak dapat membaca fail ini. Sila isi maklumat secara manual atau tampal teks resit.')}
 finally{if(receiptToken===token){receiptScanRunning=false;$('receiptFile').disabled=false;$('saveReceipt').disabled=false}}
});
$('parseText').onclick=()=>fillReceipt($('receiptText').value);
for(const id of ['receiptAmount','receiptDate','receiptReference','receiptMode'])$(id).addEventListener('input',()=>{$('receiptConfirm').checked=false});
$('receiptDialog').addEventListener('close',()=>{receiptToken++;receiptScanRunning=false;receiptUpload=null;if(receiptUrl){URL.revokeObjectURL(receiptUrl);receiptUrl=null}});
$('receiptForm').addEventListener('submit',async e=>{
 e.preventDefault();if(receiptScanRunning||!receiptUpload||!receiptTarget){set('receiptError','Pilih resit dan tunggu bacaan selesai.');return}
 const {month,id}=receiptTarget,r=state.months[month]?.find(x=>x.id===id);if(!r){set('receiptError','Rekod perbelanjaan tidak dijumpai.');return}
 const amount=toCents($('receiptAmount').value),date=$('receiptDate').value,reference=$('receiptReference').value.trim(),mode=$('receiptMode').value,file=receiptUpload;
 if(!Number.isSafeInteger(amount)||amount<=0||!date||!$('receiptConfirm').checked){set('receiptError','Semak jumlah, tarikh dan sahkan maklumat terlebih dahulu.');return}
 if(mode==='existing'&&amount>r.paid){set('receiptError','Jumlah resit melebihi bayaran yang sudah direkod. Pilih tambah bayaran baharu atau betulkan jumlah.');return}
 if((r.receipts||[]).some(a=>reference?a.reference?.toLowerCase()===reference.toLowerCase():a.amount===amount&&a.date===date&&a.name===file.name)){set('receiptError','Resit dengan maklumat sama sudah direkodkan untuk perbelanjaan ini.');return}
 $('saveReceipt').disabled=true;set('receiptError','');const receiptId=uid();
 try {await ReceiptStorage.put(receiptId,file,month);const a={id:receiptId,name:file.name,amount,date,reference,mode};r.receipts=[...(r.receipts||[]),a];if(mode==='new')r.paid+=amount;r.date=date;r.reference=reference;const saved=persist();refresh();$('receiptDialog').close();toast(saved?'Fail resit disimpan dalam Google Drive. Rekod bayaran sedang disegerakkan.':'Rekod dikemas kini dalam sesi ini; simpan sandaran kerana penyegerakan gagal.')}
 catch{set('receiptError','Fail tidak dapat disimpan dalam Google Drive. Semak sambungan, kebenaran dan ruang storan. Bayaran belum ditambah.')}
 finally{$('saveReceipt').disabled=false}
});
if(reconcileCarry(state,uid))cloud.queue(state);
refresh(true);
set('storageStatus','Rekod kewangan dan fail resit asal disimpan dalam Google Drive. Sandaran JSON tidak merangkumi fail resit asal.');
// Migrate the former public edition only after explicit confirmation from the authenticated owner.
if(cloud.initial===null){
 try {
   const old=localStorage.getItem('lokokaya-public-v1');
   if(old){
     const imported=sanitize(JSON.parse(old));
     if(Object.values(imported.months).some(x=>x.length)||Object.values(imported.incomes).some(x=>x.salary!==null||x.extra!==null)){
       if(confirm('Rekod daripada versi lama ditemui pada pelayar ini. Import ke Google Drive peribadi anda?')){
         state=imported;persist();refresh(true);toast('Rekod lama dimuatkan. Semak status penyegerakan.');
       }
     }
   }
 }catch{toast('Rekod lama tidak dapat dibaca. Gunakan fail sandaran JSON.')}
}


window.LokoKayaGetState=()=>state;
window.LokoKayaMigrateReceipts=async()=>{
 const existing=await cloud.listReceipts();let missing=0,failed=0,copied=0;
 const seen=new Set();
 for(const [month,records] of Object.entries(state.months)){
  for(const record of records)for(const a of record.receipts||[]){
   if(seen.has(a.id))continue;seen.add(a.id);
   if(await cloud.hasReceipt(a.id,existing))continue;
   try{
    const original=await LegacyReceiptStorage.get(a.id);
    if(!original){missing++;continue}
    await cloud.putReceipt(a.id,original,month,a.name||original.name);copied++;
   }catch{failed++}
  }
 }
 return {missing,failed,copied};
};
window.LokoKayaReady=true;
