// Drive access is restricted to files created/opened with this app (drive.file).
// Tokens are in memory only. Do not put tokens or record data in the repository.
const API='https://www.googleapis.com/drive/v3';
const UPLOAD='https://www.googleapis.com/upload/drive/v3';
const KIND='lokokayaKind';
const FOLDER='application/vnd.google-apps.folder';
export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
export class DriveError extends Error {
  constructor(message,status=0){super(message);this.name='DriveError';this.status=status;}
}
const qs=obj=>new URLSearchParams(obj).toString();
const escapeQ=s=>String(s).replaceAll('\\','\\\\').replaceAll("'","\\'");
const propQ=(key,value)=>"appProperties has { key='"+escapeQ(key)+"' and value='"+escapeQ(value)+"' }";
const itemFields='id,name,version,mimeType,appProperties,parents';
const jsonBlob=x=>new Blob([JSON.stringify(x)],{type:'application/json'});
const sameEmail=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.trim().toLowerCase()===b.trim().toLowerCase();
const receiptKey=async id=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))),b=>b.toString(16).padStart(2,'0')).join('');
function single(files,label){if(files.length>1)throw new DriveError('Terdapat lebih daripada satu '+label+'. Jangan padam atau tulis ganti sebelum menyemak Google Drive.');return files[0]||null;}
export class DriveStore {
  constructor(token,fetchFn=(url,options)=>fetch(url,options)){this.token=token;this.fetchFn=fetchFn;this.root=null;this.manifest=null;this.known=null;this.lastAttempt=null;this.receiptFolders=new Map();}
  clearToken(){this.token=null;}
  async request(url,opts={},token=this.token){
    if(!token)throw new DriveError('Sambung Google Drive semula.',401);
    const headers=new Headers(opts.headers||{});headers.set('Authorization','Bearer '+token);
    let response;try{response=await this.fetchFn(url,{...opts,headers,cache:'no-store'});}catch{throw new DriveError('Rangkaian tidak dapat mencapai Google Drive API. Semak sambungan internet dan sekatan pelayar.');}
    if(!response.ok){
      let reason='';try{const j=await response.json();reason=j.error?.errors?.[0]?.reason||j.error?.status||'';}catch{}
      const message=response.status===403&&['accessNotConfigured','SERVICE_DISABLED'].includes(reason)?'Google Drive API belum diaktifkan untuk projek LokoKaya.':response.status===403&&['insufficientPermissions','ACCESS_TOKEN_SCOPE_INSUFFICIENT'].includes(reason)?'Kebenaran fail Google Drive belum diberikan. Sambung semula.':response.status===401?'Sesi Google Drive tamat. Sambung semula.':response.status===403?
        'Google Drive menolak akses. Semak kebenaran aplikasi, Drive API dan ruang storan.':
        response.status===404?'Fail LokoKaya tidak ditemui. Semak Google Drive.':
        response.status===412?'Rekod di Google Drive telah berubah pada peranti lain.':
        'Google Drive tidak dapat menyelesaikan permintaan ('+response.status+').';
      const error=new DriveError(message,response.status);error.reason=reason;throw error;
    }
    return response;
  }
  async verifyAccount(email,token=this.token){
    const result=await this.request(API+'/about?'+qs({fields:'user(emailAddress)'}),{},token);
    if(!sameEmail((await result.json()).user?.emailAddress,email))throw new DriveError('Akaun Google Drive tidak sepadan dengan pemilik LokoKaya.');
    this.token=token;
  }
  async list(query){
    const out=[];let pageToken='';
    do{
      const response=await this.request(API+'/files?'+qs({q:'trashed = false and '+query,spaces:'drive',fields:'nextPageToken,files('+itemFields+')',pageSize:'1000',...(pageToken?{pageToken}:{})}));
      const data=await response.json();out.push(...(data.files||[]));pageToken=data.nextPageToken||'';
    }while(pageToken);
    return out;
  }
  async folder(kind,name,parent=null,extra={}){
    const q=[propQ(KIND,kind),"mimeType = '"+FOLDER+"'",...(parent?["'"+escapeQ(parent)+"' in parents"]:[]),...Object.entries(extra).map(([k,v])=>propQ(k,v))].join(' and ');
    const found=single(await this.list(q),'folder '+name);
    if(found)return found.id;
    const meta={name,mimeType:FOLDER,appProperties:{[KIND]:kind,...extra},...(parent?{parents:[parent]}:{})};
    const response=await this.request(API+'/files?'+qs({fields:itemFields}),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(meta)});
    return (await response.json()).id;
  }
  async open(){
    this.root=await this.folder('root','LokoKaya');
    this.manifest=single(await this.list(propQ(KIND,'records')+" and '"+escapeQ(this.root)+"' in parents"),'fail rekod LokoKaya');
    if(!this.manifest)return null;
    const document=await this.readDocument();
    this.known=JSON.stringify(document);
    return document;
  }
  async readDocument(){
    const data=await this.request(API+'/files/'+encodeURIComponent(this.manifest.id)+'?alt=media');
    let document;try{document=await data.json()}catch{throw new DriveError('Google Drive tidak mengembalikan rekod JSON yang sah. Fail tidak diubah.')}
    if(document?.schema!==1||!Number.isSafeInteger(document.revision)||document.revision<1||!document.state)throw new DriveError('Format rekod Google Drive tidak sah. Fail tidak diubah.');
    return document;
  }
  async metadata(id){
    const r=await this.request(API+'/files/'+encodeURIComponent(id)+'?'+qs({fields:itemFields+',trashed'}));
    const m=await r.json();if(m.trashed)throw new DriveError('Fail rekod berada dalam tong sampah Google Drive.',404);return m;
  }
  conflict(){const e=new DriveError('Rekod berubah pada peranti lain. Eksport sandaran sebelum muat semula.',412);e.isConflict=true;return e;}
  async createMedia(meta,blob){
    if(blob.size>5*1024*1024){
      const init=await this.request(UPLOAD+'/files?'+qs({uploadType:'resumable',fields:itemFields}),{method:'POST',headers:{'Content-Type':'application/json','X-Upload-Content-Type':blob.type||'application/octet-stream','X-Upload-Content-Length':String(blob.size)},body:JSON.stringify(meta)});
      const location=init.headers.get('location');
      if(!location||!['https://www.googleapis.com','https://content.googleapis.com'].includes(new URL(location).origin))throw new DriveError('Google Drive tidak memberikan sesi muat naik yang sah.');
      const r=await this.request(location,{method:'PUT',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob});
      return r.json();
    }
    const boundary='lokokaya_'+crypto.randomUUID();
    const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: '+(blob.type||'application/octet-stream')+'\r\n\r\n',blob,'\r\n--'+boundary+'--\r\n']);
    return (await this.request(UPLOAD+'/files?'+qs({uploadType:'multipart',fields:itemFields}),{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})).json();
  }
  async save(state,revision){
    const data={schema:1,revision:revision+1,updatedAt:new Date().toISOString(),state};
    const blob=jsonBlob(data);
    if(blob.size>20*1024*1024)throw new DriveError('Rekod melebihi 20 MB. Eksport sandaran dahulu.');
    if(!this.manifest){
      // Never overwrite an existing record when a concurrent initial upload may have succeeded.
      const exists=await this.list(propQ(KIND,'records')+" and '"+escapeQ(this.root)+"' in parents");
      if(exists.length)throw this.conflict();
      this.lastAttempt=JSON.stringify(data);
      this.manifest=await this.createMedia({name:'rekod-lokokaya.json',mimeType:'application/json',parents:[this.root],appProperties:{[KIND]:'records'}},blob);
    }else{
      await this.metadata(this.manifest.id);
      // Drive metadata versions can change independently of record contents.
      // Compare the actual saved revision and document, not response metadata.
      const remote=await this.readDocument(),remoteJson=JSON.stringify(remote);
      if(remoteJson!==this.known){
        // A previous request may have completed while its response was lost.
        if(remoteJson===this.lastAttempt&&remote.revision===revision+1&&JSON.stringify(remote.state)===JSON.stringify(state)){
          this.known=remoteJson;this.lastAttempt=null;return remote.revision;
        }
        throw this.conflict();
      }
      if(remote.revision!==revision)throw this.conflict();
      this.lastAttempt=JSON.stringify(data);
      const r=await this.request(UPLOAD+'/files/'+encodeURIComponent(this.manifest.id)+'?'+qs({uploadType:'media',fields:itemFields}),{method:'PATCH',headers:{'Content-Type':'application/json'},body:blob});
      const updated=await r.json();if(updated.id!==this.manifest.id)throw new DriveError('Pengenal fail yang dikemas kini tidak sepadan.');
      this.manifest=updated;
    }
    const saved=await this.readDocument();
    if(JSON.stringify(saved)!==JSON.stringify(data))throw this.conflict();
    this.known=JSON.stringify(saved);this.lastAttempt=null;
    return data.revision;
  }
  async receipts(){
    return this.list(propQ(KIND,'receipt'));
  }
  async findReceipt(id){
    return single(await this.list(propQ(KIND,'receipt')+' and '+propQ('receiptKey',await receiptKey(id))),'fail resit yang sama');
  }
  async hasReceipt(id,files){const key=await receiptKey(id);return files.some(f=>f.appProperties?.receiptKey===key);}
  async putReceipt(id,file,month,filename=file.name){
    const key=await receiptKey(id);
    const existing=await this.findReceipt(id);if(existing)return existing.id;
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new DriveError('Bulan resit tidak sah.');
    if(!this.receiptFolders.has('receipts'))this.receiptFolders.set('receipts',await this.folder('receipt-root','Resit',this.root));
    if(!this.receiptFolders.has(month))this.receiptFolders.set(month,await this.folder('receipt-month',month,this.receiptFolders.get('receipts'),{month}));
    const result=await this.createMedia({name:filename||'resit',mimeType:file.type||'application/octet-stream',parents:[this.receiptFolders.get(month)],appProperties:{[KIND]:'receipt',receiptKey:key}},file);
    return result.id;
  }
  async getReceipt(id){
    const file=await this.findReceipt(id);if(!file)return null;
    return (await this.request(API+'/files/'+encodeURIComponent(file.id)+'?alt=media')).blob();
  }
}
