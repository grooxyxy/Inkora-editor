'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const read=file=>fs.readFileSync(file,'utf8');
const wasm=fs.readFileSync(process.argv[2]||'blood/inkora-core.wasm');

test('Smart Repair reuses the worker and WASM, recovers after failure and stops on cancel',async()=>{
  const workers=[],warnings=[],dialog={},button={},window=new EventTarget();
  const log={warn:message=>warnings.push(message)};
  let offline=false,loads=0,instances=0;
  class Worker{
    constructor(url){
      assert.equal(url,'blood/worker.js');
      workers.push(this);
      const scope=vm.createContext({
        console:log,
        importScripts(...files){
          for(const file of files)vm.runInContext(read(path.join('blood',file)),scope)
        },
        async fetch(file){
          assert.equal(file,'inkora-core.wasm');loads++;
          return {ok:!offline,status:404,arrayBuffer:async()=>wasm}
        },
        WebAssembly:{instantiate(bytes){instances++;return WebAssembly.instantiate(bytes)}},
        postMessage:(data,transfer)=>{
          if(!this.stopped)this.onmessage({data:structuredClone(data,{transfer})})
        }
      });
      scope.self=scope;
      vm.runInContext(read(url),scope);
      this.postMessage=input=>scope.onmessage({data:structuredClone(input)})
    }
    terminate(){this.stopped=true}
  }
  const app=vm.createContext({window,Worker,console:log,location:{protocol:'http:'},
    $:id=>id==='cancelRepair'?button:null,requestAnimationFrame:queueMicrotask});
  vm.runInContext(read('cleaner.js')+'\n'+read('repair-ui.js'),app);
  function run(spread=2){
    const pixels=new Uint8ClampedArray(32*32*4).fill(255),alpha=new Uint8ClampedArray(pixels.length);
    const center=4*(16*32+16);
    pixels.fill(0,center,center+3);alpha[center+3]=255;
    return app.runRaster({pixels,alpha,w:32,h:32,width:32,options:{repairMode:'all',method:'gradient',spread}},dialog)
  }
  assert.equal((await run()).n,25);
  assert.equal((await run(1)).n,9);
  assert.deepEqual([workers.length,loads,instances,warnings.length],[1,1,1,0]);
  assert.equal(workers[0].onmessage,null);
  const cancelled=run();
  button.onclick();
  assert.equal(await cancelled,undefined);
  assert.ok(workers[0].stopped);
  assert.equal(button.onclick,null);
  assert.equal(dialog.oncancel,null);

  offline=true;
  assert.equal((await run()).n,25);
  offline=false;
  assert.equal((await run(1)).n,9);
  assert.equal((await run()).n,25);
  assert.deepEqual([workers.length,loads,instances,warnings.length],[2,3,2,1]);
  const failed=run();
  workers[1].onerror(new Error('Worker failed'));
  assert.equal((await failed).n,25);
  assert.ok(workers[1].stopped);
  assert.equal((await run()).n,25);
  assert.deepEqual([workers.length,loads,instances,warnings.length],[3,4,3,2]);
  window.dispatchEvent(new Event('pagehide'));
  assert.ok(workers[2].stopped);
});
