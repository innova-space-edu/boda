/* V35: durable device queue. No access token stored in IndexedDB. */
(function(root){'use strict';
const CHUNK=4194304,validId=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const offset=(x,size)=>{if(!Number.isSafeInteger(x)||x<0||x>size)throw Error('Desplazamiento inválido');return x};
const permanent=e=>[400,401,403,404,413,415,422,507].includes(e.status);
const delay=n=>Math.min(60000,1500*2**Math.min(n,6))+Math.floor(Math.random()*1000);
function database(){return new Promise((resolve,reject)=>{const req=indexedDB.open('ce-gallery-uploads-v35',1);req.onupgradeneeded=()=>{const st=req.result.createObjectStore('jobs',{keyPath:'localId'});st.createIndex('scope','scope')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Cierra otras pestañas de la galería.'))})}
function tx(db,mode,work){return new Promise((resolve,reject)=>{const t=db.transaction('jobs',mode),st=t.objectStore('jobs');let req;try{req=work(st)}catch(e){t.abort();reject(e);return}t.oncomplete=()=>resolve(req?.result);t.onabort=t.onerror=()=>reject(t.error||Error('No se pudo guardar la cola.'))})}
async function transfer(job,api,save,paused=()=>false){
 if(paused())return false;
 if(!job.remoteId){const start=await api('/uploads',{method:'POST',body:JSON.stringify({filename:job.name,size:job.size,kind:job.kind,caption:job.caption}),headers:{'Content-Type':'application/json'}});if(!validId(start.id))throw Error('Identificador inválido');job.remoteId=start.id;job.offset=offset(start.offset,job.size);await save(job)}
 const path='/uploads/'+job.remoteId;const state=await api(path);
 if(state.finished===true){if(state.id!==job.remoteId||state.offset!==job.size)throw Error('Comprobante de recepción inválido');return true}
 job.offset=offset(state.offset,job.size);await save(job);
 while(job.offset<job.size){if(paused())return false;const from=job.offset,end=Math.min(from+CHUNK,job.size);const result=await api(path,{method:'PATCH',headers:{'Content-Type':'application/octet-stream','Upload-Offset':String(from)},body:job.file.slice(from,end)});if(result.offset!==end)throw Error('Fragmento no confirmado');job.offset=end;await save(job)}
 if(paused())return false;job.finishing=true;await save(job);
 const receipt=await api(path+'/finish',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(receipt.id!==job.remoteId)throw Error('Recepción no confirmada.');return true
}
async function create({api,key,actor,panel,onComplete,onError}){
 if(!root.indexedDB||!navigator.locks||!crypto.subtle)throw Error('Este navegador no admite la cola persistente. Actualiza el navegador para subir archivos.');
 const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(actor+':'+key))),x=>x.toString(16).padStart(2,'0')).join('');
 const db=await database(),list=()=>tx(db,'readonly',st=>st.index('scope').getAll(scope)),put=j=>tx(db,'readwrite',st=>st.put(j)),remove=id=>tx(db,'readwrite',st=>st.delete(id));
 let running=false,stopped=false,activeId=null,renderEpoch=0,queueUrls=[],nextPump=false;function clearQueueUrls(){for(const u of queueUrls)URL.revokeObjectURL(u);queueUrls=[]}const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n},btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 async function render(){const epoch=++renderEpoch,jobs=(await list()).sort((a,b)=>a.created-b.created);if(epoch!==renderEpoch)return;clearQueueUrls();panel.hidden=!jobs.length;panel.replaceChildren();if(!jobs.length)return;
 const head=el('div');head.className='queue-heading';head.append(el('strong','Cola de envío · '+jobs.length+' archivo(s)'),btn(stopped?'Reanudar':'Pausar',()=>{stopped=!stopped;render().catch(onError);kick()}));panel.append(head,el('p','Guardados en este dispositivo. Puedes cerrar la página y volver con el mismo enlace. Mantén la página abierta para continuar enviando.'));
 for(const [index,j] of jobs.entries()){const row=el('div');row.className='queue-row';const thumb=el('span',j.file.type?.startsWith('video/')?'▶':'▤');thumb.className='queue-thumb';if(index<6&&j.file.type?.startsWith('image/')&&j.size<=8*1024*1024){const url=URL.createObjectURL(j.file);queueUrls.push(url);const img=el('img');img.src=url;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();thumb.replaceChildren(img)}const info=el('div');info.className='queue-info';const progress=el('progress');progress.max=j.size;progress.value=j.offset||0;progress.setAttribute('aria-label','Progreso de '+j.name);const percent=Math.floor(100*(j.offset||0)/j.size);info.append(el('strong',j.name),el('small',j.blocked?'Requiere atención: '+j.error:j.localId===activeId?'Enviando '+percent+' %':j.nextAt>Date.now()?'En espera · reintento automático':stopped?'En pausa · '+percent+' %':'En cola · '+percent+' %'),progress);row.append(thumb,info);if(j.blocked)row.append(btn('Reintentar',async()=>{try{await navigator.locks.request('ce-gallery-upload-v35',async()=>{const fresh=await tx(db,'readonly',st=>st.get(j.localId));if(fresh?.blocked){fresh.blocked=false;fresh.nextAt=0;fresh.error='';await put(fresh)}});kick()}catch(e){onError(e)}}));panel.append(row)}
 }
 async function enqueue(files,kind,caption){
 if(!files.length||files.some(f=>!f.size))throw Error('Selecciona archivos no vacíos.');try{await navigator.storage?.persist?.()}catch{}
 const now=Date.now(),jobs=files.map((file,i)=>({localId:crypto.randomUUID(),scope,file,name:file.name,size:file.size,kind,caption,created:now+i,offset:0,attempts:0,nextAt:0}));
 try{await tx(db,'readwrite',st=>{for(const j of jobs)st.add(j)})}catch(e){throw Error('No hay espacio local suficiente o no se pudo conservar la selección. Reduce la cantidad; ningún archivo de esta selección se ha enviado.')}
 render().catch(onError);kick()
 }
 async function pump(){if(running||stopped||navigator.onLine===false)return;running=true;
 try{await navigator.locks.request('ce-gallery-upload-v35',{ifAvailable:true},async lock=>{if(!lock||stopped)return;const jobs=(await list()).sort((a,b)=>a.created-b.created),j=jobs.find(x=>!x.blocked&&(x.nextAt||0)<=Date.now());if(!j)return;activeId=j.localId;await render();
 try{const done=await transfer(j,api,async x=>{await put(x);render().catch(onError)},()=>stopped);if(done){await remove(j.localId);onComplete(j);nextPump=true}}catch(e){j.attempts=(j.attempts||0)+1;j.blocked=permanent(e);j.error=j.blocked?(e.status===404?'Recepción no confirmada; no se creará otra subida automáticamente.':e.message):'';j.nextAt=Date.now()+delay(j.attempts);await put(j);if(j.blocked)onError(e)}finally{activeId=null;await render()}})}catch(e){onError(e)}finally{running=false;if(nextPump){nextPump=false;root.setTimeout(kick,150)}}}
 const kick=()=>{void pump()};root.addEventListener('online',kick);root.addEventListener('pageshow',kick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)kick()});root.setInterval(()=>{kick();if(!running)render().catch(onError)},3000);await render();kick();return {enqueue}
}
root.GalleryUploadQueue={create,transfer,permanent,delay};
})(typeof window==='undefined'?globalThis:window);
