// Public Firebase Web SDK configuration. Firestore server rules still enforce
// owner-only access. Firestore is read solely as access gate and migration source.
import {DriveStore,DRIVE_SCOPE} from './drive.js?v=drive3';
const config={
  apiKey:"AIzaSyCGiG7yKh-XrhWEpwy7Ifu5b2P74f4YTk4",
  authDomain:"lokokaya-737c3.firebaseapp.com",
  projectId:"lokokaya-737c3",
  appId:"1:332502185553:web:b8b8bcd900dd320e656a70",
  messagingSenderId:"332502185553"
};
const byId=id=>document.getElementById(id);
const login=byId('loginScreen'),dashboard=byId('secureApp'),button=byId('googleLogin'),reconnect=byId('connectDrive');
const tell=message=>{byId('authStatus').textContent=message};
const status=(message,error=false,needsDrive=false)=>{
  byId('cloudStatus').textContent=message;
  document.querySelector('.sync-banner').dataset.state=error?'error':'ok';
  byId('retrySync').hidden=!error||needsDrive;
  reconnect.hidden=!needsDrive;
};
const hideDashboard=()=>{dashboard.hidden=true;dashboard.inert=true;login.hidden=false};
const revealDashboard=()=>{dashboard.inert=false;dashboard.hidden=false;login.hidden=true};
const base='https://www.gstatic.com/firebasejs/13.5.1/';
try {
  const [{initializeApp}, {getAuth,GoogleAuthProvider,signInWithPopup,reauthenticateWithPopup,signOut,onAuthStateChanged,setPersistence,browserSessionPersistence}, {getFirestore,doc,getDocFromServer}]=await Promise.all([
    import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')
  ]);
  const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app);
  await setPersistence(auth,browserSessionPersistence);
  const ownerDoc=doc(db,'private','owner');
  let loaded=false,connecting=false,bridge=null,store=null,ownerUid=null;
  let authReady=false,loginMessage='';
  function errorMessage(e,stage='sambungan'){
    if(e.code==='permission-denied')return 'Akaun Google ini tidak dibenarkan mengakses LokoKaya.';
    if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')return 'Pengesahan Google dibatalkan. Sila cuba lagi.';
    if(e.code==='auth/user-mismatch')return 'Pilih akaun Google pemilik yang sama.';
    if(e.name==='DriveError')return e.message;
    const code=typeof e.code==='string'&&/^(?:auth\/)?[a-z-]{1,70}$/.test(e.code)?' ('+e.code+')':'';
    return 'Gagal pada langkah '+stage+code+'. Semak sambungan dan cuba lagi.';
  }
  const active=()=>!!ownerUid&&auth.currentUser?.uid===ownerUid;
  async function loadScripts(){
    for(const name of ['data.js','core.js','finance.js','receipt.js','carry.js','report.js','app.js']){
      await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./'+name+'?v=ledger1';s.onload=resolve;s.onerror=()=>reject(Error('Gagal memuatkan '+name));document.head.append(s)});
    }
  }
  function makeBridge(initial,revision){
    let pending=null,running=null,timer=null,blocked=false,conflict=false,ready=false,receiptOps=0;
    const valid=()=>!blocked&&active();
    const needsDrive=()=>!store.token;
    const failure=err=>{
      if(!valid())return;
      if(err.status===401){store.clearToken();status('Sesi Google Drive tamat. Perubahan belum disimpan; sambung semula.',true,true);}
      else if(err.status===412||err.isConflict){conflict=true;status('Rekod berubah pada peranti lain. Eksport sandaran sebelum muat semula.',true);}
      else status((err.name==='DriveError'?err.message:'Penyegerakan gagal.')+' Perubahan masih dalam sesi ini. Cuba semula atau eksport sandaran.',true);
    };
    const dirty=()=>!!(pending||running||receiptOps);
    const queue=value=>{
      if(!valid())return false;
      pending=JSON.stringify(value);clearTimeout(timer);
      if(conflict){status('Rekod berubah pada peranti lain. Eksport sandaran dahulu.',true);return false}
      if(needsDrive()){status('Sambung semula Google Drive untuk menyimpan perubahan.',true,true);return false}
      status('Perubahan menunggu penyegerakan…');
      if(ready)timer=setTimeout(()=>flush(),450);
      return true;
    };
    async function flush(){
      clearTimeout(timer);
      if(running){await running;return pending?flush():true}
      if(!valid()||conflict||needsDrive())return false;
      if(!pending)return !receiptOps;
      const payload=pending;pending=null;
      status('Menyimpan ke Google Drive…');
      running=(async()=>{
        try{
          revision=await store.save(JSON.parse(payload),revision);
          if(valid())status(pending?'Perubahan menunggu penyegerakan…':'Rekod disimpan dalam Google Drive.');
          return true;
        }catch(error){if(!pending)pending=payload;failure(error);return false}
      })();
      const result=await running;running=null;
      if(result&&pending&&valid())return flush();
      return result&&!receiptOps;
    }
    async function withReceipt(fn){
      if(!valid()||conflict||needsDrive())throw Error('Sambung semula Google Drive.');
      receiptOps++;
      try{return await fn()}catch(e){failure(e);throw e}finally{receiptOps--}
    }
    addEventListener('beforeunload',event=>{if(valid()&&dirty()){event.preventDefault();event.returnValue=''}});
    byId('retrySync').onclick=()=>flush();
    return {initial,queue,flush,dirty,ready:()=>{ready=true},putReceipt:(id,file,month,name)=>withReceipt(()=>store.putReceipt(id,file,month,name)),
      getReceipt:id=>withReceipt(()=>store.getReceipt(id)),listReceipts:()=>withReceipt(()=>store.receipts()),
      hasReceipt:(id,files)=>store.hasReceipt(id,files),lock:()=>{blocked=true;clearTimeout(timer);store.clearToken()}};
  }
  async function connect(isReconnect=false){
    if(connecting||!authReady)return;
    let stage='pengesahan Google';
    connecting=true;button.disabled=true;reconnect.disabled=true;
    if(!isReconnect)tell('Membuka pengesahan Google dan akses fail LokoKaya…');
    else status('Menyambung semula Google Drive…');
    try{
      const provider=new GoogleAuthProvider();provider.addScope(DRIVE_SCOPE);
      provider.setCustomParameters({prompt:'consent',...(auth.currentUser?.email?{login_hint:auth.currentUser.email}:{})});
      const result=auth.currentUser?await reauthenticateWithPopup(auth.currentUser,provider):await signInWithPopup(auth,provider);
      stage='penerimaan token Google Drive';
      const user=result.user,credential=GoogleAuthProvider.credentialFromResult(result);
      if(!credential?.accessToken)throw Error('Tiada token Google Drive.');
      if(auth.currentUser?.uid!==user.uid||!user.email)throw Error('Sesi berubah.');
      if(!isReconnect)tell('Menyemak akses pemilik…');
      stage='semakan akses pemilik';
      const legacy=await getDocFromServer(ownerDoc);
      if(auth.currentUser?.uid!==user.uid)throw Error('Sesi berubah.');
      if(isReconnect&&user.uid!==ownerUid)throw Error('Akaun berubah.');
      ownerUid=user.uid;
      if(isReconnect){
        stage='semakan akaun Drive';
        await store.verifyAccount(user.email,credential.accessToken);
        status('Google Drive disambungkan semula.');
        if(bridge.dirty())await bridge.flush();
        return;
      }
      tell('Memeriksa rekod dan folder peribadi Google Drive…');
      store=new DriveStore(credential.accessToken);
      stage='semakan akaun Drive';
      await store.verifyAccount(user.email);
      stage='membuka folder Drive';
      const existing=await store.open();
      stage='membaca rekod lama';
      const initial=existing?existing.state:legacy.exists()?JSON.parse(legacy.data().payload):null;
      bridge=makeBridge(initial,existing?.revision||0);
      window.LokoKayaCloud=bridge;
      stage='memuatkan aplikasi';
      await loadScripts();loaded=true;
      if(!window.LokoKayaReady||!active())throw Error('Dashboard gagal dimuatkan.');
      // Establish Drive as the source of truth. Legacy Firestore data stays untouched.
      // Validate/normalize via the app before ever uploading a legacy payload.
      stage='pemindahan rekod';
      if(!existing){bridge.queue(window.LokoKayaGetState());if(!await bridge.flush())throw Error('Pemindahan rekod belum selesai.');}
      else status('Rekod peribadi dimuatkan daripada Google Drive.');
      bridge.ready();
      if(bridge.dirty())await bridge.flush();
      byId('driveFolder').href='https://drive.google.com/drive/folders/'+encodeURIComponent(store.root);
      tell('Memeriksa fail resit daripada versi lama…');
      const migration=await window.LokoKayaMigrateReceipts().catch(()=>({missing:0,failed:1}));
      if(!active())throw Error('Sesi berubah.');
      if(migration.missing||migration.failed){
        byId('storageStatus').textContent='Rekod disimpan dalam Google Drive. '+(migration.missing?migration.missing+' fail resit lama tidak ditemui pada peranti ini. ':'')+(migration.failed?'Sebahagian resit lama belum dapat disemak/disalin. ':'')+'Buka peranti asal dan sambung semula untuk memindahkan fail yang masih ada.';
      }
      revealDashboard();
      byId('signOut').onclick=async()=>{
        if(bridge.dirty()&&!await bridge.flush()){
          if(!confirm('Perubahan belum disimpan. Log keluar boleh membuang perubahan sesi ini. Teruskan?'))return;
        }
        bridge.lock();hideDashboard();await signOut(auth);location.reload();
      };
    }catch(e){
      const msg=errorMessage(e,stage);
      if(isReconnect){status(msg,true,true);return}
      bridge?.lock();store?.clearToken();hideDashboard();
      if(e.code==='permission-denied'){loginMessage=msg;try{await signOut(auth)}catch{}}
      // Script globals cannot be safely initialized twice; reload before retry.
      if(loaded||window.LokoKayaCloud){tell(msg+' Muat semula halaman untuk mencuba lagi.');button.textContent='Muat semula halaman';button.onclick=()=>location.reload()}
      else {tell(msg);button.textContent=auth.currentUser?'Sambung Google Drive':'Log masuk dengan Google';}
    }finally{connecting=false;button.disabled=false;reconnect.disabled=false}
  }
  button.onclick=()=>connect(false);reconnect.onclick=()=>connect(true);
  onAuthStateChanged(auth,user=>{
    authReady=true;
    if(loaded){if(!user||user.uid!==ownerUid){bridge?.lock();hideDashboard();location.reload()}return}
    if(connecting)return;
    hideDashboard();
    button.textContent=user?'Sambung Google Drive':'Log masuk dengan Google';
    tell(loginMessage||(user?'Akaun log masuk. Benarkan akses khusus fail LokoKaya dalam Google Drive untuk meneruskan.':'Sila gunakan akaun Google pemilik.'));
    loginMessage='';button.disabled=false;
  });
}catch(e){hideDashboard();tell('Modul log masuk tidak dapat dimuatkan. Muat semula halaman dan semak sambungan internet.')}
