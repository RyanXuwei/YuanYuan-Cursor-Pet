'use strict';
const policy=globalThis.YuanYuanPolicy,i18n=globalThis.YuanYuanI18n;
const defaults={enabled:true,size:96,mischief:2,language:'auto',cageSites:[],allowed:[...policy.ids]};
const htmlLang={en:'en','zh-TW':'zh-Hant','zh-CN':'zh-Hans',ja:'ja',ko:'ko'};
let settings={...defaults},statusKey='ready',currentHost='',cageShortcutKey=null;
const $=id=>document.getElementById(id),status=$('status');
const t=()=>i18n.get(settings.language);
async function save(change){
 try{await chrome.storage.local.set(change);Object.assign(settings,change);statusKey='saved';}
 catch{statusKey='error';}
 render();
}
function render(){
 const tr=t();renderCage(tr);$('customPetStatus').textContent=tr.customActive+(settings.customPet?.name||tr.customDefault);
 document.documentElement.lang=htmlLang[i18n.resolve(settings.language)];document.title=tr.appName;$('icon').alt=tr.iconAlt;$('studioLogo').alt=tr.logoAlt;$('version').textContent=chrome.runtime.getManifest().version;
 for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=tr[el.dataset.i18n];
 [...$('mischief').options].forEach((o,i)=>o.textContent=tr.profiles[i]);
 $('language').options[0].textContent=tr.auto;
 status.textContent=tr[statusKey];
 const p=policy.profile(settings.mischief);
 $('policyHint').textContent=i18n.format(tr.gap,{min:p.gap[0],max:p.gap[1]});
 const allowed=settings.allowed;
 const total=allowed.reduce((n,id)=>n+policy.weight(id,settings.mischief),0);
 policy.ids.forEach((id,i)=>{
  $('allow-'+id).checked=allowed.includes(id);
  $('name-'+id).textContent=tr.behaviors[i];
  const weight=allowed.includes(id)?policy.weight(id,settings.mischief):0;
  $('chance-'+id).textContent=i18n.format(tr.chance,{percent:(total?100*weight/total:0).toFixed(1),seconds:Math.round(policy.cooldownMs(id,settings.mischief)/1000)});
 });
}
for(const code of ['auto',...i18n.codes]){const o=document.createElement('option');o.value=code;o.textContent=i18n.names[code]||'';$('language').append(o);}
for(const id of policy.ids){
 const row=document.createElement('label');row.className='behavior-row';
 const check=document.createElement('input');check.type='checkbox';check.id='allow-'+id;
 const name=document.createElement('span');name.id='name-'+id;
 const chance=document.createElement('small');chance.id='chance-'+id;
 row.append(check,name,chance);$('allowed').append(row);
 check.addEventListener('change',()=>save({allowed:policy.ids.filter(key=>$('allow-'+key).checked)}));
}
chrome.storage.local.get(null).then(saved=>{
 const s={...defaults,...saved,allowed:policy.allowedFor(saved)};
 if(!['auto',...i18n.codes].includes(s.language))s.language='auto';
 settings={...s,allowed:s.allowed.filter(id=>policy.ids.includes(id))};
 $('enabled').checked=s.enabled;$('size').value=s.size;$('sizeValue').textContent=s.size+' px';
 $('mischief').value=s.mischief;$('language').value=s.language;render();
});
render();
$('enabled').addEventListener('change',e=>save({enabled:e.target.checked}));
$('size').addEventListener('change',e=>save({size:Number(e.target.value)}));
$('size').addEventListener('input',e=>$('sizeValue').textContent=e.target.value+' px');
$('mischief').addEventListener('change',e=>save({mischief:Number(e.target.value)}));
$('language').addEventListener('change',e=>save({language:e.target.value}));

chrome.tabs.query({active:true,currentWindow:true}).then(([tab])=>{currentHost=globalThis.YuanYuanCage.hostname(tab?.url);render();},()=>{});
chrome.commands.getAll().then(list=>{cageShortcutKey=list.find(c=>c.name==='toggle-cage')?.shortcut||'';render();},()=>{});
$('cageCurrentToggle').addEventListener('click',async e=>{
 e.preventDefault();e.stopPropagation();
 const button=e.currentTarget,caged=globalThis.YuanYuanCage.normalize(settings.cageSites).includes(currentHost);
 button.disabled=true;
 try{const res=await chrome.runtime.sendMessage({type:caged?'yuanyuan-cage-remove':'yuanyuan-cage-add',hostname:currentHost});if(!res?.ok)throw Error('cage');settings.cageSites=res.sites;statusKey='saved';}
 catch{statusKey='error';}
 button.disabled=false;render();
});
function renderCurrentCage(tr){
 const button=$('cageCurrentToggle'),caged=globalThis.YuanYuanCage.normalize(settings.cageSites).includes(currentHost);
 button.hidden=!currentHost;button.textContent=caged?tr.cageRemoveShort:tr.cageAddShort;button.title=currentHost?i18n.format(tr.cageCurrent,{host:currentHost})+' · '+(caged?tr.cageRemove:tr.cageAdd):'';button.setAttribute('aria-label',button.title);button.classList.toggle('caged',caged);button.setAttribute('aria-pressed',String(caged));
 $('cageShortcut').textContent=cageShortcutKey===null?'':cageShortcutKey?i18n.format(tr.cageShortcut,{key:cageShortcutKey}):tr.cageShortcutNone;
}
function renderCage(tr){
 renderCurrentCage(tr);
 const list=$('cageList');list.replaceChildren();
 const sites=globalThis.YuanYuanCage.normalize(settings.cageSites);
 if(!sites.length){const p=document.createElement('p');p.className='note';p.textContent=tr.cageEmpty;list.append(p);return;}
 for(const host of sites){
  const row=document.createElement('div');row.className='cage-row';
  const name=document.createElement('span');name.textContent=host;
  const remove=document.createElement('button');remove.type='button';remove.textContent=tr.cageDelete;remove.setAttribute('aria-label',i18n.format(tr.cageRemoveAria,{host}));
  remove.addEventListener('click',async()=>{remove.disabled=true;try{const res=await chrome.runtime.sendMessage({type:'yuanyuan-cage-remove',hostname:host});if(!res?.ok)throw Error('remove');settings.cageSites=res.sites;statusKey='saved';}catch{statusKey='error';}render();});
  row.append(name,remove);list.append(row);
 }
}
chrome.storage.onChanged.addListener((changes,area)=>{
 if(area!=='local')return;
 if(changes.customPet){settings.customPet=changes.customPet.newValue;render();}
 if(changes.cageSites){settings.cageSites=globalThis.YuanYuanCage.normalize(changes.cageSites.newValue);render();}
});
