'use strict';

function createBloodFilter(instance){
  const api=instance.exports;
  api.__wasm_call_ctors?.();
  return function expand(source,width,height,radius,maximum){
    const count=width*height,queueLength=Math.max(width,height);
    if(![width,height,radius].every(Number.isSafeInteger)||width<1||height<1||
       count>1900000||source.length!==count||radius<0||radius>0xffffffff){
      throw new RangeError('Ukuran filter Inkora tidak valid');
    }
    const bytes=8*(count+queueLength);
    const pixels=api.blood_alloc(bytes,16)>>>0;
    if(!pixels)throw new Error('Memori WASM tidak cukup');
    const scratch=pixels+4*count,queue=scratch+4*count;
    new Float32Array(api.memory.buffer,pixels,count).set(source);
    const ok=api.inkora_extrema(pixels,count,scratch,count,queue,queueLength,width,height,radius,Number(maximum));
    const output=new Float32Array(api.memory.buffer,pixels,count).slice();
    api.blood_free(pixels,bytes);
    if(ok!==1)throw new Error('Blood menolak ukuran filter');
    return output;
  };
}

if(typeof module!=='undefined')module.exports=createBloodFilter;
