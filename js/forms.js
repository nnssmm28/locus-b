import {e,btn} from './views.js?v=2.2.0';
import {icon} from './icons.js?v=2.2.0';
import {localDate,weekStart,moodOptions,journalText,reviewText,taskForId,shiftDate,hasCheckin} from './data.js?v=2.2.0';
const field=(name,label,value='',type='text',opts={})=>`<div class="form-group"><label for="f-${name}">${e(label)}</label><input id="f-${name}" name="${name}" type="${type}" value="${e(value)}" ${opts.required?'required':''} ${opts.placeholder?`placeholder="${e(opts.placeholder)}"`:''} ${opts.min!==undefined?`min="${opts.min}"`:''} ${opts.max!==undefined?`max="${opts.max}"`:''} ${opts.step!==undefined?`step="${opts.step}"`:''} ${opts.maxlength?`maxlength="${opts.maxlength}"`:''}>${opts.help?`<small class="help">${e(opts.help)}</small>`:''}</div>`;
const area=(name,label,value='',placeholder='',rows=3)=>`<div class="form-group"><label for="f-${name}">${e(label)}</label><textarea id="f-${name}" name="${name}" rows="${rows}" placeholder="${e(placeholder)}">${e(value)}</textarea></div>`;
const sel=(name,label,value,options,emptyLabel=null,help='')=>`<div class="form-group"><label for="f-${name}">${e(label)}</label><select id="f-${name}" name="${name}">${emptyLabel!==null?`<option value="">${e(emptyLabel)}</option>`:''}${options.map(option=>{const [v,t]=Array.isArray(option)?option:[option,option];return `<option value="${e(v)}" ${v===value?'selected':''}>${e(t)}</option>`}).join('')}</select>${help?`<small class="help">${e(help)}</small>`:''}</div>`;
const row=(...x)=>`<div class="form-inline">${x.join('')}</div>`;
const checkbox=(name,label,checked=false)=>`<label class="toggle-row"><input type="checkbox" name="${name}" ${checked?'checked':''}> ${e(label)}</label>`;
const checkList=(list=[])=>list.length?`<div class="form-group"><label>Existing subtasks</label>${list.map((v,i)=>`<label class="toggle-row"><input type="checkbox" name="subtask-${i}" ${v.done?'checked':''}> ${e(v.title)}</label>`).join('')}</div>`:'';
const dateField=(v)=>field('date','Date',v,'date',{required:true});
const fixedDate=(v,label='Date')=>'<p class="muted fixed-date">'+e(label)+': '+e(v)+'</p><input type="hidden" name="date" value="'+e(v)+'">';
const projectOptions=(s)=>s.projects.map(p=>[p.id,p.title]);
const projectField=(s,v)=>sel('projectId','Project (optional)',v||'',projectOptions(s),'Not linked to a project',s.projects.length?'Link this item to a project if relevant.':'Create a project in Work if you want to group related items.');
const areaField=(v)=>sel('area','Area',v||'Personal',['Personal','Work']);
const repeatField=v=>sel('repeat','Repeat',v||'None',['None','Daily','Weekly','Monthly','Yearly']);
const urlField=(v)=>field('url','Original URL',v||'','url',{placeholder:'https://…'});
const rating=(name,label,value)=>sel(name,label,String(value??''),[['1','1 — Low'],['2','2'],['3','3 — Moderate'],['4','4'],['5','5 — High']],'Not recorded');
const formWrap=(type,title,fields,id,date,canDelete,save='Save')=>({title,html:`<form data-form="${type}" data-id="${e(id||'')}" data-date="${e(date||'')}">${fields}<p id="form-error" class="inline-error" role="alert"></p><div class="form-footer">${canDelete?btn(icon('trash')+' Delete','delete-entry',`data-type="${type}" data-id="${e(id||'')}" data-date="${e(date||'')}"`,'button danger'):''}<button type="submit" class="button">${e(save)}</button></div></form>`});
function sharedFields(opts){return {title:opts.title||'',url:opts.url||'',notes:opts.text||''}}
export function getForm(s,type,opts={}){
 let date=opts.date||localDate(),id=opts.id||'',v={},f='',title='',del=Boolean(id),save='Save';
 if(type==='task'){
  v=taskForId(s.tasks,id)||{title:opts.title||'',description:opts.text||'',area:opts.area||'Personal',projectId:opts.project||'',date,priority:'Normal',repeat:'None',subtasks:[]};
  title=id?'Edit task':'New task';
  f=field('title','Title',v.title,'text',{required:true,maxlength:300})+areaField(v.area)+projectField(s,v.projectId)+row(field('date','Due date',v.date||'','date'),field('time','Due time',v.time||'','time'))+row(sel('priority','Priority',v.priority||'Normal',['High','Normal','Low']),(v.done&&v.seriesId?`<input type="hidden" name="repeat" value="${e(v.repeat||'None')}">`:repeatField(v.seriesStopped?'None':v.repeat)))+area('description','Details',v.description||'','Optional notes')+checkList(v.subtasks)+area('newSubtasks','Add subtasks',v.newSubtasks||'','One per line',2);
  if(id&&v.projectId&&s.projects.some(p=>p.id===v.projectId))f+=btn('Open linked project','open-linked-project',`data-id="${e(v.projectId)}"`,'text-button');
  if(id&&v.seriesId&&!v.seriesStopped&&!v.done)f+=sel('scope','Apply changes to','future',[['future','This and future occurrences'],['single','This occurrence only']])+'<p class="muted repeat-help">Choose None or Delete to stop repetitions.</p>';
  if(id)f+=`<p class="help muted">To remove all existing subtasks, select this option.</p>`+checkbox('clearSubtasks','Remove existing subtasks');
  save='Save task';
 }else if(type==='event'){
  v=s.events.find(x=>x.id===id)||{title:opts.title||'',date,area:opts.area||'Personal',start:'09:00',end:'09:30',repeat:'None',notes:''};
  const original=v;const occurrence=opts.date&&id&&v.repeat!=='None'?opts.date:v.date;
  if(id&&occurrence!==v.date)v={...v,date:occurrence};
  date=occurrence;title=id?'Edit event':'New event';
  f=field('title','Title',v.title,'text',{required:true,maxlength:300})+dateField(v.date)+checkbox('allDay','All-day event',v.allDay)+row(field('start','Start',v.start||'','time'),field('end','End',v.end||'','time'))+areaField(v.area)+repeatField(v.repeat,true)+area('notes','Notes',v.notes||'','Optional details');
  if(id&&v.repeat!=='None')f+=sel('scope','Apply changes to','single',[['single','This occurrence only'],['future','This and future occurrences'],['series','All dates in this schedule']])+'<p class="muted">The selected date is the occurrence you opened.</p>';
  save='Save event';
 }else if(type==='project'){
  v=s.projects.find(x=>x.id===id)||{title:'',objectives:'',deadline:'',status:'Active'};
  title=id?'Edit project':'New project';
  f=field('title','Project name',v.title,'text',{required:true,maxlength:300})+area('objectives','Objectives',v.objectives,'What do you want to achieve?',4)+field('deadline','Deadline',v.deadline,'date')+sel('status','Status',v.status,['Active','On hold','Completed']);
  save='Save project';
 }else if(type==='paper'){
  v=s.papers.find(x=>x.id===id)||{...sharedFields(opts),type:opts.kind||'Paper',status:'To read',projectId:opts.project||''};
  title=id?'Edit resource':'Save resource';
  f=field('title','Title',v.title||'','text',{required:true})+sel('type','Resource type',v.type||'Paper',['Paper','Article','Book','Website','Other'])+urlField(v.url)+row(field('authors','Authors',v.authors||'','text',{placeholder:'Jane Smith and John Doe'}),field('year','Year',v.year||'','text',{placeholder:'Optional'}))+sel('status','Reading status',v.status||'To read',['To read','Reading','Finished'])+projectField(s,v.projectId)+area('takeaways','Key takeaways',v.takeaways||'','Your own ideas and takeaways',3)+area('notes','Notes',v.notes||'','Optional annotations',4)+
  '<details class="advanced-fields" '+(v.doi||v.isbn?'open':'')+'><summary>Identifiers and citation details</summary>'+field('doi','DOI',v.doi||'','text',{placeholder:'10.…',help:'Optional. Public DOI lookup sends the identifier to Crossref.'})+'<div style="margin-bottom:16px">'+btn('Retrieve DOI metadata','lookup-doi','','button secondary full')+'<p id="lookup-status" class="status" role="status"></p></div>'+row(field('isbn','ISBN',v.isbn||''),field('edition','Edition',v.edition||''))+field('venue','Journal, conference or publisher',v.venue||'')+sel('bibType','Citation type',v.bibType||'auto',[['auto','Automatic'],['article','Journal article'],['inproceedings','Conference paper'],['book','Book'],['phdthesis','PhD thesis'],['mastersthesis','Master’s thesis'],['techreport','Technical report'],['incollection','Book chapter'],['inbook','Book section'],['booklet','Booklet'],['manual','Manual'],['proceedings','Proceedings'],['unpublished','Unpublished'],['online','Online'],['misc','Preprint / other']])+row(field('volume','Volume',v.volume||''),field('issue','Issue',v.issue||''))+field('pages','Pages',v.pages||'')+'</details>'+field('tags','Tags',v.tags||'','text',{placeholder:'Evaluation, machine learning'})+checkbox('favorite','Favorite',v.favorite);save='Save resource';
 }else if(type==='note'){
  v=s.notes.find(x=>x.id===id)||{title:opts.title||'',body:[opts.text,opts.url].filter(Boolean).join('\n'),area:opts.area||'Personal',projectId:opts.project||''};
  title=id?'Edit note':'New note';f=field('title','Title',v.title,'text',{required:true,maxlength:300})+area('body','Note',v.body,'Write anything…',8)+areaField(v.area)+projectField(s,v.projectId)+field('tags','Tags',v.tags||'','text',{placeholder:'Ideas, meeting, travel'})+checkbox('pinned','Pin this note',v.pinned);save='Save note';
 }else if(type==='checkin'){
  v=s.days[date]||{};title='Daily check-in';del=hasCheckin(v);
  f=fixedDate(date)+sel('mood','Mood',v.mood||'',moodOptions(v.mood),'Not recorded')+row(rating('energy','Energy',v.energy),rating('stress','Stress',v.stress))+row(field('sleepWhole','Sleep — hours',v.sleepHours!==undefined&&v.sleepHours!==''?Math.floor(Math.round(Number(v.sleepHours)*60)/60):'','number',{min:0,max:24,step:1}),field('sleepMinutes','Minutes',v.sleepHours!==undefined&&v.sleepHours!==''?Math.round(Number(v.sleepHours)*60)%60:'','number',{min:0,max:59,step:1}))+rating('sleepQuality','Sleep quality',v.sleepQuality)+area('checkinNote','Optional comment',v.checkinNote||'','Anything affecting today?');save='Save check-in';
 }else if(type==='journal'){
  v=s.days[date]||{};title='Daily entry';del=Boolean(journalText(v));
  f=fixedDate(date)+area('journal','Journal entry',journalText(v),'Write about your day…',9);save='Save entry';
 }else if(type==='exercise'){
  v=s.exercise.find(x=>x.id===id)||{date,activity:'',duration:'',intensity:'',notes:''};title=id?'Edit activity':'Log exercise';
  f=dateField(v.date)+field('activity','Activity',v.activity,'text',{required:true,placeholder:'Walk, strength training…'})+field('duration','Duration (minutes)',v.duration,'number',{required:true,min:1,max:1440,step:1})+sel('intensity','Intensity',v.intensity||'',['Light','Moderate','Vigorous'],'Optional')+area('notes','Notes',v.notes||'','Optional');save='Save activity';
 }else if(type==='meal'){
  v=s.meals.find(x=>x.id===id)||{date,type:opts.meal||'Lunch',food:'',notes:''};title=id?'Edit meal':'Log meal';
  f=dateField(v.date)+sel('type','Meal',v.type,['Breakfast','Lunch','Dinner','Snack'])+area('food','What did you eat?',v.food||'','Describe your meal',4)+area('notes','Notes',v.notes||'','Optional preparation note',2);save='Save meal';
 }else if(type==='prep'){
  v=(s.prep[date]||[]).find(x=>x.id===id)||{title:'',category:'Preparation',done:false};title=id?'Edit preparation':'New preparation item';
  f=dateField(date)+field('title','What needs preparing?',v.title,'text',{required:true,placeholder:'Pack lunch'})+sel('category','Category',v.category,['Preparation','Meal prep','Things to pack','Other']);save='Save item';
 }else if(type==='review'){
  date=weekStart(date);v=s.reviews[date]||{};title='Weekly reflection';del=Boolean(reviewText(v));
  f=fixedDate(date,'Week beginning')+area('reflection','Weekly notes',reviewText(v),'Write whatever matters to you…',8);save='Save reflection';
 }else{throw new Error('Unknown editor');}
 return formWrap(type,title,f,id,date,del,save);
}
