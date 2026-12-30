'use strict';
let repairPending=null,lastRepair=null;
function repairPanel(){
  return block(heading('Smart Repair')+
    '<div class="group">'+choice('method','auto','','Otomatis',config)+choice('method','texture','','Pola',config)+choice('method','line','','Garis',config)+choice('method','gradient','','Gradasi',config)+'</div>'+
    '<p class="sub">'+({auto:'Analisis detail tepi untuk memilih pemulihan gradasi atau pencocokan tekstur.',texture:'Pertahankan titik, garis dan tekstur. Tutupi semua huruf dan tepinya sebelum diproses.',line:'Sambungkan garis lurus atau pola berulang dari kedua sisi area. Tandai seluruh huruf dan sisakan garis yang jelas di kedua sisi.',gradient:'Sambungkan warna dari tepi seleksi dalam beberapa skala. Cocok untuk panel sistem, langit, dan kabut.'})[config.method]+'</p>'+
    '<div class="group">'+choice('shape','brush','','Kuas',config)+choice('shape','rect','','Kotak',config)+'</div>'+
    (config.shape==='brush'?range('brush',config,'Ukuran kuas',2,220,' px')+toggle('combine',config,'Gabungkan sapuan'):'')+
    '<label class="col"><span class="sub">Area yang dihapus</span><select data-field="repairMode"><option value="all">Seluruh sapuan</option><option value="outline">Huruf bertepi putih</option><option value="outlineBlack">Huruf bertepi hitam</option><option value="dark">Teks gelap</option><option value="light">Teks terang</option></select></label>'+
    (config.repairMode.startsWith('outline')?'<p class="sub">Tandai seluruh huruf. Naikkan penutup celah untuk garis tepi yang putus.</p>'+range('threshold',config,'Toleransi tepi',5,125)+range('seal',config,'Penutup celah',0,22,' px'):config.repairMode!=='all'?range('threshold',config,'Kontras minimum',8,160):'')+
    range('spread',config,'Perluas seleksi',0,24,' px')+
    '<p class="sub">Hasil diterapkan ke latar. Tekan urungkan untuk membatalkan.</p>')
}
function resetMask(){
  repairPending=null;mc.clearRect(0,0,mask.width,mask.height);tiled?.refresh('mask')
}
function repairActions(){
  if(repairPending){
    $('action').hidden=false;$('action').innerHTML='<button id="clearMask">Bersihkan seleksi</button><button class="primary" id="applyMask">Pulihkan</button>';
    $('clearMask').onclick=()=>{resetMask();showActions()};
    $('applyMask').onclick=()=>harvest(repairPending);
  }else if(lastRepair&&lastRepair.src===page.src){
    $('action').hidden=false;
    $('action').innerHTML='<button class="accent" id="compare">'+ic('Eye')+'Tahan untuk lihat awal</button><button id="doneCompare" aria-label="Selesai membandingkan">'+ic('X')+'</button>';
    const b=$('compare'),last=lastRepair;
    b.onpointerdown=e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);
      mc.putImageData(last.before,last.x,last.y);tiled?.refresh('mask');mask.style.opacity='1'
    };
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{mask.style.opacity='';resetMask()};
    $('doneCompare').onclick=()=>{lastRepair=null;showActions()}
  }
}
function addStroke(g){
  const pad=config.shape==='brush'?config.brush/2:0;
  let box=repairPending||{minX:page.w,minY:page.h,maxX:0,maxY:0};
  for(let k of ['X','Y']){
    box['min'+k]=Math.min(box['min'+k],g['min'+k]-pad);
    box['max'+k]=Math.max(box['max'+k],g['max'+k]+pad)
  }
  if(config.shape==='brush'&&config.combine){repairPending=box;showActions()}
  else harvest(box)
}
// This function and the cleaner are self-contained so the portable file
// can run computation in a worker without requests to third parties.
function computeRepair({pixels,alpha,w,h,width,options:o},filter){
  const c={canvas:{width},getImageData:()=>({data:pixels}),putImageData(){}};
  const n=makeCleaner(filter).repair(c,{getImageData:()=>({data:alpha})},{x:0,y:0,w,h},o.repairMode,o.threshold,o.spread,o.method,o.seal);
  return {pixels,n}
}
let bloodWorker=null;
function stopBloodWorker(){
  bloodWorker?.terminate();
  bloodWorker=null
}
async function runRaster(input,dialog,readBand){
  const embedded=$('bloodWorkerSource');
  const blood=embedded||location.protocol!=='file:';
  if(!blood&&(input.bitmap||readBand||input.detect))return null;
  const button=$('cancelRepair');
  let worker,url,cancel,aborted=false;
  try{
    if(blood){
      if(!bloodWorker){
        if(embedded)url=URL.createObjectURL(new Blob([embedded.textContent],{type:'text/javascript'}));
        bloodWorker=new Worker(url||'blood/worker.js');
        window.addEventListener('pagehide',stopBloodWorker,{once:true})
      }
      worker=bloodWorker;
    }else{
      const code=makeCleaner.toString()+'\n'+computeRepair.toString()+'\nself.onmessage=e=>{const res=computeRepair(e.data);self.postMessage(res,[res.pixels.buffer])}';
      url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));worker=new Worker(url);
    }
    return await new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>{
        if(data.requestBand&&readBand){
          try{
            const band=readBand(data.top,data.rows);
            worker.postMessage({band},[band.buffer||band])
          }catch(error){reject(error)}
        }else if(data.error)reject(new Error(data.error));
        else resolve(data)
      };
      worker.onerror=worker.onmessageerror=reject;
      cancel=()=>{aborted=true;reject(Error('cancel'))};
      dialog.oncancel=event=>{event.preventDefault();cancel()};
      button.onclick=cancel;
      if(blood)window.addEventListener('pagehide',cancel);
      worker.postMessage(input,input.bitmap?[input.bitmap]:[])
    })
  }catch(error){
    if(blood)stopBloodWorker();
    if(aborted)return;
    if(input.bitmap||readBand||input.detect){console.warn('Memakai jalur cadangan:',error);return null}
    if(blood)console.warn('Smart Repair kembali ke JavaScript:',error);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(!aborted)return computeRepair(input)
  }finally{
    if(worker)worker.onmessage=worker.onerror=worker.onmessageerror=null;
    if(blood&&cancel)window.removeEventListener('pagehide',cancel);
    if(!blood)worker?.terminate();
    if(url)URL.revokeObjectURL(url);
    dialog.oncancel=null;button.onclick=null
  }
}
async function harvest(g,options=config){
  if(busy)return;
  const margin=100;
  let x=Math.max(0,Math.floor(g.minX-margin)),y=Math.max(0,Math.floor(g.minY-margin)),
      w=Math.min(page.w-x,Math.ceil(g.maxX+margin)-x),h=Math.min(page.h-y,Math.ceil(g.maxY+margin)-y);
  if(w*h>1900000||w<1||h<1){resetMask();showActions();toast('Bagi seleksi menjadi beberapa bagian yang lebih kecil.');return}
  const before=ctx.getImageData(x,y,w,h);
  const input={w,h,width:page.w,pixels:before.data.slice(),alpha:mc.getImageData(x,y,w,h).data,options:{...options}};
  resetMask();busy=true;lastRepair=null;
  const dlg=$('waitRepair');$('rasterStatus').textContent='Memulihkan latar…';dlg.showModal();
  try{
    const result=await runRaster(input,dlg);
    if(!result)return;
    if(!result.n){toast(tool==='bubble'?'Tidak ada teks yang dapat dipulihkan.':'Tidak ada area terdeteksi. Coba mode Seluruh sapuan.');return}
    remember();ctx.putImageData(new ImageData(result.pixels,w,h),x,y);changedRaster();saveSoon();
    lastRepair={before,x,y,src:page.src}
  }catch(err){toast('Pemulihan gagal. Perkecil seleksi dan coba lagi.');console.error(err)}
  finally{
    dlg.close();
    busy=false;showActions()
  }
}

