'use strict';

importScripts('../cleaner.js','../repair-ui.js','filter.js');

async function loadFilter(){
  const response=await fetch('inkora-core.wasm');
  if(!response.ok)throw new Error('WASM HTTP '+response.status);
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
  return createBloodFilter(instance);
}

self.onmessage=async ({data})=>{
  let filter;
  try{
    filter=await loadFilter();
  }catch(error){
    console.warn('WASM tidak tersedia, memakai filter JavaScript:',error);
  }
  try{
    const result=computeRepair(data,filter);
    self.postMessage(result,[result.pixels.buffer]);
  }catch(error){
    self.postMessage({error:String(error)});
  }
};
