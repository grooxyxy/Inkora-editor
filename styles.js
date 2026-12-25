'use strict';
// Manual loading works across kinds. The first preset per kind drives auto-fill.
let styleBook=[],stylesOpen=false,styleTarget=null,stylePick=0,bookReady=false;
const bookKey='inkora.styles.v4',legacyBookKey='inkora.bubble-styles.v3',maxStyles=360;
const styleKind=l=>l.kind||l.bubble?.kind||'dialog';
const styleGroup=kind=>kinds[kind]||'Semua jenis';
const sameStyle=(a,b)=>a.kind===b.kind&&a.name.toLowerCase()===b.name.toLowerCase();

function normalizeStyle(entry){
  const data=entry?.style;
  if(typeof entry?.name!=='string'||!entry.name.trim()||!data)throw Error();
  const style=typeSettings(data);
  for(const [key,value] of Object.entries(defaults)){
    if(key==='visible'||key==='angle'||Object.hasOwn(typeDefaults,key))continue;
    if(typeof data[key]!==typeof value)throw Error();
    if(typeof value==='number'&&(!Number.isFinite(data[key])||Math.abs(data[key])>1500))throw Error();
    if(typeof value==='string'&&value.startsWith('#')&&!/^#[0-9a-f]{6}$/i.test(data[key]))throw Error();
    style[key]=data[key]
  }
  if(!/^[\p{L}\p{N} _-]{1,120}$/u.test(style.font)||!['left','center','right'].includes(style.align))throw Error();
  const limits={size:[4,1500],leading:[50,350],tracking:[-30,150],opacity:[0,100],strokeSize:[0,100],blur:[0,150],offset:[-150,150]};
  for(const [key,[lo,hi]] of Object.entries(limits))style[key]=clamp(style[key],lo,hi);
  const kind=typeof entry.kind==='string'&&Object.hasOwn(kinds,entry.kind)?entry.kind:'';
  return {name:entry.name.trim().slice(0,48),kind,style}
}

function readBook(raw,recover=false){
  const book=raw?.styles??raw?.book??raw;
  const entries=Array.isArray(book)?book:Object.keys(kinds).flatMap(kind=>
    Array.isArray(book?.[kind])?book[kind].map(item=>({...item,kind})):[]);
  if(entries.length>maxStyles)throw Error();
  const out=[];
  for(const entry of entries){
    try{out.push(normalizeStyle(entry))}
    catch(error){if(!recover)throw error}
  }
  if(out.length<entries.length)toast('Beberapa gaya rusak. Impor cadangan untuk memulihkannya.');
  return out
}

function loadBook(){
  if(bookReady)return;
  bookReady=true;
  try{
    const saved=localStorage.getItem(bookKey)??localStorage.getItem(legacyBookKey);
    if(saved)styleBook=readBook(JSON.parse(saved),true)
  }catch{toast('Gaya di browser ini tidak bisa dibaca. Coba impor cadangan gaya.')}
}
function persistBook(message,index=0){
  stylePick=index;
  try{localStorage.setItem(bookKey,JSON.stringify(styleBook));toast(message)}
  catch{toast('Perubahan hanya berlaku selama sesi ini. Ekspor gaya untuk membuat cadangan.',4500)}
  panel();
  ($('styleChoice')||$('styleSave'))?.focus({preventScroll:true})
}
function styleAvailable(s){return presets.includes(s.font)||doc.fonts.some(f=>f.family===s.font)}
function defaultStyle(kind){
  loadBook();
  const style=(styleBook.find(item=>item.kind===kind)||styleBook.find(item=>!item.kind))?.style;
  if(!style)return null;
  if(!styleAvailable(style)){toast('Impor font '+style.font+' untuk memakai gaya utama.');return null}
  return style
}
function applySavedStyle(l,s){
  if(!styleAvailable(s))return toast('Impor font '+s.font+' terlebih dahulu.');
  remember();Object.assign(l,s);delete l.rows;l.preferredSize=s.size;l.fixed=true;
  if(l.flow!=='auto'||l.rowCount){
    // Reuse line breaks without auto-fitting over the size the user picked.
    const fitted={...l};reflow(fitted);if(fitted.rows)l.rows=fitted.rows
  }
  template=styleOf(l);saveSoon();sync();$('styleLoad').focus({preventScroll:true});toast('Gaya diterapkan ke layer ini.')
}
function stylesPanel(l){
  loadBook();
  const kind=styleKind(l);
  if(styleTarget!==l.id){
    styleTarget=l.id;stylePick=Math.max(0,styleBook.findIndex(item=>item.kind===kind))
  }
  const entry=styleBook[stylePick];
  const main=entry&&styleBook.find(item=>item.kind===entry.kind)===entry;
  const list=styleBook.map((item,i)=>'<option value="'+i+'" '+(i===stylePick?'selected':'')+'>'+esc(item.name)+' · '+styleGroup(item.kind)+'</option>').join('');
  return block('<details class="typeStyles" id="typeStyles" '+(stylesOpen?'open':'')+'><summary>'+ic('Layers')+'<span>Gaya balon</span><small>'+styleBook.length+' tersimpan</small>'+ic('ChevronDown')+'</summary><div class="stack">'+
    '<label class="col"><span class="sub">Jenis balon</span><select id="typeChoice">'+kindOptions(kind)+'</select></label>'+
    (entry?'<label class="col"><span class="sub">Gaya tersimpan</span><select id="styleChoice">'+list+'</select></label>'+
      '<div class="styleSample"><canvas id="styleSample" width="520" height="102" aria-label="Pratinjau gaya"></canvas></div>'+
      '<p class="sub">'+esc(entry.style.font)+' · '+entry.style.size+' px'+(main?' · Utama untuk '+styleGroup(entry.kind):'')+'</p>'+
      '<div class="grid"><button id="styleLoad" class="primary">Muat gaya</button><button id="styleSave" class="outlined">Simpan baru</button></div>'+
      '<div class="row"><button id="styleUpdate" class="link">Timpa gaya</button><button id="styleRename" class="link">Ubah nama</button><button id="styleDelete" class="danger">Hapus</button></div>'+
      (main?'':'<button id="styleMain" class="outlined">Jadikan utama untuk '+styleGroup(entry.kind)+'</button>'):
      '<p class="sub">Belum ada gaya. Atur tampilan teks, lalu simpan gaya dari layer ini.</p><button id="styleSave" class="primary">Simpan gaya</button>')+
    '<label class="row">Pakai otomatis per jenis<input id="autoStyle" type="checkbox" '+(config.autoStyles?'checked':'')+'></label>'+
    '<div class="row"><button class="link" id="stylesImport">Impor gaya</button><button class="link" id="stylesExport" '+(!entry?'disabled':'')+'>Ekspor gaya</button></div>'+
    '<input type="file" id="styleFile" accept=".json,application/json" hidden></div></details>')
}

function nameStyle(l,rename){
  const kind=rename?rename.kind:styleKind(l);
  modal(rename?'Ubah nama gaya':'Simpan gaya',
    '<form class="stack" id="styleForm"><label class="col">Nama gaya<input id="styleName" maxlength="48" required aria-describedby="saveHint"></label>'+
    '<p id="saveHint" class="sub" role="status"></p><button id="saveType" class="primary">Simpan</button></form>');
  const name=$('styleName'),hint=$('saveHint'),save=$('saveType');
  name.value=rename?.name||'';
  function validate(){
    const value=name.value.trim(),match=styleBook.find(item=>sameStyle(item,{kind,name:value}));
    const conflict=rename&&match&&match!==rename,full=!rename&&!match&&styleBook.length>=maxStyles;
    save.disabled=!value||!!conflict||full;
    save.textContent=!rename&&match?'Timpa gaya':'Simpan';
    hint.textContent=conflict?'Nama ini sudah dipakai. Pilih nama lain.':full?'Batas '+maxStyles+' gaya tercapai. Hapus satu gaya dahulu.':
      rename?'Pengaturan gaya tetap sama.':match?'Pengaturan layer aktif akan menggantikan gaya '+match.name+'.':
      'Gaya baru menjadi gaya utama untuk '+styleGroup(kind)+'.';
    return match
  }
  name.oninput=validate;validate();name.focus();name.select();
  $('styleForm').onsubmit=e=>{
    e.preventDefault();const match=validate();if(save.disabled)return;
    const value=name.value.trim();dialogClose();
    if(rename){rename.name=value;persistBook('Nama gaya diubah.',stylePick)}
    else if(match)overwriteStyle(l,match);
    else{styleBook.unshift(normalizeStyle({name:value,kind,style:l}));persistBook('Gaya disimpan.')}
  }
}
function overwriteStyle(l,entry){
  entry.style=normalizeStyle({...entry,style:l}).style;
  persistBook('Gaya diperbarui.',styleBook.indexOf(entry))
}
function bindStyles(l){
  const entry=styleBook[stylePick];
  $('typeStyles').ontoggle=e=>{if(e.target.isConnected)stylesOpen=e.target.open};
  $('typeChoice').onchange=e=>{
    const kind=e.target.value;remember();l.kind=kind;if(l.bubble)l.bubble.kind=kind;
    styleTarget=null;saveSoon();panel();$('typeChoice').focus({preventScroll:true})
  };
  $('autoStyle').onchange=e=>config.autoStyles=e.target.checked;
  if(entry){
    const c=$('styleSample').getContext('2d'),s=entry.style;
    if(s.color.toLowerCase()==='#ffffff')c.canvas.parentElement.style.backgroundColor='#45516a';
    const factor=40/s.size;
    paintLayer(c,{...s,text:'Aa  Dialog',size:40,x:260,y:51,w:490,align:'center',leading:100,tracking:clamp(s.tracking*factor,-2,10),strokeSize:Math.min(12,s.strokeSize*factor),angle:0,visible:true});
    $('styleChoice').onchange=e=>{stylePick=+e.target.value;panel();$('styleChoice').focus({preventScroll:true})};
    $('styleLoad').onclick=()=>applySavedStyle(l,s);
    $('styleRename').onclick=()=>nameStyle(l,entry);
    $('styleUpdate').onclick=()=>ask('Timpa gaya?','Ganti pengaturan “'+entry.name+'” dengan tampilan layer aktif?',()=>overwriteStyle(l,entry),'Timpa gaya');
    $('styleDelete').onclick=()=>ask('Hapus gaya?','Hapus “'+entry.name+'” dari daftar? Teks yang sudah memakai gaya ini tetap sama.',()=>{
      styleBook.splice(stylePick,1);persistBook('Gaya dihapus.')
    },'Hapus gaya');
    if($('styleMain'))$('styleMain').onclick=()=>{styleBook.unshift(styleBook.splice(stylePick,1)[0]);persistBook('Gaya utama diperbarui.')};
  }
  $('styleSave').onclick=()=>nameStyle(l);
  $('stylesExport').onclick=()=>download(new Blob([JSON.stringify({inkoraStyles:2,styles:styleBook},null,2)],{type:'application/json'}),'Inkora-Gaya.json');
  $('stylesImport').onclick=()=>$('styleFile').click();
  $('styleFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    const button=$('stylesImport');button.disabled=true;button.textContent='Membaca gaya…';
    try{
      if(file.size>1000000)throw Error();
      const incoming=readBook(JSON.parse(await file.text()));if(!incoming.length)throw Error();
      const merged=[...incoming,...styleBook.filter(old=>!incoming.some(item=>sameStyle(item,old)))];
      if(merged.length>maxStyles)return toast('Batas '+maxStyles+' gaya terlampaui. Hapus beberapa gaya dan ulangi.');
      ask('Gabungkan gaya?','Gaya impor akan menggantikan gaya dengan nama dan jenis balon yang sama.',()=>{
        styleBook=merged;persistBook('Gaya berhasil diimpor.')
      },'Gabungkan')
    }catch{toast('Gunakan berkas JSON hasil Ekspor gaya Inkora.')}
    finally{button.disabled=false;button.textContent='Impor gaya'}
  }
}
