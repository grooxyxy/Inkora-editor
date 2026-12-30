const assert=require('node:assert/strict'),fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8');
const editor=read('editor.js');
const cut=(start,end)=>editor.slice(editor.indexOf(start),editor.indexOf(end,editor.indexOf(start)));
const start=new Function('localStorage','document','capture',`
  ${read('multi.js')}
  ${read('typeset.js')}
  ${read('styles.js')}
  ${read('images.js')}
  ${cut('const clamp=', 'const uid=')}
  ${cut('const presets=', 'const fresh=')}
  ${cut('function safeName(', "$('export').onclick")}
  const page={w:100,h:50,layers:[]},doc={title:'Proyek 2.5',pages:[{},page],at:1,fonts:[]};
  const base=document.createElement('canvas'),ink=base,location={protocol:'file:'};
  let busy=false;
  const toast=message=>{throw Error(message)};
  download=capture;
  return {defaults,defaultStyle,readBook,bookKey,legacyBookKey,page,fileBase,exportImage,downloadProject};
`);

const storage=new Map(),files=[];
const canvas={getContext:()=>({drawImage(){},fillRect(){}}),toBlob:(done,type)=>done({type})};
const open=()=>start({getItem:key=>storage.get(key)},{createElement:()=>canvas},(_,name)=>files.push(name));
const app=open();
const legacy={
  dialog:[{name:'Malam',style:{...app.defaults,size:26,gradient:true,x:10,text:'Dialog'}}],
  sfx:[{name:'Malam',style:{...app.defaults,size:62,warp:'arc'}}]
};
storage.set(app.legacyBookKey,JSON.stringify(legacy));
const dialog=app.defaultStyle('dialog');
assert.equal(dialog.size,26);
assert.equal(dialog.gradient,true);
for(const key of ['text','x','visible','angle'])assert(!Object.hasOwn(dialog,key));
assert.equal(app.defaultStyle('sfx').size,62);
const migrated=app.readBook({inkoraStyles:1,book:legacy});
assert.deepEqual(app.readBook({inkoraStyles:2,styles:migrated}),migrated);
storage.set(app.bookKey,'[]');
assert.equal(open().defaultStyle('dialog'),null,'Deleting the last preset must not restore the old collection');

(async()=>{
  app.page.name=app.fileBase('Bab.04 halaman 02.JPEG');
  for(const format of ['png','jpeg','webp','text','bg'])await app.exportImage(format);
  await app.downloadProject();
  assert.deepEqual(files,['Bab.04 halaman 02.png','Bab.04 halaman 02.jpg','Bab.04 halaman 02.webp',
    'Bab.04 halaman 02-teks.png','Bab.04 halaman 02-latar.png','Proyek 2.5.inkora']);
  console.log('OK: style migration, deletion, page and project filenames');
})();
