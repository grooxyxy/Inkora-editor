'use strict';

importScripts('../cleaner.js','../repair-ui.js','filter.js','png.js','pixels.js','../bubbles.js');

let filterReady=null,receiveBand=null;
function requestBand(top,rows){
  return new Promise(resolve=>{
    receiveBand=resolve;
    self.postMessage({requestBand:true,top,rows})
  })
}
async function pngPixels(top,rows){
  const band=await requestBand(top,rows);
  if(band.buffer)return band;
  const surface=new OffscreenCanvas(band.width,band.height);
  try{
    const context=surface.getContext('2d',{willReadFrequently:true});
    context.drawImage(band,0,0);
    return context.getImageData(0,0,surface.width,surface.height).data
  }finally{band.close();surface.width=surface.height=1}
}
async function loadFilter(){
  const response=await fetch('inkora-core.wasm');
  if(!response.ok)throw new Error('WASM HTTP '+response.status);
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
  return createBloodFilter(instance);
}

self.onmessage=async ({data})=>{
  if(data.band){
    const receive=receiveBand;receiveBand=null;receive?.(data.band);return
  }
  if(data.detect){
    try{
      await PixelOps.ready();
      const items=await Balloons.detect(data.detect,requestBand);
      self.postMessage({items,accelerated:PixelOps.active},items.map(item=>item.bits.buffer))
    }catch(error){self.postMessage({error:String(error)})}
    return
  }
  let filter;
  try{
    filterReady??=loadFilter();
    filter=await filterReady;
  }catch(error){
    filterReady=null;
    console.warn('WASM tidak tersedia, memakai filter JavaScript:',error);
  }
  try{
    if(data.bands){
      self.postMessage({png:await encodeBands(data.bands,pngPixels,filter)});
      return
    }
    if(data.bitmap){
      self.postMessage({png:await renderPng(data.bitmap,filter)});
      return
    }
    const result=computeRepair(data,filter);
    self.postMessage(result,[result.pixels.buffer]);
  }catch(error){
    self.postMessage({error:String(error)});
  }
};
