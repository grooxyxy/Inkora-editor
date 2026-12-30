'use strict';

async function loadImage(source){
  const temporary=source instanceof Blob;
  const url=temporary?URL.createObjectURL(source):source;
  try{
    return await new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(new Error('Gambar tidak bisa dibaca.'));
      image.src=url
    })
  }finally{if(temporary)URL.revokeObjectURL(url)}
}

async function staticImageType(file){
  const header=new DataView(await file.slice(0,65536).arrayBuffer());
  if(header.byteLength<12)return null;
  if(header.getUint16(0)===0xffd8&&header.getUint8(2)===255)return 'image/jpeg';
  const tag=offset=>String.fromCharCode(...new Uint8Array(header.buffer,offset,4));
  if(header.byteLength>=21&&tag(0)==='RIFF'&&tag(8)==='WEBP'){
    if(tag(12)==='VP8X'&&(header.getUint8(20)&2))return null;
    return 'image/webp'
  }
  if(header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a)return null;
  for(let offset=8;offset+8<=header.byteLength;offset+=12+header.getUint32(offset)){
    const name=tag(offset+4);
    if(name==='acTL')return null;
    if(name==='IDAT')return 'image/png'
  }
  return null
}

function canvasBlob(canvas,mime){
  return new Promise((resolve,reject)=>{
    const finish=blob=>blob?resolve(blob):reject(new Error('Ukuran kanvas tidak didukung pada perangkat ini.'));
    if(mime==='image/png')canvas.toBlob(finish,mime);
    else canvas.toBlob(finish,mime,.96)
  })
}

async function pageFromFile(file){
  const type=await staticImageType(file);
  let src=file.slice(0,file.size,type||file.type);
  const image=await loadImage(src);
  const {width,height}=image;
  if(!validCanvas(width,height))throw Error('Batas gambar: 43 MP, lebar 32.767 px, tinggi 65.535 px.');
  if(!type){
    if(height>32767)throw Error('Gunakan PNG, JPEG, atau WebP statis untuk gambar di atas 32.767 px.');
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    try{
      canvas.getContext('2d').drawImage(image,0,0);
      src=await canvasBlob(canvas,'image/png')
    }finally{canvas.width=canvas.height=1}
  }
  return {src,w:width,h:height,name:fileBase(file.name),thumb:thumbnail(image),layers:[]}
}

async function projectBlob(project){
  const {pages,...settings}=project;
  const parts=[JSON.stringify({...settings,pages:[]}).slice(0,-2)];
  const snapshots=pages.map(({src,tiles,...fields})=>({src,tiles,...clone(fields)}));
  for(const [index,entry] of snapshots.entries()){
    if(index)parts.push(',');
    const src=entry.src instanceof Blob?await asURL(entry.src):entry.src;
    parts.push(new Blob([JSON.stringify({...entry,src})]))
  }
  parts.push(']}');
  return new Blob(parts,{type:'application/json'})
}

async function workerPng(canvas){
  const dialog=$('waitRepair'),cancel=$('cancelRepair');
  let bitmap;
  $('rasterStatus').textContent='Mengompresi PNG…';dialog.showModal();
  cancel.onclick=()=>dialog.close();
  try{
    bitmap=await createImageBitmap(canvas);
    if(!dialog.open)return;
    const result=await runRaster({bitmap},dialog);
    return result===null?null:result?.png
  }catch(error){console.warn('Memakai PNG bawaan browser:',error);return null}
  finally{
    bitmap?.close();cancel.onclick=null;dialog.close()
  }
}

async function exportBands(format,mime){
  const width=page.w,height=page.h,step=PageTiles.bandHeight(width);
  const draw=(top,rows)=>tiled.renderBand(format,top,rows);
  if(mime!=='image/png'||typeof CompressionStream==='undefined'){
    if(height>32767||mime==='image/webp'&&height>16383)throw Error('Pilih PNG untuk halaman sepanjang ini.');
    const output=document.createElement('canvas');output.width=width;output.height=height;
    try{
      const context=output.getContext('2d');
      for(let top=0;top<height;top+=step){
        const band=draw(top,Math.min(step,height-top));
        context.drawImage(band,0,top);band.width=1
      }
      return await canvasBlob(output,mime)
    }finally{output.width=output.height=1}
  }
  const dialog=$('waitRepair'),button=$('cancelRepair'),status=$('rasterStatus');
  const bands={width,height,step,channels:format!=='text'&&page.src?.type==='image/jpeg'?3:4};
  const transferable=typeof OffscreenCanvas!=='undefined'&&typeof OffscreenCanvas.prototype.transferToImageBitmap==='function';
  const read=(top,rows,transfer=false)=>{
    status.textContent='Mengompresi PNG · '+Math.round(100*(top+rows)/height)+'%';
    const band=tiled.renderBand(format,top,rows,transfer);
    try{return transfer?band.transferToImageBitmap():band.getContext('2d').getImageData(0,0,width,rows).data}
    finally{band.width=band.height=1}
  };
  status.textContent='Menyiapkan PNG…';dialog.showModal();
  try{
    const result=await runRaster({bands},dialog,(top,rows)=>read(top,rows,transferable));
    if(result!==null)return result?.png;
    button.onclick=()=>dialog.close();
    return await encodeBands(bands,async(top,rows)=>{
      await new Promise(resolve=>setTimeout(resolve,0));
      if(!dialog.open)throw new DOMException('Batal','AbortError');
      return read(top,rows)
    })
  }catch(error){if(error.name!=='AbortError')throw error}
  finally{button.onclick=null;dialog.close()}
}

async function renderExport(format){
  const background=format==='bg'||(format==='png'&&!page.layers.some(layer=>layer.visible));
  if(background&&!page.tiles&&page.src instanceof Blob&&page.src.type==='image/png')return page.src;
  const mime='image/'+(['jpeg','webp'].includes(format)?format:'png');
  if(typeof tiled!=='undefined'&&tiled)return exportBands(background?'bg':format,mime);
  const canvas=background?base:format==='text'?ink:document.createElement('canvas');
  const composite=canvas!==base&&canvas!==ink;
  try{
    if(composite){
      canvas.width=page.w;canvas.height=page.h;
      const context=canvas.getContext('2d');
      if(format==='jpeg'){context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height)}
      context.drawImage(base,0,0);context.drawImage(ink,0,0)
    }
    if(mime==='image/png'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'){
      const png=await workerPng(canvas);
      if(png!==null)return png
    }
    return await canvasBlob(canvas,mime)
  }finally{if(composite)canvas.width=canvas.height=1}
}
