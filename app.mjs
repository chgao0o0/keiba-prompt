import {KEYS, generatePrompt, formatTimeOffset, decodeText, migrateTemplate} from './core.mjs?v=1.2';
const $=id=>document.getElementById(id);
const storageKey='keiba-prompt-kit.v1';
const labels={initial:'初回予想',revision:'直前修正'};
const legacyHashes={
 initial:['dc2c64699d79b04d23f4a10b2e3205e0c22fe0e21c0fe9a65d62817dd96b3276','9b5af485c3c9c4a3d32c073981090bbc5065dcb8dc3bbe91061ad9c3f1bb18d0','c5ed64e2e12bd1ba0bda7617457df0be90d0d0853e722df6ec3552bf7afe64a1','fede47aca116cc8d76261425519b4102f0cc142389a3f86ea2969efc6173d5ee','fc37a187ecc42b348f6c5d5ba4bf9b073e3ede093ccce1f744cff5795f421e32','36b6367947ff07674152384e17c2e8fd7c1332e100a84ea1a728abf2883e25af','9fe4058f08c8f047631ce588adbd2d6e59403c20789eb84786d96ffec76bede3','fe2753154b850b115cc5f5d5a0a968c37e7b54287d6fd149e3a0e50a8973e8ca'],
 revision:['e4df487c5ed3d01c545178d4111244e997b16393ead6287e28c4c8e453527876','e65e3ccc5bc03322cef9939312594cdbd4e47d4c1ab12337662d2e4b5c00e46f','f02691e4118b571e21ae6d6353c056de8e01168c732a3d777602586e7c268df1','bb849642d2b7c52b8e36e9b1cc7f4a0bca1408e9e52d1863f6cb7e3434b81d40','baa24d5e4f0006eebb81b7c9ac8c65d6e852587ffc678801fbbff86598a3e9cf','1b154d12e6b7bee34db37d2decc8b2a9d69ddcdaeb641da613dd1193949c50a7','e3a04bde740bc9036573101c547cc2a3d65afa2cc7b0d2ae47fb945ac7e2fe5e','e344ab3dbd04c369c0b5ba51c32bb04ab1ebf587710fe0d76f534df9f6aa6a6d']
};
let storageAvailable=true, state={race:'',budget:'1000',postTime:'',templates:{}};
try{
  const raw=localStorage.getItem(storageKey);
  if(raw) {
    const parsed=JSON.parse(raw);
    for (const k of ['race','budget','postTime']) if(typeof parsed[k]==='string') state[k]=parsed[k];
    for(const key of KEYS) if(typeof parsed.templates?.[key]==='string' && parsed.templates[key].trim()) state.templates[key]=parsed.templates[key];
  }
}catch {storageAvailable=false;}
let defaults={},drafts={},activeEditor='initial',activePreview=null, ready=false;
const setMessage=(id,message,error=false)=>{
  const elem=$(id);elem.hidden=!message;elem.textContent=message;elem.classList.toggle('error',error);
};
function persist(){
  try {localStorage.setItem(storageKey,JSON.stringify(state));return true;}
  catch{storageAvailable=false;return false;}
}
function updateInputs(){
  state.race=$('race').value;state.budget=$('budget').value;state.postTime=$('postTime').value;
  if(!persist()) setMessage('copyMessage','端末への保存ができません。この画面を閉じると変更が失われる場合があります。',true);
  updateTiming();updateBudgetButtons();
  if(activePreview && !$('previewPanel').hidden) refreshPreview(false);
}
function updateTiming(){
 const time=$('postTime').value;
 $('initialTime').textContent=formatTimeOffset(time,30)||'30分前';
 $('revisionTime').textContent=formatTimeOffset(time,15)||'15分前';
 $('purchaseTime').textContent=formatTimeOffset(time,10)||'発走10分前';
}
function updateBudgetButtons(){
 document.querySelectorAll('[data-budget]').forEach(b=>b.classList.toggle('selected',b.dataset.budget===$('budget').value));
}
for(const k of ['race','budget','postTime']){
  $(k).value=state[k];$(k).addEventListener('input',()=>{setMessage('copyMessage','');updateInputs();});
}
document.querySelectorAll('[data-budget]').forEach(b=>b.addEventListener('click',()=>{$('budget').value=b.dataset.budget;updateInputs();}));
$('raceForm').addEventListener('submit',e=>e.preventDefault());
updateTiming();updateBudgetButtons();
function setTab(view){
  const generating=view==='generate';
  $('generatePanel').hidden=!generating;$('editPanel').hidden=generating;
  $('generateTab').classList.toggle('active',generating);$('generateTab').setAttribute('aria-pressed',String(generating));
  $('editTab').classList.toggle('active',!generating);$('editTab').setAttribute('aria-pressed',String(!generating));
  if(generating && activePreview) refreshPreview(false);
}
$('generateTab').addEventListener('click',()=>setTab('generate'));
$('editTab').addEventListener('click',()=>setTab('edit'));
function validate(){
 if(!ready) {setMessage('copyMessage','テンプレートの読み込みをお待ちください。',true);return false;}
 if(!$('race').value.trim()){setMessage('copyMessage','対象レースを入力してください。',true);$('race').focus();return false;}
 const b=$('budget');
 if(b.value.trim()==='' || !Number.isSafeInteger(Number(b.value)) || Number(b.value)<0 || Number(b.value)%100!==0){
   setMessage('copyMessage','予算は0円以上の100円単位で入力してください。',true);b.focus();return false;
 }
 return true;
}
function renderPrompt(key){
 const value=generatePrompt(state.templates[key],$('race').value,Number($('budget').value));
 return value;
}
function setPreview(key,value){
 activePreview=key;$('previewTitle').textContent=labels[key]+'の生成内容';$('previewText').value=value;$('previewCount').textContent=value.length.toLocaleString('ja-JP')+'文字';
 $('previewPanel').hidden=false;
}
function refreshPreview(showError=true){
 if(!activePreview)return;
 if(!ready||!$('race').value.trim()||$('budget').value.trim()===''||!$('budget').validity.valid){
   $('previewPanel').hidden=true;activePreview=null;return;
 }
 setPreview(activePreview,renderPrompt(activePreview));
}
async function copyText(value,key) {
 try{
  if(navigator.clipboard?.writeText) {await navigator.clipboard.writeText(value);}
  else {
    const el=document.createElement('textarea');el.value=value;el.style.position='fixed';el.style.opacity='0';el.style.pointerEvents='none';document.body.appendChild(el);el.select();el.setSelectionRange(0,value.length);const ok=document.execCommand('copy');el.remove();if(!ok)throw new Error('copy failed');
  }
  setMessage('copyMessage',labels[key]+'をコピーしました。');
  return true;
 }catch{
  setPreview(key,value);$('previewText').focus();$('previewText').select();$('previewText').setSelectionRange(0,value.length);
  setMessage('copyMessage','自動コピーできませんでした。下のテキストを長押ししてコピーしてください。',true);
  $('previewPanel').scrollIntoView({block:'nearest'});return false;
 }
}
function generate(key,copy){
 if(!validate()) return;
 updateInputs();
 const value=renderPrompt(key);
 if(copy) {
   copyText(value,key).then(ok=>{
     if(ok && !state.templates[key].includes('{{race}}')&&!state.templates[key].includes('{{budget}}')) setMessage('copyMessage',labels[key]+'をコピーしました（差し込み変数はテンプレートにありません）。');
   });
 }else{
   setPreview(key,value);setMessage('copyMessage','');$('previewPanel').scrollIntoView({behavior:'smooth',block:'nearest'});
 }
}
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',()=>generate(b.dataset.copy,true)));
document.querySelectorAll('[data-preview]').forEach(b=>b.addEventListener('click',()=>generate(b.dataset.preview,false)));
$('copyPreview').addEventListener('click',()=>{if(activePreview&&validate())copyText(renderPrompt(activePreview),activePreview);});
$('closePreview').addEventListener('click',()=>{$('previewPanel').hidden=true;activePreview=null;});
function refreshEditor(){
 const text=drafts[activeEditor]??'';
 $('charCount').textContent=text.length.toLocaleString('ja-JP')+'文字';
 const dirty=text!==state.templates[activeEditor];
 $('saveState').textContent=!ready?'読み込み中…':dirty?'未保存の変更あり':state.templates[activeEditor]===defaults[activeEditor]?'標準 Ver.1.4.2':'カスタム・保存済み';
 $('saveState').style.color=dirty?'#9b5b23':'';
 $('saveBtn').disabled=!ready||!text.trim()||!dirty;
}
function openEditor(key){
 activeEditor=key;document.querySelectorAll('[data-editor]').forEach(b=>{const selected=b.dataset.editor===key;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
 $('editor').value=drafts[key]??'';setMessage('editorMessage','');refreshEditor();
}
document.querySelectorAll('[data-editor]').forEach(b=>b.addEventListener('click',()=>openEditor(b.dataset.editor)));
$('editor').addEventListener('input',()=>{drafts[activeEditor]=$('editor').value;setMessage('editorMessage','');refreshEditor();});
document.querySelectorAll('[data-token]').forEach(b=>b.addEventListener('click',()=>{
 const el=$('editor');el.setRangeText(b.dataset.token,el.selectionStart,el.selectionEnd,'end');drafts[activeEditor]=el.value;refreshEditor();el.focus();
}));
$('saveBtn').addEventListener('click',()=>{
 const text=drafts[activeEditor];if(!text.trim()){setMessage('editorMessage','空のテンプレートは保存できません。',true);return;}
 if(!text.includes('{{race}}')||!text.includes('{{budget}}')){
  const missing=[!text.includes('{{race}}')?'レース名':'',!text.includes('{{budget}}')?'予算':''].filter(Boolean).join('・');
  if(!confirm(missing+'の差し込み変数がありません。そのまま保存しますか？'))return;
 }
 state.templates[activeEditor]=text;
 const ok=persist();setMessage('editorMessage',ok?labels[activeEditor]+'を保存しました。':'この画面では更新されましたが、端末への保存はできませんでした。',!ok);refreshEditor();
 if(activePreview)refreshPreview(false);
});
$('resetBtn').addEventListener('click',()=>{
 if(!ready)return;if(!confirm(labels[activeEditor]+'を最新の標準テンプレート Ver.1.4.2 に戻しますか？（保存するまでは現在の保存内容は変わりません）'))return;
 drafts[activeEditor]=defaults[activeEditor];$('editor').value=drafts[activeEditor];refreshEditor();
 setMessage('editorMessage','標準テンプレート Ver.1.4.2 を読み込みました。「保存する」で反映します。');
});
$('fileInput').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;const target=activeEditor;e.target.value='';
 if(!/\.(txt|md|markdown)$/i.test(file.name)){setMessage('editorMessage','.txt または .md ファイルを選択してください。',true);return;}
 if(file.size>1024*1024){setMessage('editorMessage','1MB以下のテキストファイルを選択してください。',true);return;}
 try{
   const text=decodeText(await file.arrayBuffer()).replace(/^\uFEFF/,'');
   if(!text.trim()||text.includes('\u0000'))throw new Error('unsupported file');
   if(drafts[target]!==state.templates[target]&&!confirm('編集中の内容を読み込んだファイルで置き換えますか？'))return;
   drafts[target]=text; if(activeEditor===target){$('editor').value=text;refreshEditor();}
   setMessage('editorMessage',file.name+' を'+labels[target]+'に読み込みました。「保存する」で反映します。');
 }catch {setMessage('editorMessage','ファイルを読み込めませんでした。UTF-8またはShift_JISのテキストでお試しください。',true);}
});
document.querySelector('.file-btn').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('fileInput').click();}});
$('exportBtn').addEventListener('click',()=>{
 const value=drafts[activeEditor]??'';if(!value.trim()){setMessage('editorMessage','書き出す内容がありません。',true);return;}
 const blob=new Blob([value],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.download=activeEditor==='initial'?'初回予想テンプレート.txt':'直前修正テンプレート.txt';link.href=url;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
window.addEventListener('beforeunload',e=>{
 if(ready&&KEYS.some(k=>drafts[k]!==state.templates[k])){e.preventDefault();e.returnValue='';}
});
async function init(){
 try{
  const results=await Promise.all(KEYS.map(async k=>{
   const res=await fetch(k+'.txt?v=1.4.2');if(!res.ok)throw new Error('template unavailable');return [k,await res.text()];
  }));
  defaults=Object.fromEntries(results);
  for(const key of KEYS){
   state.templates[key]=await migrateTemplate(state.templates[key],defaults[key],legacyHashes[key]);
   drafts[key]=state.templates[key];
  }
  persist();
  ready=true;document.querySelectorAll('[data-copy]').forEach(b=>b.disabled=false);
  $('readyStatus').textContent='2種類のテンプレート';openEditor('initial');
  if(!storageAvailable)setMessage('copyMessage','端末への保存が無効です。変更を保持するにはTXT書き出しを利用してください。',true);
 }catch { $('readyStatus').textContent='読み込みに失敗';setMessage('copyMessage','テンプレートを読み込めませんでした。ページを再読み込みしてください。',true); }
}
init();
