// Web SDK configuration is public. Authorization is enforced by Firestore Rules,
// not by a client-side email comparison. No financial data is kept in this file.
const config={
  apiKey:"AIzaSyCGiG7yKh-XrhWEpwy7Ifu5b2P74f4YTk4",
  authDomain:"lokokaya-737c3.firebaseapp.com",
  projectId:"lokokaya-737c3",
  appId:"1:332502185553:web:b8b8bcd900dd320e656a70",
  messagingSenderId:"332502185553"
};
const byId=id=>document.getElementById(id);
const login=byId('loginScreen'),dashboard=byId('secureApp'),button=byId('googleLogin');
const tell=message=>{byId('authStatus').textContent=message;};
const status=(message,error=false)=>{
  byId('cloudStatus').textContent=message;
  document.querySelector('.sync-banner').dataset.state=error?'error':'ok';
  byId('retrySync').hidden=!error;
};
const hideDashboard=()=>{dashboard.hidden=true;dashboard.inert=true;login.hidden=false;};
const revealDashboard=()=>{dashboard.inert=false;dashboard.hidden=false;login.hidden=true;};
const base='https://www.gstatic.com/firebasejs/13.5.1/';
try {
  const [{initializeApp}, {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged,setPersistence,browserSessionPersistence}, {getFirestore,doc,getDocFromServer,runTransaction,serverTimestamp}]=await Promise.all([
    import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')
  ]);
  const app=initializeApp(config), auth=getAuth(app), db=getFirestore(app);
  await setPersistence(auth,browserSessionPersistence);
  const ownerDoc=doc(db,'private','owner');
  let loaded=false, epoch=0, bridge=null, loginMessage='';
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  button.onclick=async()=>{
    button.disabled=true;tell('Membuka pengesahan Google…');
    try{await signInWithPopup(auth,provider)}
    catch(e){tell(e.code==='auth/popup-closed-by-user'?'Log masuk dibatalkan.':'Log masuk gagal. Semak sambungan dan cuba lagi.');button.disabled=false}
  };
  async function loadScripts(){
    for(const name of ['data.js','core.js','finance.js','receipt.js','app.js']){
      await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='./'+name;s.onload=resolve;s.onerror=()=>reject(Error('Gagal memuatkan '+name));document.head.append(s)});
    }
  }
  function makeBridge(user,snapshot){
    let revision=snapshot.exists()?snapshot.data().revision:0;
    let initial=snapshot.exists()?JSON.parse(snapshot.data().payload):null;
    if(!Number.isSafeInteger(revision)||revision<0)throw Error('Format data awan tidak sah.');
    let pending=null,running=null,timer=null,blocked=false,conflict=false;
    const active=()=>!blocked&&auth.currentUser?.uid===user.uid;
    const dirty=()=>!!(pending||running);
    const queue=value=>{
      if(!active())return false;
      const payload=JSON.stringify(value);
      pending=payload;clearTimeout(timer);
      if(new TextEncoder().encode(payload).length>850000){status('Rekod melebihi had simpanan. Eksport sandaran dan kecilkan rekod sebelum mencuba lagi.',true);return false}
      if(conflict){status('Rekod berubah pada peranti lain. Eksport sandaran sebelum muat semula untuk mengelakkan kehilangan data.',true);return false}
      status('Perubahan menunggu penyegerakan…');timer=setTimeout(()=>flush(),450);return true;
    };
    async function flush(){
      clearTimeout(timer);
      if(running){await running;return pending?flush():true}
      if(!active()||conflict)return false;
      if(!pending)return true;
      const payload=pending;
      if(new TextEncoder().encode(payload).length>850000)return false;
      pending=null;
      status('Menyimpan ke Firebase…');
      running=(async()=>{
        try {
          const next=await runTransaction(db,async tx=>{
            const current=await tx.get(ownerDoc);
            const currentRev=current.exists()?current.data().revision:0;
            if(!Number.isSafeInteger(currentRev)||currentRev!==revision){const err=Error('conflict');err.isConflict=true;throw err}
            if(!active())throw Error('session-ended');
            tx.set(ownerDoc,{payload,revision:revision+1,updatedAt:serverTimestamp()});
            return revision+1;
          });
          revision=next;
          if(active())status(pending?'Perubahan menunggu penyegerakan…':'Rekod disimpan dalam Firebase.');
        }catch(error){
          if(!pending)pending=payload;
          conflict=error.isConflict===true;
          if(active())status(conflict?'Rekod berubah pada peranti lain. Eksport sandaran sebelum muat semula.':'Gagal menyegerak. Data masih dalam sesi ini. Cuba semula atau eksport sandaran.',true);
          return false;
        }
        return true;
      })();
      const result=await running;running=null;
      if(result&&pending&&active())return flush();
      return result;
    }
    addEventListener('beforeunload',event=>{if(active()&&dirty()){event.preventDefault();event.returnValue=''}});
    byId('retrySync').onclick=()=>flush();
    return {initial,queue,flush,dirty,lock:()=>{blocked=true;clearTimeout(timer)}};
  }
  onAuthStateChanged(auth,async user=>{
    const generation=++epoch;
    hideDashboard();
    if(!user){
      bridge?.lock();
      if(loaded){location.reload();return}
      tell(loginMessage||'Sila gunakan akaun Google anda.');loginMessage='';button.disabled=false;return
    }
    button.disabled=true;tell('Menyemak akses pemilik…');
    try{
      // A server read (including a missing document) proves the account is
      // permitted by the deployed server-side rules; do not open on cache hits.
      const snap=await getDocFromServer(ownerDoc);
      if(generation!==epoch||auth.currentUser?.uid!==user.uid)return;
      if(loaded){location.reload();return}
      bridge=makeBridge(user,snap);
      window.LokoKayaCloud=bridge;loaded=true;
      status(snap.exists()?'Rekod peribadi dimuatkan daripada Firebase.':'Sedia. Tambah rekod atau pulihkan sandaran.');
      await loadScripts();
      if(!window.LokoKayaReady)throw Error('Dashboard gagal dimuatkan.');
      if(generation!==epoch||auth.currentUser?.uid!==user.uid){hideDashboard();return}
      revealDashboard();
      byId('signOut').onclick=async()=>{
        if(bridge.dirty()&&!await bridge.flush()){
          if(!confirm('Perubahan belum disimpan. Log keluar akan membuang perubahan sesi ini. Teruskan?'))return;
        }
        bridge.lock();hideDashboard();await signOut(auth);
      };
    }catch(e){
      bridge?.lock();hideDashboard();
      let message=e.code==='permission-denied'?'Akaun Google ini tidak dibenarkan mengakses LokoKaya.':'Tidak dapat mengesahkan akses atau memuatkan rekod. Sila cuba lagi.';
      loginMessage=message;
      try{await signOut(auth)}catch{}
      tell(message);button.disabled=false;
    }
  });
}catch(e){hideDashboard();tell('Modul log masuk tidak dapat dimuatkan. Muat semula halaman dan semak sambungan internet.')}