// Collect the same ink mask as flat cleaning, without ever painting the base.
// Adjacent tiles are merged before sending a single crop to the repair worker.
function autoInk(b,sink){
  let minX=Infinity,minY=Infinity,maxX=0,maxY=0;
  b.inkMask((x,y,w,h,bits,interior)=>{
    let tmp=sink.createImageData(w,h);
    for(let i=0;i<bits.length;i++)if(bits[i]&&(!interior||interior[i])){
      let u=x+i%w,v=y+Math.floor(i/w);
      minX=Math.min(minX,u);minY=Math.min(minY,v);
      maxX=Math.max(maxX,u+1);maxY=Math.max(maxY,v+1);
      tmp.data[4*i]=110;tmp.data[4*i+1]=70;tmp.data[4*i+2]=255;tmp.data[4*i+3]=255
    }
    const tile=document.createElement('canvas');tile.width=w;tile.height=h;
    tile.getContext('2d').putImageData(tmp,0,0);sink.drawImage(tile,x,y);
    tile.width=tile.height=1
  });
  return maxX?{minX,minY,maxX,maxY}:null
}
function smartBubble(b){
  if(busy)return;
  resetMask();lastRepair=null;
  const box=autoInk(b,mc);
  if(!box){showActions();toast('Mask teks kosong. Coba Pulihkan untuk menandai huruf sendiri.');return}
  return harvest(box,{...config,repairMode:'all',spread:0,method:config.cleanMethod})
}
function bubblePanel(){
  const option=(value,label)=>choice('cleanMethod',value,'',label,config);
  return block(heading('Pembersih balon')+
    '<div class="group">'+choice('cleanMode','flat','','Standar',config)+choice('cleanMode','smart','','Smart Repair',config)+'</div>'+
    (config.cleanMode==='smart'?
    '<p>Ketuk balon untuk memulihkan latar di balik huruf. Mask teks dibuat otomatis. Layer teks tetap bisa diedit.</p><div class="group">'+
    option('auto','Otomatis')+option('texture','Pola')+option('line','Garis')+option('gradient','Gradasi')+'</div><p class="sub">Gunakan Pola untuk raster, Garis untuk garis lurus, atau Gradasi untuk warna yang berubah halus.</p>':
    '<p>Ketuk balon untuk menghapus teks dengan warna latar. Pada balon menyatu, ketuk tiap bagian secara terpisah.</p>')+
    range('tol',config,'Toleransi warna',4,98)+'<p class="sub">Jika batas tidak terbaca atau detail ikut hilang, urungkan lalu gunakan Pulihkan untuk menandai teks sendiri.</p>')
}
