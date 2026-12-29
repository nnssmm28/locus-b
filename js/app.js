import {load,save,setupVault,unlockVault,lockVault,changePassphrase,clearVault,purgeLegacyShare,storageMode,emptyState,normalizeState,id,localDate,dateLabel,shiftDate,parseDate,weekStart,saveTaskRecord,toggleTaskOccurrence,deleteTaskOccurrence,deleteTaskSeries,stopTaskSeries,seriesMembers,repeatsTask,shareInbox,findDOI,safeURL,bibtex,citeKey,noteLatex,taskForId,editTaskOccurrence,normalizeDOI,normalizeISBN,resourceMatch,prepareResourceImport,duplicateResources,ensureCitationKeys,hasCheckin,occursOn} from './data.js?v=2.2.3';
import {icon} from './icons.js?v=2.2.3';
import {renderView,e,btn} from './views.js?v=2.2.3';
import {getForm} from './forms.js?v=2.2.3';
import {parseBibtexDetailed} from './bibimport.js?v=2.2.3';
import {sampleState} from './demo.js?v=2.2.3';
import {encryptionAvailable,validatePassphrase,createContext,seal,openVault,isVault,MAX_BACKUP_FILE} from './vault.js?v=2.2.3';
import {gateView,privateForm,wordmark} from './privacy.js?v=2.2.3';
let state=emptyState(),route='today',installPrompt=null,toastTimer=0,focusInterval=0;
let gate='loading',busy=false,epoch=0,lastActivity=Date.now(),idleTimer=0,pendingRestore=null,shareToken='';
let abortLookup=null, pendingCommit=Promise.resolve(true), lastSaved=null, saveRevision=0, saveError='', draftChanged=false, pendingImport=null, incomingShare=null, incomingShareAt=0, sessionOwned=false, updateWorker=null;
const freshUI=()=>({calendarDate:localDate(),prepDate:shiftDate(localDate(),1),calendarMode:'Month',taskArea:'All',readingQuery:'',readingFilter:'All',notesQuery:'',noteArea:'All',searchQuery:'',logDate:localDate(),insightRange:'7',focusMinutes:'25',focusRemaining:25*60,focusRunning:false,focusTask:'',focusTaskTitle:'',focusDeadline:0,storageMode:'Loading',lastBackup:''});
const ui=freshUI();
const $=sel=>document.querySelector(sel);
const main=$('#main'),modal=$('#modal'),navEl=$('#nav'),topbar=$('#topbar');
const tabFor=(r)=>{const t=r.split('/')[0];return ['plan'].includes(t)?'plan':['work','projects','project','reading','paper','focus'].includes(t)?'work':['life','journal','wellbeing','exercise','meals','review','insights'].includes(t)?'life':['notes','note'].includes(t)?'notes':t==='today'?'today':''};
const getRoute=()=>{try{return decodeURIComponent(location.hash.slice(1))||'today'}catch{return 'today'}};
const toast=(msg)=>{const x=$('#toast');x.textContent=msg;x.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>x.classList.remove('show'),3800)};
function applyTheme(){document.documentElement.dataset.theme=state.settings.theme;document.documentElement.dataset.size=state.settings.size;document.documentElement.dataset.reduceMotion=String(state.settings.reduceMotion);$('meta[name="theme-color"]').content=state.settings.theme==='red'?'#141416':'#0D1B2C'}
function render(preserveInput=null){
 if(gate)return;
 applyTheme();
 let tab=tabFor(route);
 topbar.innerHTML=`<button class="brand" data-nav="today" aria-label="LOCUS B. home">${wordmark()}</button><div class="toolbar">${btn(icon('search'),'search','aria-label="Search LOCUS"','icon-btn')}${btn(icon('moon'),'theme','aria-label="Switch theme"','icon-btn')}${btn(icon('lock'),'lock','aria-label="Lock planner"','icon-btn')}${btn(icon('settings'),'settings','aria-label="Settings"','icon-btn')}</div>`;
 navEl.innerHTML=[['today','Today','home'],['plan','Plan','calendar'],['work','Work','work'],['life','Life','life'],['notes','Notes','note']].map(([a,label,ic])=>`<button class="nav-button ${tab===a?'active':''}" data-nav="${a==='plan'?'plan/calendar':a}" ${tab===a?'aria-current="page"':''}>${icon(ic)}${label}</button>`).join('');
 $('#quick-add').innerHTML=icon('plus');
 try{main.innerHTML=(updateWorker?'<div class="card" role="status"><p>App update ready. Save your work, then restart LOCUS B.</p>'+btn('Restart and update','apply-update','','text-button')+'</div>':'')+(saveError?'<div class="card error" role="alert">'+e(saveError)+' '+btn('Dismiss','dismiss-save-error','','text-button')+'</div>':'')+renderView(state,ui,route)}catch(err){main.innerHTML='<header class="hero"><h1>Unable to display this view</h1><p class="muted">Your data has not been changed. Open Settings to export a backup.</p></header>';console.error(err)}
 if(preserveInput){const f=main.querySelector('[data-input="'+preserveInput.key+'"]');if(f){f.focus({preventScroll:true});try{f.setSelectionRange(preserveInput.start,preserveInput.end)}catch{}}}
 if(route==='search'&&!preserveInput)main.querySelector('[data-input=searchQuery]')?.focus({preventScroll:true});
}
function navigate(r,{replace=false}={}){
 const next=r||'today';if(next==='plan/calendar'&&route==='today')ui.calendarDate=localDate();if(next==='reading'&&route==='work'){ui.readingFilter='All';ui.readingQuery=''}if(next==='plan/tasks'&&route!=='plan/tasks'&&!replace)ui.taskArea='All';if(next==='plan/tomorrow'&&route!=='plan/tomorrow')ui.prepDate=shiftDate(localDate(),1);if(next===route){render();return}
 route=next;
 if(replace)history.replaceState(null,'','#'+next);else history.pushState(null,'','#'+next);
 render();if(route!=='search')main.focus?.({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});
}
function commit(message='',redraw=true){
 if(gate)return Promise.resolve(false);
 const revision=++saveRevision,session=epoch,snapshot=structuredClone(state);
 if(redraw)render();
 pendingCommit=save(snapshot).then(()=>{
  if(session===epoch){lastSaved=snapshot;if(revision===saveRevision){const hadError=Boolean(saveError);saveError='';if(hadError&&!gate)render();if(message&&!gate)toast(message)}}
  return true;
 }).catch(err=>{
  if(!gate&&session===epoch&&revision===saveRevision){state=lastSaved?structuredClone(lastSaved):state;saveError='Not saved. The last change was rolled back. Please retry or export a backup.';render();toast(saveError)}
  console.error(err);return false;
 });
 return pendingCommit;
}
function show(title,content){
 abortLookup?.abort();abortLookup=null;draftChanged=false;
 modal.innerHTML=`<div class="modal-head"><h2 id="modal-title">${e(title)}</h2>${btn(icon('close'),'close-modal','aria-label="Close"','icon-btn')}</div><div class="modal-content">${content}</div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
modal.addEventListener('cancel',ev=>{ev.preventDefault();if(!busy)close(false)});
function close(force=true){if(!force&&draftChanged&&!confirm('Discard unsaved changes?'))return false;if(modal.open)modal.close();modal.innerHTML='';pendingRestore=null;pendingImport=null;abortLookup?.abort();abortLookup=null;draftChanged=false;return true}
function editor(type,opts={}){
 const isWork=route==='work'||route==='projects'||route.startsWith('project/')||route==='reading'||route==='plan/tasks'&&ui.taskArea==='Work'||route==='notes'&&ui.noteArea==='Work';
 if(!opts.id){opts={...opts,area:opts.area||(isWork?'Work':'Personal'),project:opts.project||(route.startsWith('project/')?route.split('/')[1]:'')};}
 const x=getForm(state,type,opts);show(x.title,x.html);
}
function quick(){
 if(incomingShare)return receiveShare();
 const choices=[['task','Task','task'],['event','Event','calendar'],['note','Note','note'],['paper','Resource','book'],['journal','Journal entry','note'],['checkin','Check-in','life'],['exercise','Exercise','exercise'],['meal','Meal','meal'],['project','Project','work'],['prep','Tomorrow prep','calendar']];
 const date=route.startsWith('plan/calendar')?ui.calendarDate:route==='plan/tomorrow'?ui.prepDate:['journal','wellbeing','exercise','meals','review'].includes(route)?ui.logDate:localDate();
 show('Add something',`<div class="quick-grid">${choices.map(([type,label,ic])=>`<button class="quick-item" data-action="edit" data-type="${type}" data-date="${type==='prep'&&!route.startsWith('plan/calendar')&&route!=='plan/tomorrow'?shiftDate(localDate(),1):date}">${icon(ic)}<strong>${label}</strong></button>`).join('')}</div>`);
}
function openCapture(payload){
 const combined=[payload.url,payload.text].filter(Boolean).join(' ');
 const found=combined.match(/https?:\/\/[^\s<>"']+/i)?.[0]||'';
 const url=safeURL(payload.url)||safeURL(found);
 const title=String(payload.title||'').slice(0,500);
 const text=String(payload.text||'').slice(0,10000);
 show('Save shared resource',`<p class="detail-text">${e(title||url||text||'Shared content')}</p>${url?`<p class="muted">${e(url)}</p>`:''}<div class="quick-grid" style="margin-top:20px">${[['paper','Research resource','book'],['note','Note','note'],['task','Task','task']].map(([type,label,ic])=>`<button class="quick-item" data-action="capture-select" data-type="${type}">${icon(ic)}<strong>${label}</strong></button>`).join('')}</div>`);
 ui.capture={title,url,text};
}
const fieldsFrom=form=>Object.fromEntries(new FormData(form).entries());
const error=(msg)=>{const a=$('#form-error');if(a)a.textContent=msg;else toast(msg)};
const upsert=(list,record)=>{const at=list.findIndex(x=>x.id===record.id);if(at>=0)list[at]=record;else list.unshift(record)};
const now=()=>new Date().toISOString();
function required(v,label){if(!String(v||'').trim())throw new Error(label+' is required.');return v.trim()}
function trim(v){return String(v??'').trim()}
function dateOk(d){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&localDate(parseDate(d))===d}
function validDate(d){if(!dateOk(d))throw new Error('Choose a valid date.');return d}
function base(list,key){return list.find(x=>x.id===key)||{}}
async function submitForm(form){
 const type=form.dataset.form,oldId=form.dataset.id,originalDate=form.dataset.date,p=fieldsFrom(form),key=oldId||id();
 const before=structuredClone(state);
 let message='Saved',d;
 try{
  if(type==='task'){
   let old=taskForId(state.tasks,oldId)||{};let subtasks=p.clearSubtasks?[]:(old.subtasks||[]).map((x,i)=>({...x,done:Boolean(p['subtask-'+i])}));
   subtasks.push(...String(p.newSubtasks||'').split(/\n/).map(x=>x.trim()).filter(Boolean).map(title=>({id:id(),title,done:false})));
   if(p.date)validDate(p.date);if(p.repeat!=='None'&&!p.date)throw new Error('Recurring tasks need a due date.');
   const task={...old,id:key,title:required(p.title,'Title'),area:p.projectId?'Work':p.area,projectId:p.projectId||'',date:p.date||'',time:p.date?p.time||'':'',priority:p.priority,repeat:p.repeat,description:trim(p.description),subtasks,done:old.done||false,created:old.created||now(),updated:now()};
   if(old.seriesId&&!old.seriesStopped&&task.repeat==='None'&&p.scope!=='single'&&!confirm('Stop future repetitions of this task? Completed history and this selected task will be kept.'))return;
   state.tasks=editTaskOccurrence(state.tasks,task,p.scope||'future');message='Task saved';
  }else if(type==='event'){
   const old=base(state.events,oldId);d=validDate(p.date);if(!p.allDay&&(!p.start||!p.end||p.end<=p.start))throw new Error('Choose an end time later than the start time, or use an all-day event.');
   const value={...old,id:key,title:required(p.title,'Title'),date:d,start:p.allDay?'':p.start||'',end:p.allDay?'':p.end||'',allDay:Boolean(p.allDay),area:p.area,repeat:p.repeat,notes:trim(p.notes),updated:now()};
   const duplicate=state.events.find(x=>x.id!==key&&x.title.trim().toLowerCase()===value.title.toLowerCase()&&x.date===d&&Boolean(x.allDay)===value.allDay&&(value.allDay||x.start===value.start&&x.end===value.end)&&x.repeat===value.repeat&&x.area===value.area);
   if(duplicate&&!oldId)throw Error('This event is already in your calendar. Open it to edit.');
   if(oldId&&old.repeat&&old.repeat!=='None'&&originalDate&&p.scope==='single'){
    old.excludedDates=[...new Set([...(old.excludedDates||[]),originalDate])];upsert(state.events,{...value,id:id(),repeat:'None',eventSeriesId:old.eventSeriesId||old.id,excludedDates:[],until:''});
   }else if(oldId&&old.repeat&&old.repeat!=='None'&&originalDate>old.date&&p.scope==='future'){
    const family=old.eventSeriesId||old.id;old.eventSeriesId=family;old.until=shiftDate(originalDate,-1);state.events=state.events.filter(x=>x.id===old.id||(x.eventSeriesId||x.id)!==family||x.date<originalDate);upsert(state.events,{...value,id:id(),eventSeriesId:family,excludedDates:[],until:''});
   }else{if(oldId&&old.repeat!=='None'&&p.scope==='series'){const delta=Math.round((Date.parse(d)-Date.parse(originalDate))/86400000);value.date=shiftDate(old.date,delta);}upsert(state.events,value)}
   message='Event saved';
  }else if(type==='project'){
   const old=base(state.projects,oldId);if(p.deadline)validDate(p.deadline);
   upsert(state.projects,{...old,id:key,title:required(p.title,'Project name'),objectives:trim(p.objectives),deadline:p.deadline||'',status:p.status,updated:now()});message='Project saved';
  }else if(type==='paper'){
   const old=base(state.papers,oldId),url=trim(p.url);
   if(url&&!safeURL(url))throw new Error('Enter a valid https:// or http:// URL.');
   const doi=normalizeDOI(trim(p.doi)||url),isbn=normalizeISBN(p.isbn);
   if(trim(p.doi)&&!doi)throw Error('Enter a valid DOI, such as 10.1234/example.');
   if(trim(p.isbn)&&!isbn)throw Error('Enter a valid ISBN-10 or ISBN-13 (check the digits).');
   let record={...old,id:key,title:required(p.title,'Title'),type:p.type,authors:trim(p.authors),year:trim(p.year),venue:trim(p.venue),bibType:p.bibType||'auto',volume:trim(p.volume),issue:trim(p.issue),pages:trim(p.pages),doi,isbn,edition:trim(p.edition),url,projectId:p.projectId||'',status:p.status,tags:trim(p.tags),favorite:Boolean(p.favorite),takeaways:trim(p.takeaways),notes:trim(p.notes),created:old.created||now(),updated:now()};
   const match=resourceMatch(record,state.papers);
   if(match?.kind==='exact'){error('Already saved: '+match.record.title+'. Open the existing resource instead.');const er=$('#form-error');if(er?.insertAdjacentHTML)er.insertAdjacentHTML('beforeend',' '+btn('Open existing','open-existing-paper','data-id="'+e(match.record.id)+'"','text-button'));return}
   if(match?.kind==='possible'&&!confirm('Possible duplicate: '+match.record.title+'. Save as a separate resource anyway?'))return;
   record.citationKey=old.citationKey||citeKey(record);
   const all=state.papers.filter(x=>x.id!==key);record=ensureCitationKeys([...all,record]).at(-1);upsert(state.papers,record);message='Resource saved';
  }else if(type==='note'){
   const old=base(state.notes,oldId);upsert(state.notes,{...old,id:key,title:required(p.title,'Title'),body:trim(p.body),area:p.projectId?'Work':p.area,projectId:p.projectId||'',tags:trim(p.tags),pinned:Boolean(p.pinned),created:old.created||now(),updated:now()});message='Note saved';
  }else if(type==='checkin'){
   d=validDate(p.date);if(originalDate&&originalDate!==d)throw Error('Choose the day in Well-being before editing.');
   const sleep=p.sleepWhole!==undefined||p.sleepMinutes!==undefined?(p.sleepWhole===''&&p.sleepMinutes===''?'':String((Number(p.sleepWhole||0)*60+Number(p.sleepMinutes||0))/60)):p.sleepHours||'';
   if(sleep!==''&&(!Number.isFinite(Number(sleep))||Number(sleep)<0||Number(sleep)>24))throw Error('Sleep duration must be between 0 and 24 hours.');
   const fields={mood:p.mood||'',energy:p.energy||'',stress:p.stress||'',sleepHours:sleep,sleepQuality:p.sleepQuality||'',checkinNote:trim(p.checkinNote)};
   const day={...(state.days[d]||{})};for(const [k,v] of Object.entries(fields)){if(v==='')delete day[k];else day[k]=v}if(Object.keys(day).length)state.days[d]=day;else delete state.days[d];message='Check-in saved';
  }else if(type==='journal'){
   d=validDate(p.date);if(originalDate&&originalDate!==d)throw Error('Choose the day in Journal before editing.');
   const day={...(state.days[d]||{})};if(trim(p.journal))day.journal=trim(p.journal);else delete day.journal;for(const k of ['wentWell','difficult','remember'])delete day[k];if(Object.keys(day).length)state.days[d]=day;else delete state.days[d];message='Journal entry saved';
  }else if(type==='exercise'){
   d=validDate(p.date);const duration=Number(p.duration);if(!Number.isFinite(duration)||duration<1||duration>1440)throw new Error('Enter a duration between 1 and 1440 minutes.');
   upsert(state.exercise,{id:key,date:d,activity:required(p.activity,'Activity'),duration,intensity:p.intensity||'',notes:trim(p.notes)});message='Activity logged';
  }else if(type==='meal'){
   d=validDate(p.date);upsert(state.meals,{id:key,date:d,type:p.type,food:required(p.food,'Meal description'),notes:trim(p.notes)});message='Meal logged';
  }else if(type==='prep'){
   d=validDate(p.date);const old=base(state.prep[originalDate]||[],oldId);
   const record={id:key,title:required(p.title,'Preparation item'),category:p.category,done:old.done||false};
   if(oldId&&originalDate!==d)state.prep[originalDate]=(state.prep[originalDate]||[]).filter(x=>x.id!==oldId);
   if(!state.prep[d])state.prep[d]=[];upsert(state.prep[d],record);message='Preparation saved';
  }else if(type==='review'){
   d=weekStart(validDate(p.date));if(originalDate&&weekStart(originalDate)!==d)throw Error('Choose the week before editing.');if(trim(p.reflection))state.reviews[d]={reflection:trim(p.reflection)};else delete state.reviews[d];message='Reflection saved';
  }
 }catch(err){state=before;error(err.message);return}
 const wasSaved=await commit(message,false);
 if(gate)return;
 if(!wasSaved){error('Your entry could not be saved. The previous saved data is safe; retry Save.');return}
 if(type==='paper'&&(route==='reading'||route.startsWith('paper/'))){ui.readingFilter='All';ui.readingQuery=''}
 if(type==='note'&&route==='notes'){ui.notesQuery='';if(ui.noteArea!=='All'&&state.notes.find(x=>x.id===key)?.area!==ui.noteArea)ui.noteArea='All'}
 if(type==='task'&&ui.taskArea!=='All'&&state.tasks.find(x=>x.id===key)?.area!==ui.taskArea)ui.taskArea='All';
 if(['exercise','meal'].includes(type)&&['exercise','meals'].includes(route))ui.logDate=d;
 if(type==='prep'&&route==='plan/tomorrow')ui.prepDate=d;
 close();render();
}
function toggleTask(key,checked){
 state.tasks=toggleTaskOccurrence(state.tasks,key,checked,localDate(),now());
 commit(checked?'Task completed':'Task restored');
}
function taskDeleteDialog(key){
 const task=taskForId(state.tasks,key);if(!task)return;
 if(!task.seriesId&&!repeatsTask(task)){
  if(confirm('Delete this task permanently?')){state.tasks=deleteTaskOccurrence(state.tasks,key);close();commit('Task deleted')}
  return;
 }
 const all=seriesMembers(state.tasks,task),open=all.filter(t=>!t.done).length,done=all.length-open,active=all.some(t=>!t.done&&repeatsTask(t));
 const attrs=`data-id="${e(key)}"`;
 const option=(label,description,action,style='button secondary')=>`<div class="task-delete-option">${btn(e(label),action,attrs,style)}<p class="muted">${e(description)}</p></div>`;
 show('Manage recurring task',`<p class="detail-text">${e(task.title)}</p><p class="muted">${e([task.repeat&&task.repeat!=='None'?task.repeat:'',open+' outstanding',done+' completed'].filter(Boolean).join(' · '))}</p><div class="task-delete-options">
 ${option(!task.done&&repeatsTask(task)?'Skip this occurrence':'Delete this occurrence',!task.done&&repeatsTask(task)?'Remove this date only. Repetitions continue.':'Remove only this individual entry.','delete-task-occurrence')}
 ${active?option('Stop repeating','Remove the outstanding occurrences and future repetitions. Keep completed history.','stop-task-series','button'):''}
 ${option('Delete entire series','Permanently remove all occurrences, including completed history.','delete-task-series','button danger')}
 </div>`);
}
function applyTaskDeletion(action,key){
 if(!taskForId(state.tasks,key))return;
 if(action==='delete-task-series'){
  if(!confirm('Delete the entire recurring task series, including completed history? This cannot be undone.'))return;
  state.tasks=deleteTaskSeries(state.tasks,key);
 }else if(action==='stop-task-series')state.tasks=stopTaskSeries(state.tasks,key);
 else state.tasks=deleteTaskOccurrence(state.tasks,key,now());
 close();return commit(action==='stop-task-series'?'Repeating task stopped':action==='delete-task-series'?'Recurring series deleted':'Occurrence removed');
}
function removeEntry(type,key,date){
 if(type==='task')return taskDeleteDialog(key);
 if(type==='event'){
  const event=state.events.find(x=>x.id===key);if(event&&event.repeat&&event.repeat!=='None'){
   const occurrence=date||event.date,attrs='data-id="'+e(key)+'" data-date="'+e(occurrence)+'"';
   show('Manage recurring event','<p class="detail-text">'+e(event.title)+'</p><p class="muted">'+e(dateLabel(occurrence))+'</p><div class="task-delete-options">'+btn('Skip this occurrence','event-skip',attrs,'button secondary')+btn('End before this occurrence','event-end',attrs,'button secondary')+btn('Delete entire series','event-delete-series',attrs,'button danger')+'</div>');return
  }
 }
 if(!confirm(type==='project'?'Delete this project? Its linked tasks, notes and resources will be kept, but unlinked.':'Delete this entry permanently?'))return;
 const listMap={task:'tasks',event:'events',project:'projects',paper:'papers',note:'notes',exercise:'exercise',meal:'meals'};
 if(listMap[type]){state[listMap[type]]=state[listMap[type]].filter(x=>x.id!==key);if(type==='project')for(const list of ['tasks','notes','papers'])state[list].forEach(x=>{if(x.projectId===key)x.projectId=''})}
 else if(type==='prep')state.prep[date]=(state.prep[date]||[]).filter(x=>x.id!==key);
 else if(type==='review')delete state.reviews[date];
 else if(type==='journal'||type==='checkin'){const fields=type==='journal'?['journal','wentWell','difficult','remember']:['mood','energy','stress','sleepHours','sleepQuality','checkinNote'];fields.forEach(k=>{if(state.days[date])delete state.days[date][k]});if(state.days[date]&&!Object.keys(state.days[date]).length)delete state.days[date]}
 close();
 if(route==='project/'+key)navigate('projects');else if(route==='paper/'+key)navigate('reading');else if(route==='note/'+key)navigate('notes');
 commit('Entry deleted');
}
function download(name,text,mime='text/plain'){
 const blob=new Blob([text],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function copy(text){
 const session=epoch;try{if(!navigator.clipboard)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(text);if(session===epoch&&!gate)toast('Copied to clipboard')}catch{if(session!==epoch||gate)return;show('Copy text',`<div class="form-group"><textarea rows="8" readonly>${e(text)}</textarea></div><p class="muted">Select the text and copy it manually.</p>`)}
}
const filePick=(accept,handler)=>{const session=epoch;let f=document.createElement('input');f.type='file';f.accept=accept;f.addEventListener('change',async()=>{const file=f.files?.[0];if(file&&session===epoch&&!gate)try{if(file.size>MAX_BACKUP_FILE)throw new Error('File is too large.');const txt=await file.text();if(session===epoch&&!gate)await handler(txt)}catch(err){toast(err.message||'Unable to read file')}});f.click()};
async function lookupDOI(){
 const form=modal.querySelector('form');if(!form)return;const session=epoch;abortLookup?.abort();const ctl=new AbortController();abortLookup=ctl;
 const fields=fieldsFrom(form),status=$('#lookup-status'),doi=normalizeDOI(fields.doi||fields.url);
 if(!doi){status.textContent='Enter a recognized DOI or DOI link first.';return}
 const button=modal.querySelector('[data-action=lookup-doi]');button.disabled=true;const timeout=setTimeout(()=>ctl.abort(),12000);status.textContent='Retrieving public metadata…';
 try{const response=await fetch('https://api.crossref.org/works/'+encodeURIComponent(doi),{headers:{Accept:'application/json'},signal:ctl.signal,referrerPolicy:'no-referrer'});if(!response.ok)throw new Error('The DOI was not found in Crossref.');
  const data=(await response.json()).message;if(session!==epoch||gate||ctl.signal.aborted)return;
  const year=data?.published?.['date-parts']?.[0]?.[0]||data?.issued?.['date-parts']?.[0]?.[0];
  const fill={title:data.title?.[0],authors:data.author?.map(a=>[a.given,a.family].filter(Boolean).join(' ')).join(' and '),year,venue:data['container-title']?.[0]||data.publisher,bibType:({'journal-article':'article','proceedings-article':'inproceedings','book':'book','posted-content':'misc'})[data.type]||'auto',volume:data.volume,issue:data.issue,pages:data.page,doi:data.DOI||doi,url:fields.url||data.URL||'https://doi.org/'+doi};
  if(form!==modal.querySelector('form')||normalizeDOI(fieldsFrom(form).doi||fieldsFrom(form).url)!==doi)return;let filled=0;for(const [k,v] of Object.entries(fill))if(v&&form.elements[k]&&String(form.elements[k].value)===String(fields[k]??'')&&(!fields[k]||k==='doi'||k==='bibType'&&fields[k]==='auto')){form.elements[k].value=v;filled++}draftChanged=true;status.textContent=filled?'Metadata retrieved into empty fields. Review before saving.':'Existing fields kept. Review your resource.';
 }catch(err){status.textContent='Could not retrieve metadata. You can still save the resource manually.'}finally{clearTimeout(timeout);button.disabled=false}
}
function persistFocus(){
 state.settings.focusMinutes=Number(ui.focusMinutes);state.activeFocus={minutes:Number(ui.focusMinutes),remaining:ui.focusRemaining,running:ui.focusRunning,deadline:ui.focusDeadline,taskId:ui.focusTask,taskTitle:ui.focusTaskTitle||taskForId(state.tasks,ui.focusTask)?.title||''};
}
function restoreFocus(){
 clearInterval(focusInterval);
 const f=state.activeFocus;
 const pref=Number(state.settings.focusMinutes);ui.focusMinutes=String(f?.minutes||(Number.isInteger(pref)&&pref>=1&&pref<=180?pref:25));ui.focusRemaining=f?.remaining??Number(ui.focusMinutes)*60;ui.focusRunning=Boolean(f?.running);ui.focusDeadline=f?.deadline||0;ui.focusTask=f?.taskId||'';ui.focusTaskTitle=f?.taskTitle||taskForId(state.tasks,ui.focusTask)?.title||'';
 if(ui.focusRunning){updateTimer();if(ui.focusRunning)focusInterval=setInterval(updateTimer,250)}
}
function updateTimer(){
 if(gate||!ui.focusRunning)return;
 ui.focusRemaining=Math.max(0,Math.ceil((ui.focusDeadline-Date.now())/1000));
 const t=$('#timer-display');if(t)t.textContent=String(Math.floor(ui.focusRemaining/60)).padStart(2,'0')+':'+String(ui.focusRemaining%60).padStart(2,'0');
 if(ui.focusRemaining===0){ui.focusRunning=false;clearInterval(focusInterval);state.activeFocus=null;state.focus.unshift({id:id(),date:localDate(new Date(ui.focusDeadline)),taskId:ui.focusTask,taskTitle:ui.focusTaskTitle||taskForId(state.tasks,ui.focusTask)?.title||'',minutes:Number(ui.focusMinutes)});commit('Focus session complete');}
}
function startStopFocus(){
 if(ui.focusRunning){updateTimer();if(!ui.focusRunning)return;ui.focusRunning=false;clearInterval(focusInterval);persistFocus();commit();return}
 if(ui.focusRemaining<=0)ui.focusRemaining=Number(ui.focusMinutes)*60;
 ui.focusDeadline=Date.now()+ui.focusRemaining*1000;ui.focusRunning=true;clearInterval(focusInterval);focusInterval=setInterval(updateTimer,250);persistFocus();commit();
}
function switchPeriod(step){
 const d=parseDate(ui.calendarDate);
 if(ui.calendarMode==='Month'){d.setDate(1);d.setMonth(d.getMonth()+step);ui.calendarDate=localDate(d)}
 else ui.calendarDate=shiftDate(ui.calendarDate,step*(ui.calendarMode==='Week'?7:1));
 render();
}
const emptyImport=warnings=>'<p class="muted">No supported references found.</p>'+warnings.map(w=>'<p class="muted import-warning">'+e(w)+'</p>').join('');
function restoreSummary(s){return (s.backupCreatedAt?'Backup created: '+s.backupCreatedAt.slice(0,10)+'\n':'')+'Backup contents: '+s.tasks.length+' tasks, '+s.events.length+' events, '+s.projects.length+' projects, '+s.papers.length+' resources, '+s.notes.length+' notes, '+Object.keys(s.days).length+' daily records, '+s.meals.length+' meals, '+s.exercise.length+' activities.'}
function handleAction(b){
 const a=b.dataset.action,d=b.dataset,key=d.id;
 switch(a){
 case 'quick':return quick();
 case 'close-modal':return close(false);
 case 'dismiss-save-error':saveError='';return render();
 case 'apply-update':if(updateWorker&&(!draftChanged||confirm('Discard unsaved form changes and update?'))){const worker=updateWorker;return lockNow().then(()=>worker.postMessage({type:'activate-update'}))}return;
 case 'open-existing-paper':if(close(false))navigate('paper/'+key);return;
 case 'open-linked-project':if(close(false))navigate('project/'+key);return;
 case 'search':return navigate('search');
 case 'settings':return navigate('settings');
 case 'edit':return editor(d.type,{id:key,date:d.date,project:d.project,area:d.area,meal:d.meal});
 case 'capture-select':return editor(d.type,ui.capture||{});
 case 'delete-entry':return removeEntry(d.type,key,d.date);
 case 'delete-task-occurrence':
 case 'stop-task-series':
 case 'delete-task-series':return applyTaskDeletion(a,key);
 case 'filter':{
  if(d.key==='focusMinutes'){if(ui.focusRunning){toast('Pause or reset the timer before changing duration.');return}ui.focusMinutes=d.value;ui.focusRemaining=Number(d.value)*60;persistFocus();commit();return}
  else if(d.key in ui)ui[d.key]=d.value;render();return
 }
 case 'theme':state.settings.theme=d.value|| (state.settings.theme==='navy'?'red':'navy');return commit();
 case 'text-size':state.settings.size=state.settings.size==='large'?'standard':'large';return commit();
 case 'low-energy':state.settings.lowEnergy=!state.settings.lowEnergy;return commit(state.settings.lowEnergy?'Low-energy mode enabled':'Full dashboard restored');
 case 'mood':state.days[d.date]={...(state.days[d.date]||{}),mood:d.mood};return commit('Mood saved');
 case 'select-date':ui.calendarDate=d.date;return render();
 case 'work-tasks':navigate('plan/tasks');ui.taskArea='Work';return render();
 case 'carry-prep':{const date=d.date,target=shiftDate(localDate(),1),items=(state.prep[date]||[]).filter(x=>!x.done);if(date===target||!items.length)return;if(!confirm('Move '+items.length+' unfinished items to tomorrow?'))return;state.prep[date]=(state.prep[date]||[]).filter(x=>x.done);state.prep[target]=[...(state.prep[target]||[]),...items];ui.prepDate=target;return commit('Preparation moved')}
 case 'prep-date':navigate('plan/tomorrow');ui.prepDate=d.date;return render();
 case 'event-skip':case 'event-end':case 'event-delete-series':{const v=state.events.find(x=>x.id===key);if(!v)return;if(a==='event-skip')v.excludedDates=[...new Set([...(v.excludedDates||[]),d.date])];else if(a==='event-end'){const family=v.eventSeriesId||v.id;v.until=shiftDate(d.date,-1);state.events=state.events.filter(x=>x.id===v.id||(x.eventSeriesId||x.id)!==family||x.date<d.date)}else{if(!confirm('Delete the entire recurring event series?'))return;const family=v.eventSeriesId||v.id;state.events=state.events.filter(x=>(x.eventSeriesId||x.id)!==family)}close();return commit('Calendar updated')}
 case 'delete-focus':if(confirm('Delete this focus session?')){state.focus=state.focus.filter(x=>x.id!==key);return commit('Session deleted')}return;
 case 'calendar-shift':return switchPeriod(Number(d.step));
 case 'date-shift':ui[d.key]=shiftDate(ui[d.key],Number(d.step));return render();
 case 'pin-note':{const x=state.notes.find(x=>x.id===key);if(x){x.pinned=!x.pinned;return commit(x.pinned?'Note pinned':'Note unpinned')}return}
 case 'favorite-paper':{const x=state.papers.find(x=>x.id===key);if(x){x.favorite=!x.favorite;return commit(x.favorite?'Added to favorites':'Removed from favorites')}return}
 case 'lookup-doi':return lookupDOI();
 case 'copy-bib':{const p=state.papers.find(x=>x.id===key);if(p)return copy(bibtex(p));return}
 case 'copy-cite':{const p=state.papers.find(x=>x.id===key);if(p)return copy('\\cite{'+citeKey(p)+'}');return}
 case 'export-bib':{const list=key?state.papers.filter(x=>x.id===key):state.papers;if(!list.length){toast('No resources to export.');return}download('locus-references.bib',list.map(bibtex).join('\n\n'));return toast('Bibliography exported')}
 case 'import-bib':return filePick('.bib,text/plain',async text=>{
  const {records,warnings}=parseBibtexDetailed(text),plan=prepareResourceImport(records,state.papers);
  if(!records.length){show('Import results',emptyImport(warnings));return}
  const possibleIds=new Set(plan.possible.map(x=>x.resource.id));
  const row=x=>'<div class="list-row"><div class="body">'+e(x.title)+'<small>'+e([x.authors,x.year,citeKey(x)].filter(Boolean).join(' · '))+'</small></div></div>';
  const details=(title,list,renderItem)=>list.length?'<details class="advanced-fields"><summary>'+e(title)+' ('+list.length+')</summary>'+list.map(renderItem).join('')+'</details>':'';
  const warningBlock=details('Import warnings',warnings,w=>'<p class="muted import-warning">'+e(w)+'</p>');
  const matches=plan.possible.map(m=>'<label class="toggle-row import-match"><input type="checkbox" data-import-id="'+e(m.resource.id)+'"><span>'+e(m.resource.title)+'<small>Possible match: '+e(m.existing.title)+'</small></span></label>').join('');
  show('Review bibliography import','<p class="muted">'+(plan.added.length-plan.possible.length)+' new · '+plan.duplicate.length+' already saved · '+plan.possible.length+' possible matches · '+plan.conflicts.length+' citation keys renamed</p>'+details('New references',plan.added.filter(x=>!possibleIds.has(x.id)),row)+(matches?'<h3 class="import-heading">Possible matches</h3><p class="muted">Select only items that are genuinely different publications.</p>'+matches:'')+details('Already saved — skipped',plan.duplicate,m=>row(m.resource))+details('Renamed citation keys',plan.conflicts,row)+warningBlock+'<div class="button-row section">'+btn('Cancel','close-modal','','button secondary')+btn('Import selected','confirm-import','','button')+'</div>');
  pendingImport={plan,possibleIds};
 });
 case 'confirm-import':{
  if(!pendingImport)return;const {plan,possibleIds}=pendingImport;
  const selected=new Set(Array.from(modal.querySelectorAll?.('[data-import-id]:checked')||[]).map(x=>x.dataset.importId));
  const accepted=plan.added.filter(x=>!possibleIds.has(x.id)||selected.has(x.id));
  // Recheck duplicates against the current library before committing.
  const current=prepareResourceImport(accepted,state.papers);
  const records=current.added.map(x=>({...x,created:now(),updated:now()}));
  close();if(!records.length){toast('No new references imported.');return}
  state.papers.unshift(...records);ui.readingFilter='All';ui.readingQuery='';return commit(records.length+' imported; '+(plan.duplicate.length+plan.added.length-records.length)+' skipped.');
 }
 case 'review-duplicates':{
  const matches=duplicateResources(state.papers);
  show('Existing duplicate resources',matches.length?'<p class="muted">These older records appear to be duplicates. Review both before deleting anything. Existing notes are not automatically merged.</p>'+matches.map(x=>'<div class="card"><h3>'+e(x.resource.title)+'</h3><div class="button-row">'+btn('Open first','open-existing-paper','data-id="'+e(x.existing.id)+'"','button secondary')+btn('Open duplicate','open-existing-paper','data-id="'+e(x.resource.id)+'"','button secondary')+'</div></div>').join(''):'<p class="muted">No definite duplicates found.</p>');return
 }

 case 'export-note':{const n=state.notes.find(x=>x.id===key);if(!n)return;const fmt=d.format,txt=fmt==='tex'?noteLatex(n):fmt==='md'?'# '+n.title+'\n\n'+n.body:n.title+'\n\n'+n.body;download('locus-note.'+fmt,txt);return toast('Note exported')}
 case 'lock':if(draftChanged&&!confirm('Lock and discard unsaved form changes?'))return;return lockNow();
 case 'change-pass':return show('Change passphrase',privateForm('change-pass'));
 case 'backup':return show('Encrypted backup',privateForm('backup'));
 case 'restore':return filePick('.json,application/json',async txt=>{
  let raw;try{raw=JSON.parse(txt)}catch{throw new Error('This file is not a valid LOCUS backup.')}
  if(isVault(raw)){show('Restore encrypted backup',privateForm('restore'));pendingRestore=raw;return;}
  const restored=normalizeState(raw);
  if(confirm(restoreSummary(restored)+'\nThis older backup is unencrypted. Replace all current entries? Export your current encrypted backup first if needed.')){busy=true;try{await restoreState(restored)}finally{busy=false;lastActivity=Date.now();touch()}}
 });
 case 'demo':if([state.tasks,state.events,state.notes,state.papers,state.projects,state.meals,state.exercise,state.focus].some(x=>x.length)||Object.keys(state.days).length||Object.keys(state.prep).length||Object.keys(state.reviews).length){toast('Demo data is available only when LOCUS is empty.');return}if(confirm('Load fictional example entries for testing? You can delete them in Settings.')){state=normalizeState(sampleState(state.settings));navigate('today');commit('Example data loaded')}return;
 case 'clear-data':return show('Delete all data',privateForm('reset'));
 case 'install':if(installPrompt){const prompt=installPrompt;installPrompt=null;prompt.prompt().catch(()=>toast('Use the browser menu to install LOCUS.'));}else toast('On Android, open Chrome’s menu and choose Install app or Add to home screen.');return;
 case 'focus-toggle':return startStopFocus();
 case 'focus-reset':clearInterval(focusInterval);ui.focusRunning=false;ui.focusRemaining=Number(ui.focusMinutes)*60;state.activeFocus=null;return commit();
 }
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-action],[data-nav]');
 if(!b||b.matches('input,select,textarea')||busy)return;
 if(gate){if(b.dataset.action==='reset-locked'&&gate==='locked'){ev.preventDefault();show('Reset locked planner',privateForm('reset'))}else if(b.dataset.action==='close-modal')close();else if(b.dataset.action==='reload')location.reload();return;}
 touch();if(gate||busy)return;
 if(b.dataset.nav){ev.preventDefault();if(modal.open&&!close(false))return;navigate(b.dataset.nav);return}
 if(b.dataset.action){ev.preventDefault();handleAction(b)}
});
document.addEventListener('submit',ev=>{
 if(ev.target.matches('form[data-private]')){ev.preventDefault();if(!busy)submitPrivate(ev.target);return}
 if(ev.target.matches('form[data-form]')){ev.preventDefault();if(!gate&&!busy){touch();if(!gate&&!busy){busy=true;const submit=ev.target.querySelector?.('button[type=submit]');if(submit)submit.disabled=true;submitForm(ev.target).finally(()=>{if(submit)submit.disabled=false;busy=false;lastActivity=Date.now();touch()})}}}
});
document.addEventListener('change',ev=>{
 if(gate||busy)return;touch();if(gate||busy)return;const x=ev.target,d=x.dataset;if(x.closest?.('form[data-form]'))draftChanged=true;
 if(d.input==='focusCustom'){const n=Number(x.value);if(!ui.focusRunning&&Number.isInteger(n)&&n>=1&&n<=180){ui.focusMinutes=String(n);ui.focusRemaining=n*60;persistFocus();commit()}else render();}
 else if(d.input==='prepDate'&&dateOk(x.value)){ui.prepDate=x.value;render()}
 else if(d.input==='calendarDate'&&dateOk(x.value)){ui.calendarDate=x.value;render()}
 else if(d.input==='autoLock'&&[1,5,15,30].includes(Number(x.value))){state.settings.autoLock=Number(x.value);touch();commit();}
 else if(d.action==='toggle-task')toggleTask(d.id,x.checked);
 else if(d.action==='toggle-prep'){const v=(state.prep[d.date]||[]).find(v=>v.id===d.id);if(v){v.done=x.checked;commit()}}
 else if(d.dashboard){state.settings.dashboard[d.dashboard]=x.checked;commit()}
 else if(d.setting){state.settings[d.setting]=x.checked;commit()}
 else if(d.input==='logDate'&&dateOk(x.value)){ui.logDate=x.value;render()}
 else if(d.input==='focusTask'){ui.focusTask=x.value;ui.focusTaskTitle=taskForId(state.tasks,x.value)?.title||'';persistFocus();commit('',false)}
});
document.addEventListener('input',ev=>{
 if(gate||busy)return;touch();if(gate||busy)return;const x=ev.target,key=x.dataset.input;if(x.closest?.('form[data-form]'))draftChanged=true;
 if(['notesQuery','readingQuery','searchQuery'].includes(key)){ui[key]=x.value;render({key,start:x.selectionStart,end:x.selectionEnd})}
});
function browserNav(){if(gate||busy)return;const r=getRoute();if(r===route)return;if(modal.open&&!close(false)){history.replaceState(null,'','#'+route);return}route=r;render();window.scrollTo(0,0)}
window.addEventListener('popstate',browserNav);window.addEventListener('hashchange',browserNav);
window.addEventListener('beforeunload',ev=>{if(!gate&&draftChanged){ev.preventDefault();ev.returnValue=''}});
window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installPrompt=ev});
window.addEventListener('appinstalled',()=>toast('LOCUS installed'));
// Interaction-based inactivity timer. Check elapsed wall time when returning to a backgrounded app.
function touch(){
 if(gate||busy)return;
 if(Date.now()-lastActivity>=state.settings.autoLock*60000){lockNow();return}
 lastActivity=Date.now();clearTimeout(idleTimer);idleTimer=setTimeout(checkIdle,state.settings.autoLock*60000);
}
function checkIdle(){
 if(gate||busy)return;
 const remaining=state.settings.autoLock*60000-(Date.now()-lastActivity);
 if(remaining<=0)lockNow();else{clearTimeout(idleTimer);idleTimer=setTimeout(checkIdle,remaining)}
}
for(const event of ['pointerdown','keydown','touchstart','wheel'])document.addEventListener(event,touch,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkIdle();if(!gate)updateTimer()}});
window.addEventListener('pageshow',ev=>{if(ev.persisted&&!gate)lockNow()});
document.addEventListener('keydown',ev=>{if(!gate&&ev.ctrlKey&&ev.shiftKey&&ev.key.toLowerCase()==='l'){ev.preventDefault();lockNow()}});
function displayGate(kind,message=''){
 gate=kind;document.body.dataset.screen='gate';$('#app').hidden=true;$('#gate').hidden=false;
 topbar.innerHTML='';main.innerHTML='';navEl.innerHTML='';$('#quick-add').innerHTML='';
 $('#toast').classList.remove('show');$('#toast').textContent='';
 $('#gate').innerHTML=gateView(kind,message);
}
function activate(value,{newPlanner=false}={}){
 state=value;lastSaved=structuredClone(value);saveError='';gate='';document.body.dataset.screen='app';$('#gate').hidden=true;$('#gate').innerHTML='';$('#app').hidden=false;
 ui.storageMode=storageMode()==='indexeddb'?'Encrypted · IndexedDB':'Encrypted · browser storage';
 // Keep route hashes free of private detail IDs while locked.
 route='today';lastActivity=Date.now();history.replaceState(null,'','#today');restoreFocus();render();touch();window.scrollTo(0,0);
}
function clearSession(){
 state=emptyState();lastSaved=null;saveError='';for(const k of Object.keys(ui))delete ui[k];Object.assign(ui,freshUI());
 clearInterval(focusInterval);clearTimeout(idleTimer);pendingRestore=null;shareToken='';incomingShare=null;incomingShareAt=0;epoch++;
}
async function lockNow(){
 if(gate||busy)return;
 busy=true;epoch++;close();clearInterval(focusInterval);ui.focusRunning=false;clearTimeout(idleTimer);
 displayGate('locking','Saving encrypted entries…');
 try{const saved=await pendingCommit;await lockVault();clearSession();history.replaceState(null,'',location.pathname+'#today');displayGate('locked',saved?'':'Last change could not be saved. The previous encrypted copy is retained.')}
 catch(err){await lockVault();clearSession();displayGate('locked','Previous encrypted copy retained.');console.error(err)}
 finally{busy=false;if(!gate){lastActivity=Date.now();touch()}}
}
async function restoreState(restored){
 const previous=state;
 // Keep the existing encryption key and passphrase.
 try{restored.activeFocus=null;delete restored.backupCreatedAt;await save(restored);state=restored;lastSaved=structuredClone(restored);saveError='';pendingCommit=Promise.resolve(true);restoreFocus();close();applyTheme();navigate('today');toast('Backup restored')}
 catch(err){state=previous;throw new Error('Restore failed; current entries were kept. '+err.message)}
}
async function submitPrivate(form){
 const type=form.dataset.private,p=fieldsFrom(form),out=form.querySelector('#private-error'),submit=form.querySelector('button[type=submit]');
 if(!out||!submit)return;
 busy=true;submit.disabled=true;out.textContent='';submit.textContent='Please wait…';
 try{
  if(type==='setup'){validatePassphrase(p.passphrase,p.confirm);const v=await setupVault(p.passphrase);activate(v,{newPlanner:true});}
  else if(type==='unlock'){const v=await unlockVault(p.passphrase);activate(v);}
  else if(type==='change-pass'){validatePassphrase(p.passphrase,p.confirm);await changePassphrase(state,p.old,p.passphrase);close();render();toast('Passphrase changed');}
  else if(type==='backup'){
   validatePassphrase(p.passphrase,p.confirm);
   const ctx=await createContext(p.passphrase),payload=await seal({...state,activeFocus:null,backupCreatedAt:now()},ctx);
   download('locus-b-backup-'+localDate()+'.json',JSON.stringify(payload,null,2),'application/json');ui.lastBackup=localDate();close();render();toast('Encrypted backup exported');
  }else if(type==='restore'){
   if(!pendingRestore)throw new Error('Choose the backup file again.');
   const opened=await openVault(pendingRestore,p.passphrase),restored=normalizeState(opened.state);if(typeof opened.state.backupCreatedAt==='string')restored.backupCreatedAt=opened.state.backupCreatedAt;
   if(confirm(restoreSummary(restored)+'\nReplace all current entries? Export your current encrypted backup first if needed. Your current passphrase will not change.'))await restoreState(restored);
   else close();
  }else if(type==='reset'){
   if(p.confirmation!=='DELETE')throw new Error('Type DELETE in capital letters.');
   await purgeLegacyShare();await clearVault();close();clearSession();document.documentElement.dataset.theme='navy';document.documentElement.dataset.size='standard';history.replaceState(null,'',location.pathname+'#today');displayGate('new');
  }
 }catch(err){out.textContent=err.message||'Unable to complete this action.';form.querySelectorAll('input[type=password]').forEach(x=>x.value='');}
 finally{
  // Do not keep passphrases in a hidden or completed form.
  form.querySelectorAll('input[type=password]').forEach(x=>x.value='');submit.disabled=false;
  submit.textContent=({setup:'Create private planner',unlock:'Unlock',backup:'Download encrypted backup',restore:'Review and restore','change-pass':'Change passphrase',reset:'Permanently delete local data'})[type]||'Continue';
  busy=false;if(!gate){lastActivity=Date.now();touch();if((type==='unlock'||type==='setup')&&(shareToken||incomingShare))receiveShare()}
 }
}
async function receiveShare(){
 if(gate||busy)return;
 if(shareToken){const token=shareToken,session=epoch;shareToken='';const shared=await shareInbox(token);if(gate||epoch!==session)return;if(shared){incomingShare=shared;incomingShareAt=Date.now()}}
 if(!incomingShare){toast('Shared item expired or not received. Paste the public URL in Add resource.');return}
 if(Date.now()-incomingShareAt>15*60000){incomingShare=null;toast('Shared item expired. Paste the public URL in Add resource.');return}
 if(modal.open&&draftChanged){toast('A shared resource is waiting. Save or close this editor, then open Quick add.');return}
 const shared=incomingShare;incomingShare=null;openCapture(shared);
}
async function init(){
 displayGate('loading');
 try{
  if(!encryptionAvailable())throw new Error('Open this planner over HTTPS or localhost (Live Server) to enable encryption. Do not double-click index.html.');
  const params=new URLSearchParams(location.search);if(params.has('shared-existing')){displayGate('error','The public share was delivered to the already open LOCUS B. window. Return there to save it.');return}
  // Hold an exclusive same-origin session on browsers supporting Web Locks.
  if(navigator.locks?.request){
   const acquired=await new Promise((resolve,reject)=>{navigator.locks.request('locus-b-private-session',{ifAvailable:true},lock=>{resolve(Boolean(lock));if(lock)return new Promise(()=>{});}).catch(reject)});
   if(!acquired)throw new Error('LOCUS B. is already open in another tab. Close it, then reload here.');
  }
  const kind=await load();await purgeLegacyShare();sessionOwned=true;
  shareToken=params.get('shared')||'';if(shareToken){incomingShare=await shareInbox(shareToken);incomingShareAt=Date.now();if(incomingShare)shareToken='';}
  history.replaceState(null,'',location.pathname+'#today');
  displayGate(kind);
  if('serviceWorker' in navigator&&location.protocol!=='file:'){navigator.serviceWorker.addEventListener('message',event=>{if(event.data?.type==='locus-share-offer'&&sessionOwned){incomingShare=event.data.payload;incomingShareAt=Date.now();event.ports?.[0]?.postMessage({accepted:true});if(!gate&&!busy)receiveShare()}});navigator.serviceWorker.register('./sw.js').then(reg=>{const offer=()=>{if(reg.waiting&&navigator.serviceWorker.controller){updateWorker=reg.waiting;if(!gate)render()}};offer();reg.addEventListener('updatefound',()=>{reg.installing?.addEventListener('statechange',offer)});let hadController=Boolean(navigator.serviceWorker.controller);navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateWorker){updateWorker=null;location.reload()}else hadController=true})}).catch(err=>console.warn('Offline registration unavailable',err));}
 }catch(err){displayGate('error',err.message||'Storage unavailable. Your data has not been changed.')}
}
init();
