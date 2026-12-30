'use strict';

const PixelOps=(()=>{
  let api,pending;
  function attach(instance){
    api=instance.exports;
    api.__wasm_call_ctors?.();
    return true
  }
  function ready(){
    if(api)return Promise.resolve(true);
    if(!pending)pending=(async()=>{
      const file='inkora-pixels.wasm';
      const embedded=file.startsWith('data:');
      if(!embedded&&location.protocol==='file:')return false;
      const response=await fetch(embedded||typeof document==='undefined'?file:'blood/'+file);
      if(!response.ok)throw Error('HTTP '+response.status);
      const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
      return attach(instance)
    })().catch(error=>{console.warn('Menggunakan operasi piksel JavaScript:',error);return false});
    return pending
  }
  function run(name,arrays,extra,read){
    if(!api)return null;
    const bytes=arrays.reduce((total,array)=>total+Math.ceil(array.byteLength/16)*16,0);
    if(bytes>33554432)return null;
    try{
      const start=api.blood_alloc?api.blood_alloc(bytes,16)>>>0:Number(api.__heap_base);
      if(!start)return null;
      const gap=start+bytes-api.memory.buffer.byteLength;
      if(gap>0)api.memory.grow(Math.ceil(gap/65536));
      let offset=start;
      const args=[];
      const views=arrays.map(array=>{
        const Type=array.type||array.constructor;
        const view=new Type(api.memory.buffer,offset,array.length);
        if(!array.type)view.set(array);
        args.push(offset,array.length);
        offset+=Math.ceil(array.byteLength/16)*16;
        return view
      });
      const result=api[name](...args,...extra);
      const output=result?read(views,result):null;
      api.blood_free?.(start,bytes);
      return output
    }catch(error){
      api=null;pending=null;
      console.warn('Operasi piksel kembali ke JavaScript:',error);
      return null
    }
  }
  function bounds(before,after,width){
    const rect=run('inkora_bounds',[before,after,new Uint32Array(4)],[width],views=>views[2].slice());
    if(rect)return rect;
    let left=width,top=before.length/width,right=0,bottom=0;
    for(let index=0;index<before.length;index++)if(before[index]!==after[index]){
      const col=index%width,row=Math.floor(index/width);
      left=Math.min(left,col);top=Math.min(top,row);right=Math.max(right,col+1);bottom=row+1
    }
    return [left,top,right,bottom]
  }
  function components(tags,width){
    if(!api)return null;
    const queue={type:Uint32Array,length:tags.length,byteLength:tags.length*4};
    const groups=new Uint32Array(Math.max(6,Math.floor(tags.length/155)*6));
    return run('inkora_components',[tags,queue,groups],[width],(views,result)=>{
      const records=views[2].slice(0,result-1);
      return {records,queue:views[1].slice(0,records.at(-5)||0)}
    })
  }
  function warp(source,target,params,profile){
    if(!api)return null;
    return run('inkora_warp',[source,target,new Float64Array(params),profile,new Uint32Array(4)],[],views=>{
      target.set(views[1]);return views[4].slice()
    })
  }
  return {attach,ready,bounds,components,warp,get active(){return !!api}}
})();
if(typeof module!=='undefined')module.exports=PixelOps;
