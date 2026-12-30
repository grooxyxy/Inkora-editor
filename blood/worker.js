'use strict';

importScripts('../cleaner.js','../repair-ui.js','filter.js','png.js');

let filterReady=null;
async function loadFilter(){
  const response=await fetch('inkora-core.wasm');
  if(!response.ok)throw new Error('WASM HTTP '+response.status);
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
  return createBloodFilter(instance);
}

self.onmessage=async ({data})=>{
  let filter;
  try{
    filterReady??=loadFilter();
    filter=await filterReady;
  }catch(error){
    filterReady=null;
    console.warn('WASM tidak tersedia, memakai filter JavaScript:',error);
  }
  try{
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
