import {isVault,seal,openVault,createContext} from './vault.js?v=2.2.0';
export const VERSION=1;
export const id=()=>globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
export const localDate=(d=new Date())=>[String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const parseDate=(s)=>{const [y,m,d]=String(s).split('-').map(Number);const date=new Date(2000,0,1,12);date.setFullYear(y,m-1,d);return date};
export const shiftDate=(s,n)=>{const d=parseDate(s);d.setDate(d.getDate()+n);return localDate(d)};
export const dateLabel=(s,opts={weekday:'long',day:'numeric',month:'long',year:'numeric'})=>s?parseDate(s).toLocaleDateString('en-GB',opts):'No date';
export const weekStart=(s)=>{const d=parseDate(s);return shiftDate(s,-((d.getDay()+6)%7))};
export const nextDate=(s,repeat,anchor=s)=>{
 if(!s)return '';
 if(repeat==='Daily')return shiftDate(s,1);
 if(repeat==='Weekly')return shiftDate(s,7);
 if(repeat==='Monthly'||repeat==='Yearly'){const d=parseDate(s),day=parseDate(anchor||s).getDate();d.setDate(1);d.setMonth(d.getMonth()+(repeat==='Yearly'?12:1));d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return localDate(d);}
 return '';
};
export const occursOn=(event,date)=>{
 if(!event.date||date<event.date||event.excludedDates?.includes(date)||(event.until&&date>event.until))return false;
 if(event.date===date)return true;
 if(event.repeat==='Daily')return true;
 if(event.repeat==='Weekly'){const a=parseDate(event.date),b=parseDate(date);return a.getDay()===b.getDay();}
 if(event.repeat==='Yearly'){const a=parseDate(event.date),b=parseDate(date);return a.getMonth()===b.getMonth()&&b.getDate()===Math.min(a.getDate(),new Date(b.getFullYear(),b.getMonth()+1,0).getDate());}
 if(event.repeat==='Monthly'){const a=parseDate(event.date),b=parseDate(date);return b.getDate()===Math.min(a.getDate(),new Date(b.getFullYear(),b.getMonth()+1,0).getDate());}
 return false;
};
// Keep the same series identifier even if an earlier occurrence is deleted.
const repeats=['Daily','Weekly','Monthly','Yearly'];
export const repeatsTask=t=>repeats.includes(t?.repeat)&&!t.seriesStopped&&!t.seriesException;
export function normalizeTaskSeries(tasks){
 const byId=new Map(tasks.map(t=>[t.id,t])), parents=new Set(tasks.map(t=>t.spawnedFrom).filter(Boolean)), memo=new Map();
 const root=t=>{
  let cur=t,path=[],seen=new Set(),key;
  while(cur){
   if(typeof cur.seriesId==='string'&&cur.seriesId){key=cur.seriesId;break}
   if(memo.has(cur.id)){key=memo.get(cur.id);break}
   if(seen.has(cur.id)){key=[...seen].sort()[0];break}
   seen.add(cur.id);path.push(cur.id);
   if(typeof cur.spawnedFrom!=='string'||!cur.spawnedFrom){key=cur.id;break}
   if(!byId.has(cur.spawnedFrom)){key=cur.spawnedFrom;break}
   cur=byId.get(cur.spawnedFrom);
  }
  for(const k of path)memo.set(k,key);
  return key;
 };
 const normalized=tasks.map(t=>(t.seriesId||t.spawnedFrom||parents.has(t.id)||repeats.includes(t.repeat))?{...t,seriesId:root(t)}:t);
 const dates=new Map();for(const t of normalized)if(t.seriesId&&t.date&&!t.seriesException){const d=dates.get(t.seriesId);if(!d||t.date<d)dates.set(t.seriesId,t.date)}
 return normalized.map(t=>t.seriesId&&t.date?{...t,seriesAnchor:t.seriesAnchor||dates.get(t.seriesId)||t.date}:t);
}
export const sameTaskSeries=(a,b)=>Boolean(a?.seriesId&&a.seriesId===b?.seriesId);
const taskFamily=t=>t?.seriesGroup||t?.seriesId;
const sameTaskFamily=(a,b)=>Boolean(taskFamily(a)&&taskFamily(a)===taskFamily(b));
export const seriesMembers=(tasks,t)=>tasks.filter(x=>x.id===t.id||sameTaskFamily(t,x));
export function stopTaskSeries(tasks,key,keepId=''){
 const t=taskForId(tasks,key);if(!t)return tasks;
 const belongs=x=>x.id===key||sameTaskFamily(t,x);
 return tasks.filter(x=>!belongs(x)||x.done||x.id===keepId).map(x=>belongs(x)?{...x,seriesStopped:true}:x);
}
export function saveTaskRecord(tasks,record){
 const old=tasks.find(t=>t.id===record.id);
 let value={...record},list=tasks;
 if(old?.seriesId&&value.repeat==='None'&&!old.seriesStopped){
  list=stopTaskSeries(tasks,old.id,old.id);
  value.seriesStopped=true;
 }
 if(repeats.includes(value.repeat)){
  // Restarting a stopped series must not affect its old completed history.
  if(old?.seriesStopped){value.seriesId=id();delete value.seriesGroup;delete value.seriesUntil;value.seriesStopped=false;value.seriesAnchor=value.date;delete value.spawnedFrom;delete value.skippedDates;delete value.seriesException}
  else{value.seriesId=old?.seriesId||value.id;value.seriesStopped=false;value.seriesAnchor=old?.seriesAnchor||value.date;if(old&&(old.date!==value.date||old.repeat!==value.repeat))value.seriesAnchor=value.date}
 }
 const at=list.findIndex(t=>t.id===value.id);
 return at<0?[value,...list]:list.map(t=>t.id===value.id?value:t);
}
// Retain one pending cursor, project future dates without writing unbounded records.
const skipped=(tasks,t,date)=>tasks.some(x=>sameTaskSeries(t,x)&&x.skippedDates?.includes(date));
const activeTemplate=(tasks,t)=>tasks.filter(x=>sameTaskSeries(t,x)&&repeatsTask(x)&&!x.done).sort((a,b)=>a.date.localeCompare(b.date))[0];
function appendNextTask(tasks,t,stamp){
 if(!repeatsTask(t)||!t.date)return tasks;
 if(activeTemplate(tasks,t))return tasks;
 let next=nextDate(t.date,t.repeat,t.seriesAnchor);
 while(next&&(skipped(tasks,t,next)||tasks.some(x=>sameTaskSeries(t,x)&&x.date===next)))next=nextDate(next,t.repeat,t.seriesAnchor);
 if(!next||(t.seriesUntil&&next>t.seriesUntil))return tasks;
 const follow={...t,id:id(),seriesId:t.seriesId||t.id,seriesAnchor:t.seriesAnchor||t.date,date:next,done:false,completedAt:'',spawnedFrom:t.id,subtasks:(t.subtasks||[]).map(x=>({...x,done:false})),created:stamp,updated:stamp};
 return [follow,...tasks];
}
const samePeriod=(t,date)=>(t.repeat==='Monthly'&&date.slice(0,7)===t.date.slice(0,7))||(t.repeat==='Yearly'&&date.slice(0,4)===t.date.slice(0,4));
const virtualId=(t,date)=>'occ:'+encodeURIComponent(t.seriesId||t.id)+':'+date;
export function pendingTasksOn(s,date){
 const result=[],seen=new Set(),stored=new Set(),excluded=new Set(),active=[];
 for(const t of s.tasks){const series=t.seriesId||t.id;if(t.date===date){stored.add(series);if(!t.done)result.push(t)}if(t.skippedDates?.includes(date))excluded.add(series);if(!t.done&&repeatsTask(t)&&t.date&&t.date<date)active.push(t)}
 active.sort((a,b)=>a.date.localeCompare(b.date));
 for(const t of active){
  const series=t.seriesId||t.id;if(seen.has(series))continue;seen.add(series);
  if(samePeriod(t,date)||!occursOn({date:t.seriesAnchor||t.date,repeat:t.repeat,until:t.seriesUntil},date)||excluded.has(series)||stored.has(series))continue;
  result.push({...t,seriesId:series,seriesAnchor:t.seriesAnchor||t.date,id:virtualId(t,date),date,virtual:true,subtasks:(t.subtasks||[]).map(x=>({...x,done:false}))});
 }
 return result;
}
export function upcomingTasks(s,after){
 const out=s.tasks.filter(t=>!t.done&&t.date>after),seen=new Set(out.filter(repeatsTask).map(t=>t.seriesId||t.id));
 for(const t of s.tasks.filter(t=>!t.done&&repeatsTask(t)&&t.date&&t.date<=after).sort((a,b)=>a.date.localeCompare(b.date))){
  const series=t.seriesId||t.id;if(seen.has(series))continue;seen.add(series);
  let date=shiftDate(after,1);
  // At most one calendar year to find the first scheduled date, then skip explicit exceptions.
  let steps=0;while(steps++<367&&!occursOn({date:t.seriesAnchor||t.date,repeat:t.repeat},date))date=shiftDate(date,1);
  if(steps>367)continue;
  while(date&&(!t.seriesUntil||date<=t.seriesUntil)&&(samePeriod(t,date)||skipped(s.tasks,t,date)||s.tasks.some(x=>(x.seriesId||x.id)===series&&x.date===date&&x.done)))date=nextDate(date,t.repeat,t.seriesAnchor);
  if(!date||t.seriesUntil&&date>t.seriesUntil)continue;
  const projected=pendingTasksOn(s,date).find(x=>(x.seriesId||x.id)===series);
  if(projected&&!out.some(x=>x.id===projected.id))out.push(projected);
 }
 return out;
}
export function taskForId(tasks,key){
 const stored=tasks.find(t=>t.id===key);if(stored)return stored;
 if(!key?.startsWith('occ:'))return undefined;
 const date=key.slice(-10);return pendingTasksOn({tasks},date).find(t=>t.id===key);
}
function materializeTask(tasks,key){
 const t=taskForId(tasks,key);if(!t||!t.virtual)return tasks;
 const copy={...t};delete copy.virtual;return [copy,...tasks];
}
export function toggleTaskOccurrence(tasks,key,checked,completedAt=localDate(),stamp=new Date().toISOString()){
 tasks=materializeTask(tasks,key);
 const base=tasks.find(t=>t.id===key);if(!base||base.done===checked)return tasks;
 const t={...base,done:checked,completedAt:checked?completedAt:'',updated:stamp};
 let list=tasks.map(x=>x.id===key?t:x);
 if(checked)return appendNextTask(list,t,stamp);
 return list.filter(x=>!(sameTaskSeries(t,x)&&x.spawnedFrom===key&&!x.done&&!x.seriesStopped));
}
function excludeDate(tasks,t,date){
 return tasks.map(x=>sameTaskSeries(t,x)?{...x,skippedDates:[...new Set([...(x.skippedDates||[]),date])]}:x);
}
export function deleteTaskOccurrence(tasks,key,stamp=new Date().toISOString()){
 tasks=materializeTask(tasks,key);
 const t=tasks.find(x=>x.id===key);if(!t)return tasks;
 let list=tasks.filter(x=>x.id!==key);
 if(t.seriesId&&t.date){list=excludeDate(list,t,t.date);if(!t.done&&repeatsTask(t))list=appendNextTask(list,{...t,skippedDates:[...new Set([...(t.skippedDates||[]),t.date])]},stamp)}
 return list;
}
export function editTaskOccurrence(tasks,record,scope='future'){
 const old=taskForId(tasks,record.id);if(old?.done&&old.seriesId)return tasks.map(t=>t.id===old.id?{...record,repeat:old.repeat,seriesId:old.seriesId,seriesAnchor:old.seriesAnchor,seriesStopped:old.seriesStopped}:t);if(!old||!repeatsTask(old)||!old.seriesId)return saveTaskRecord(tasks,record);
 if(scope!=='single'&&record.repeat==='None'){const list=materializeTask(tasks,old.id),value={...record,seriesStopped:true};delete value.virtual;return saveTaskRecord(list,value)}
 if(scope==='single'){
  let list=deleteTaskOccurrence(tasks,old.id);
  const changed={...record,seriesId:old.seriesId,seriesException:true,seriesAnchor:old.seriesAnchor||old.date,repeat:'None',seriesStopped:true};
  delete changed.virtual;delete changed.spawnedFrom;return saveTaskRecord(list,changed);
 }
 // Split at the chosen occurrence: preserve earlier history and outstanding dates,
 // and make the chosen date the anchor of the new future schedule.
 if(old.virtual||tasks.some(t=>sameTaskSeries(t,old)&&!t.done&&t.id!==old.id&&t.date<old.date)){
  const group=taskFamily(old);
  let list=tasks.filter(t=>!sameTaskSeries(t,old)||t.done||t.date<old.date).map(t=>sameTaskSeries(t,old)?{...t,seriesGroup:group,seriesUntil:shiftDate(old.date,-1)}:t);
  const changed={...record,seriesId:id(),seriesGroup:group,seriesAnchor:record.date===old.date&&record.repeat===old.repeat?(old.seriesAnchor||old.date):record.date,seriesStopped:record.repeat==='None'};delete changed.virtual;delete changed.spawnedFrom;delete changed.seriesUntil;delete changed.skippedDates;
  return [changed,...list];
 }
 const value={...record};delete value.virtual;
 return saveTaskRecord(tasks,value);
}
export function deleteTaskSeries(tasks,key){
 const t=taskForId(tasks,key);if(!t)return tasks;
 return tasks.filter(x=>x.id!==key&&!sameTaskFamily(t,x));
}
export const hasCheckin=(v={})=>['mood','energy','stress','sleepHours','sleepQuality','checkinNote'].some(k=>v[k]!==undefined&&v[k]!==null&&String(v[k]).trim()!=='');
export const MOODS=['Calm','Happy','Content','Focused','Neutral','Tired','Stressed','Anxious','Overwhelmed','Frustrated','Low'];
export const moodOptions=current=>typeof current==='string'&&current&&!MOODS.includes(current)?[...MOODS,current]:MOODS;
const mergeReflection=(text,legacy,fields)=>[String(text??'').trim(),...fields.map(([key,label])=>String(legacy[key]??'').trim()?label+': '+String(legacy[key]).trim():'')].filter(Boolean).join('\n\n');
const journalFields=[['wentWell','What went well'],['difficult','What felt difficult'],['remember','What to remember']];
const reviewFields=[['wentWell','What went well'],['difficult','What was challenging'],['intention','Intention for next week']];
export const journalText=(day={})=>mergeReflection(day.journal,day,journalFields);
export const reviewText=(review={})=>mergeReflection(review.reflection,review,reviewFields);
function migrateReflections(records,textKey,fields,getText){
 return Object.fromEntries(Object.entries(records).map(([date,entry])=>{
  if(!fields.some(([k])=>Object.hasOwn(entry,k)))return [date,entry];
  const clean={...entry,[textKey]:getText(entry)};
  for(const [k] of fields)delete clean[k];
  return [date,clean];
 }));
}
export const emptyState=()=>({version:VERSION,settings:{theme:'navy',size:'standard',lowEnergy:false,reduceMotion:false,autoLock:5,dashboard:{checkin:true,meals:true,exercise:true,tomorrow:true}},tasks:[],events:[],projects:[],papers:[],notes:[],days:{},meals:[],exercise:[],prep:{},reviews:{},focus:[],activeFocus:null});
const arrays=['tasks','events','projects','papers','notes','meals','exercise','focus'];
const maps=['days','prep','reviews'];
function isDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&localDate(parseDate(v))===v}
export function validateState(x){
 if(!x||typeof x!=='object'||x.version!==VERSION)return false;
 if(!arrays.every(k=>Array.isArray(x[k])&&x[k].every(v=>v&&typeof v==='object'&&typeof v.id==='string'&&v.id)&&new Set(x[k].map(v=>v.id)).size===x[k].length))return false;
 if(!maps.every(k=>x[k]&&typeof x[k]==='object'&&!Array.isArray(x[k])&&Object.keys(x[k]).every(isDate)))return false;
 for(const k of ['tasks','events','projects','papers','notes'])if(!x[k].every(v=>typeof v.title==='string'))return false;
 const strings=(v,keys)=>keys.every(k=>v[k]==null||typeof v[k]==='string');
 const dates=(v,keys)=>keys.every(k=>v[k]==null||v[k]===''||isDate(v[k]));
 const dateArray=(v,k)=>v[k]===undefined||(Array.isArray(v[k])&&v[k].every(isDate));
 for(const k of arrays)if(!x[k].every(v=>strings(v,['created','updated','completedAt','projectId','title','description','body','notes','date','deadline','time','start','end','area','repeat','seriesId','seriesGroup','spawnedFrom','seriesAnchor','seriesUntil','eventSeriesId','until','taskTitle','taskId','authors','year','venue','doi','url','isbn','edition','citationKey','bibType','status','tags','takeaways'])&&dates(v,['date','deadline','seriesAnchor','seriesUntil','until'])&&dateArray(v,'skippedDates')&&dateArray(v,'excludedDates')&&['created','updated','completedAt'].every(k=>!v[k]||isDate(v[k].slice(0,10)))))return false;
 if(!x.tasks.every(v=>(!v.date||isDate(v.date))&&typeof v.done==='boolean'&&(!v.subtasks||Array.isArray(v.subtasks)&&v.subtasks.every(t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&typeof t.done==='boolean'))))return false;
 if(!x.events.every(v=>isDate(v.date)&&(!v.repeat||['None','Daily','Weekly','Monthly','Yearly'].includes(v.repeat))&&(v.allDay===undefined||typeof v.allDay==='boolean')))return false;
 if(!x.meals.every(v=>isDate(v.date)&&typeof v.food==='string'&&typeof v.type==='string'))return false;
 if(!x.exercise.every(v=>isDate(v.date)&&typeof v.activity==='string'&&Number.isFinite(Number(v.duration))&&Number(v.duration)>=1&&Number(v.duration)<=1440))return false;
 if(!x.papers.every(v=>v.bibFields===undefined||v.bibFields&&typeof v.bibFields==='object'&&!Array.isArray(v.bibFields)&&Object.entries(v.bibFields).every(([k,x])=>/^[a-z][a-z0-9_-]*$/i.test(k)&&typeof x==='string')))return false;
 if(!x.focus.every(v=>isDate(v.date)&&Number.isFinite(Number(v.minutes))&&Number(v.minutes)>0))return false;
 if(x.activeFocus!=null){const f=x.activeFocus;if(!f||typeof f!=='object'||!Number.isInteger(f.minutes)||f.minutes<1||f.minutes>180||!Number.isFinite(f.remaining)||f.remaining<0||f.remaining>f.minutes*60||typeof f.running!=='boolean'||!Number.isFinite(f.deadline)||typeof f.taskId!=='string')return false;}

 if(!Object.values(x.days).every(v=>v&&typeof v==='object'&&!Array.isArray(v)&&strings(v,['mood','journal','checkinNote','wentWell','difficult','remember'])&&['energy','stress','sleepQuality'].every(k=>v[k]==null||v[k]===''||[1,2,3,4,5].includes(Number(v[k])))&&(v.sleepHours==null||v.sleepHours===''||Number.isFinite(Number(v.sleepHours))&&Number(v.sleepHours)>=0&&Number(v.sleepHours)<=24)))return false;
 if(!Object.values(x.prep).every(v=>Array.isArray(v)&&v.every(t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&(t.done===undefined||typeof t.done==='boolean'))&&new Set(v.map(t=>t.id)).size===v.length))return false;
 if(!Object.values(x.reviews).every(v=>v&&typeof v==='object'&&!Array.isArray(v)&&strings(v,['reflection','wentWell','difficult','intention'])))return false;
 return Boolean(x.settings&&typeof x.settings==='object'&&!Array.isArray(x.settings));
}
export function normalizeState(x){
 if(!validateState(x))throw new Error('This is not a valid LOCUS backup.');
 const clean=emptyState();
 Object.keys(clean).forEach(k=>{if(k!=='settings')clean[k]=x[k]??clean[k]});
 clean.tasks=normalizeTaskSeries(clean.tasks);
 clean.papers=ensureCitationKeys(clean.papers);
 clean.days=migrateReflections(clean.days,'journal',journalFields,journalText);
 clean.reviews=migrateReflections(clean.reviews,'reflection',reviewFields,reviewText);
 clean.days=Object.fromEntries(Object.entries(clean.days).filter(([_,v])=>Object.values(v).some(x=>x!==undefined&&x!==null&&String(x).trim()!=='')));
 clean.reviews=Object.fromEntries(Object.entries(clean.reviews).filter(([_,v])=>Object.values(v).some(x=>x!==undefined&&x!==null&&String(x).trim()!=='')));
 clean.settings={...clean.settings,...x.settings,dashboard:{...clean.settings.dashboard,...x.settings?.dashboard}};
 if(!['navy','red'].includes(clean.settings.theme))clean.settings.theme='navy';
 if(!['standard','large'].includes(clean.settings.size))clean.settings.size='standard';
 if(![1,5,15,30].includes(clean.settings.autoLock))clean.settings.autoLock=5;
 for(const k of ['lowEnergy','reduceMotion'])clean.settings[k]=clean.settings[k]===true;
 for(const k of ['checkin','meals','exercise','tomorrow'])clean.settings.dashboard[k]=clean.settings.dashboard[k]!==false;
 return clean;
}
let db, mode='unavailable', queue=Promise.resolve(), record=null, context=null;
const DB_NAME='locus-planner-v1', KEY='locus-state-v1';
const openDB=()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open(DB_NAME,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('state');
 req.onsuccess=()=>resolve(req.result);
 req.onerror=()=>reject(req.error);
 req.onblocked=()=>reject(new Error('Storage is blocked by another tab'));
});
const readDB=()=>new Promise((resolve,reject)=>{
 const tx=db.transaction('state','readonly'),r=tx.objectStore('state').get('main');r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);
});
const equal=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
function writeDB(value,expected){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite'),os=tx.objectStore('state'),r=os.get('main');let conflict=false;
  r.onsuccess=()=>{if(!equal(r.result,expected)){conflict=true;tx.abort();return}if(value===null)os.delete('main');else os.put(value,'main')};
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(new Error(conflict?'Another window changed your data. Close this window and reopen LOCUS B.':'Storage transaction aborted'));
 });
}
const readLocal=()=>{const raw=localStorage.getItem(KEY);return raw===null?null:JSON.parse(raw)};
async function write(value){
 if(mode==='indexeddb')await writeDB(value,record);
 else if(mode==='localstorage'){
  if(!equal(readLocal(),record))throw new Error('Another window changed your data. Reopen LOCUS B.');
  if(value===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,JSON.stringify(value));
 }else throw new Error('Device storage is unavailable.');
 record=value;
}
export async function load(){
 // Do not silently treat a corrupt or inaccessible database as an empty planner.
 context=null;record=null;mode='unavailable';
 let local=null,localError=null;try{local=readLocal()}catch(err){localError=err}
 if(globalThis.indexedDB){
  db=await openDB();const primary=await readDB();
  if(localError)throw new Error('Existing browser storage could not be read. No data has been changed.');
  if(primary!==null&&local!==null&&!equal(primary,local))throw new Error('Two different saved copies were found. Export the old data using your previous version before continuing. No data has been changed.');
  if(primary!==null||local===null){mode='indexeddb';record=primary}
  else{mode='localstorage';record=local}
 }else{
  if(localError)throw localError;
  mode='localstorage';record=local;
 }
 if(record===null)return 'new';
 if(isVault(record))return 'locked';
 if(validateState(record))return 'legacy';
 throw new Error('Stored data is not recognized. Nothing has been changed.');
}
export const storageMode=()=>mode;
export const isUnlocked=()=>context!==null;
export async function setupVault(passphrase){
 if(context||isVault(record))throw new Error('Planner is already protected.');
 const value=record?normalizeState(record):emptyState(),ctx=await createContext(passphrase);
 // If a duplicate legacy fallback exists, remove it only if it matches the original.
 const duplicate=mode==='indexeddb'&&record!==null&&equal(readLocal(),record);
 await write(await seal(value,ctx));context=ctx;
 if(duplicate)localStorage.removeItem(KEY);
 return value;
}
export async function unlockVault(passphrase){
 if(!isVault(record))throw new Error('No encrypted planner found.');
 const {state,context:ctx}=await openVault(record,passphrase),value=normalizeState(state);
 context=ctx;return value;
}
export function save(state){
 if(!context)return Promise.reject(new Error('Planner is locked.'));
 if(!validateState(state))return Promise.reject(new Error('Invalid planner data. Nothing has been saved.'));
 const value=JSON.parse(JSON.stringify(state)),ctx=context;
 queue=queue.catch(()=>{}).then(async()=>{if(context!==ctx)throw new Error('Planner session has ended.');await write(await seal(value,ctx))});
 return queue;
}
export async function lockVault(){await queue.catch(()=>{});context=null}
export async function changePassphrase(state,oldPass,newPass){
 if(!context)throw new Error('Planner is locked.');
 await queue;
 await openVault(record,oldPass); // Verify the existing passphrase.
 const ctx=await createContext(newPass);await write(await seal(state,ctx));context=ctx;queue=Promise.resolve();
}
export async function clearVault(){
 // Clear the active record and any identical fallback copy. Unknown copies are never erased here.
 await queue.catch(()=>{});
 const prev=record,duplicate=mode==='indexeddb'&&prev!==null&&equal(readLocal(),prev);
 await write(null);context=null;queue=Promise.resolve();
 if(duplicate)localStorage.removeItem(KEY);
}
export function purgeLegacyShare(){
 if(!globalThis.indexedDB)return Promise.resolve();
 return new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('locus-share-inbox');r.onsuccess=resolve;r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Close older LOCUS tabs to remove the old share inbox.'))});
}
export async function shareInbox(token){
 if(!token||!navigator.serviceWorker?.controller)return null;
 return new Promise(resolve=>{
  const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null)},1800);
  channel.port1.onmessage=ev=>{clearTimeout(timer);channel.port1.close();resolve(ev.data||null)};
  navigator.serviceWorker.controller.postMessage({type:'take-share',token},[channel.port2]);
 });
}
export const safeURL=(u)=>{try{const p=new URL(u);return ['http:','https:'].includes(p.protocol)&&!p.username&&!p.password?p.href:''}catch{return ''}};
export const findDOI=(x)=>{const m=String(x||'').match(/10\.\d{4,9}\/[\-._;()/:A-Z0-9]+/i);return m?m[0].replace(/[.,;]+$/,''):''};
export const latexEscape=(x)=>String(x??'').replace(/[\\{}%$&#_^~]/g,v=>({'\\':'\\textbackslash{}','{':'\\{','}':'\\}','%':'\\%','$':'\\$','&':'\\&','#':'\\#','_':'\\_','^':'\\textasciicircum{}','~':'\\textasciitilde{}'}[v]));
function legacyCiteKey(p){
 if(p.citationKey&&/^[A-Za-z0-9_:.+/-]+$/.test(p.citationKey))return p.citationKey;
 const author=String(p.authors||'author').split(/\s+and\s+|,|;/i)[0].trim().split(/\s+/).pop();
 const title=(String(p.title||'source').match(/[A-Za-z0-9]+/)||['source'])[0];
 return (author+(p.year||'nd')+title+(p.id||'').slice(0,5)).replace(/[^A-Za-z0-9]/g,'').toLowerCase()||'reference';
}
export function citeKey(p){
 if(p.citationKey&&/^[A-Za-z0-9_:.+/-]+$/.test(p.citationKey))return p.citationKey;
 return 'ref'+String(p.id||'reference').replace(/[^A-Za-z0-9]/g,'').toLowerCase().slice(0,16);
}
export function ensureCitationKeys(papers){
 const reserved=new Set(papers.map(legacyCiteKey).map(k=>k.toLowerCase())),used=new Set();
 return papers.map(p=>{const base=legacyCiteKey(p);let key=base,n=2;if(used.has(key.toLowerCase())){while(used.has(key.toLowerCase())||reserved.has(key.toLowerCase()))key=base+'_'+n++}used.add(key.toLowerCase());return {...p,citationKey:key}});
}
export function normalizeDOI(value){
 let raw=String(value||'').trim().replace(/^doi:\s*/i,'');
 try{const url=new URL(raw);if(/^((dx\.)?doi\.org)$/i.test(url.hostname))raw=decodeURIComponent(url.pathname.slice(1));}catch{}
 if(/^10\.\d{4,9}\/[^\s]+$/i.test(raw))return raw.toLowerCase();
 return findDOI(raw).toLowerCase();
}
export const doiURL=v=>{const d=normalizeDOI(v);return d?'https://doi.org/'+d.split('/').map(encodeURIComponent).join('/'):''};
export function normalizeISBN(v){
 const s=String(v||'').replace(/[\s-]/g,'').toUpperCase();
 if(/^\d{9}[0-9X]$/.test(s)){
  if([...s].reduce((sum,c,i)=>sum+(c==='X'?10:Number(c))*(10-i),0)%11!==0)return '';
  const a='978'+s.slice(0,9);return a+((10-[...a].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10)%10);
 }
 if(/^(978|979)\d{10}$/.test(s)&&[...s].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10===0)return s;
 return '';
}
export function canonicalURL(v){
 try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';for(const key of [...u.searchParams.keys()])if(/^utm_/i.test(key)||['fbclid','gclid','mc_cid','mc_eid'].includes(key.toLowerCase()))u.searchParams.delete(key);u.searchParams.sort();return u.href.replace(/\/$/,'')}catch{return ''}
}
const norm=v=>String(v||'').normalize('NFKC').replace(/[{}]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
export function resourceMatch(p,papers){
 const doi=normalizeDOI(p.doi||p.url),isbn=normalizeISBN(p.isbn),url=canonicalURL(p.url);
 let possible=null;
 for(const x of papers){
  if(x.id&&x.id===p.id)continue;
  const d=normalizeDOI(x.doi||x.url),i=normalizeISBN(x.isbn),u=canonicalURL(x.url);
  if((doi&&d&&doi!==d)||(isbn&&i&&isbn!==i))continue;
  if(doi&&d===doi||isbn&&i===isbn)return {kind:'exact',record:x};
  if(norm(p.edition)&&norm(x.edition)&&norm(p.edition)!==norm(x.edition))continue;
  if(url&&u===url)return {kind:'exact',record:x};
  if(norm(p.title)&&norm(p.title)===norm(x.title)){
   if(norm(p.authors)&&norm(x.authors)&&norm(p.authors)!==norm(x.authors)||norm(p.year)&&norm(x.year)&&norm(p.year)!==norm(x.year) )continue;
   if((!p.type||!x.type||p.type===x.type)&&norm(p.authors)&&norm(p.authors)===norm(x.authors)&&norm(p.year)===norm(x.year)&&norm(p.edition)===norm(x.edition))return {kind:'exact',record:x};
   if(p.citationKey&&p.citationKey===x.citationKey&&norm(p.authors)===norm(x.authors)&&norm(p.year)===norm(x.year)&&norm(p.edition)===norm(x.edition))return {kind:'exact',record:x};
   possible={kind:'possible',record:x};
  }
 }
 return possible;
}
function resourceIndex(papers){
 const index=new Map(),keys=p=>[['doi',normalizeDOI(p.doi||p.url)],['isbn',normalizeISBN(p.isbn)],['url',canonicalURL(p.url)],['title',norm(p.title)]].filter(([_,v])=>v).map(([k,v])=>k+':'+v);
 const add=p=>{for(const k of keys(p)){if(!index.has(k))index.set(k,[]);index.get(k).push(p)}};
 const candidates=p=>[...new Set(keys(p).flatMap(k=>index.get(k)||[]))];
 papers.forEach(add);return {add,candidates};
}
export function duplicateResources(papers){const groups=[],index=resourceIndex([]);for(const p of papers){const match=resourceMatch(p,index.candidates(p));if(match?.kind==='exact')groups.push({resource:p,existing:match.record});else index.add(p)}return groups}
export function prepareResourceImport(parsed,existing){
 const added=[],duplicate=[],possible=[],conflicts=[],index=resourceIndex(existing);
 const reserved=new Set([...existing,...parsed].filter(x=>x.citationKey).map(x=>String(x.citationKey).toLowerCase())),used=new Set(existing.map(x=>citeKey(x).toLowerCase()));
 for(const raw of parsed){
  const match=resourceMatch(raw,index.candidates(raw));if(match?.kind==='exact'){duplicate.push({resource:raw,existing:match.record});continue}
  const p={...raw,id:id()};
  if(match?.kind==='possible')possible.push({resource:p,existing:match.record});
  const key=citeKey(p);if(used.has(key.toLowerCase()))conflicts.push(p);
  let unique=key,n=2;if(used.has(unique.toLowerCase()))while(used.has(unique.toLowerCase())||reserved.has(unique.toLowerCase()))unique=key+'_'+n++;
  used.add(unique.toLowerCase());p.citationKey=unique;added.push(p);index.add(p);
 }
 return {added,duplicate,possible,conflicts};
}
export function bibtex(p){
 const allowed=['article','inproceedings','book','misc','phdthesis','mastersthesis','techreport','incollection','inbook','booklet','manual','proceedings','unpublished','online'];
 const arxiv=String(p.url||'').match(/arxiv\.org\/(?:abs|pdf)\/([^?#]+?)(?:\.pdf)?(?:[?#]|$)/i)?.[1]||'';
 const type=allowed.includes(p.bibType)?p.bibType:p.type==='Book'?'book':arxiv?'misc':p.type==='Paper'&&p.venue?'article':'misc';
 const venueField=['book','inbook'].includes(type)?'publisher':['inproceedings','incollection'].includes(type)?'booktitle':type==='article'?'journal':type.endsWith('thesis')?'school':type==='techreport'?'institution':'howpublished';
 const fields={...(p.bibFields||{}),title:p.title,author:p.authors,year:p.year,[venueField]:p.venue,volume:p.volume,number:p.issue,pages:p.pages,doi:p.doi,url:p.url,isbn:p.isbn,edition:p.edition,eprint:arxiv||p.bibFields?.eprint,archivePrefix:arxiv?'arXiv':p.bibFields?.archivePrefix};
 // Imported literal values retain BibTeX grouping/accents; edited plain text is escaped.
 const literal=(k,v)=>['doi','url','isbn','eprint'].includes(k)?String(v).replace(/[{}]/g,c=>'\\'+c):p.bibFields?.[k]===v?String(v):latexEscape(v);
 return '@'+type+'{'+citeKey(p)+',\n'+Object.entries(fields).filter(([k,v])=>v&&/^[a-z0-9_-]+$/i.test(k)).map(([k,v])=>'  '+k+' = {'+literal(k,v)+'}').join(',\n')+'\n}';
}
export function noteLatex(note){
 return '\\section*{'+latexEscape(note.title)+'}\n\n'+latexEscape(note.body).replace(/\n\n/g,'\n\n').replace(/(?<!\n)\n(?!\n)/g,'\n');
}
