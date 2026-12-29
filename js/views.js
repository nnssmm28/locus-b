import {icon} from './icons.js?v=2.2.3';
import {localDate,shiftDate,parseDate,dateLabel,weekStart,occursOn,safeURL,citeKey,pendingTasksOn,moodOptions,journalText,reviewText,hasCheckin,normalizeDOI,doiURL,repeatsTask,upcomingTasks} from './data.js?v=2.2.3';
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const e=esc;
export const attr=esc;
export const btn=(txt,action,attrs='',style='button')=>`<button type="button" class="${style}" data-action="${action}" ${attrs}>${txt}</button>`;
export const nav=(txt,target,style='text-button')=>`<button type="button" class="${style}" data-nav="${e(target)}">${txt}</button>`;
export const hero=(title,subtitle='',right='')=>`<header class="hero"><div class="heading-row"><h1>${e(title)}</h1>${right}</div>${subtitle?`<p class="eyebrow">${e(subtitle)}</p>`:''}</header>`;
export const section=(title,contents,right='')=>`<section class="section"><div class="section-head"><h2>${e(title)}</h2>${right?`<div class="section-actions">${right}</div>`: ''}</div>${contents}</section>`;
export const empty=(text,action='')=>`<div class="empty">${e(text)}${action?`<div class="empty-action">${action}</div>`:''}</div>`;
export const seg=(key,values,selected)=>`<div class="segmented ${key==='readingFilter'?'reading-filters':''}" role="group" aria-label="${key==='readingFilter'?'Reading status':'Filter options'}">${values.map(v=>btn(e(v[1]||v[0]),'filter',`data-key="${e(key)}" data-value="${e(v[0])}" aria-pressed="${v[0]===selected}"`,'segment')).join('')}</div>`;
export const edit=(type,label='Add',id='',extra='',style='text-button')=>btn(e(label),'edit',`data-type="${type}" ${id?`data-id="${e(id)}"`:''} ${extra}`,style);
const smallDate=s=>s?dateLabel(s,{day:'numeric',month:'short'}):'No due date';
const today=()=>localDate();
const priorities=['High','Normal','Low'];
const taskSort=(a,b)=>(a.done-b.done)||(priorities.indexOf(a.priority)-priorities.indexOf(b.priority))||String(a.date||'9999').localeCompare(String(b.date||'9999'));
const hasText=x=>String(x??'').trim()!=='';
const tag=x=>`<span class="badge">${e(x)}</span>`;
const stat=(value,label)=>`<div class="stat"><strong>${e(value)}</strong><small>${e(label)}</small></div>`;
const bar=(pct)=>`<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${Math.min(100,Math.max(0,pct))}%"></span></div>`;
const menu=(label,desc,ic,target)=>`<button class="menu-row" data-nav="${e(target)}">${icon(ic)}<div class="body"><strong>${e(label)}</strong>${desc?`<small>${e(desc)}</small>`:''}</div>${icon('next')}</button>`;
const back=(target,label='Back')=>nav(icon('back')+e(label),target,'subnav');
function taskRow(t){
 const details=[t.area||'Personal',t.date?smallDate(t.date):'',t.time||'',t.repeat&&t.repeat!=='None'?t.repeat+(t.seriesStopped?' · Ended':''):'',t.priority==='High'&&!t.done?'High priority':''].filter(Boolean);
 return `<div class="list-row task-row"><label class="check-wrap" title="Mark task ${t.done?'incomplete':'complete'}"><input class="check" type="checkbox" aria-label="${t.done?'Mark incomplete:':'Complete'} ${e(t.title)}" data-action="toggle-task" data-id="${e(t.id)}" ${t.done?'checked':''}></label><button class="body ${t.done?'complete':''}" data-action="edit" data-type="task" data-id="${e(t.id)}">${e(t.title)}<small>${e(details.join(' · '))}</small></button>${btn(icon('trash'),'delete-entry',`data-type="task" data-id="${e(t.id)}" title="Delete or stop task" aria-label="Delete or stop task: ${e(t.title)}"`,'icon-btn task-delete')}</div>`;
}
function taskList(list,emptyText='Nothing here yet.',action=''){
 return list.length?list.slice().sort(taskSort).map(taskRow).join(''):empty(emptyText,action);
}
const eventsOn=(s,date)=>s.events.filter(v=>occursOn(v,date)).sort((a,b)=>String(a.allDay?'00:00':a.start||'').localeCompare(String(b.allDay?'00:00':b.start||'')));
function agenda(s,date,includeTasks=false,showAdd=true){
 const events=eventsOn(s,date);
 const tasks=includeTasks?pendingTasksOn(s,date):[];
 const deadlines=s.projects.filter(p=>p.deadline===date&&p.status!=='Completed');
 if(!events.length&&!tasks.length&&!deadlines.length)return empty(includeTasks?'No appointments or unfinished tasks.':'No appointments or deadlines.',showAdd?edit('event','Add an event','',`data-date="${e(date)}"`):'');
 return `<div class="event-list">${events.map(v=>`<div class="event-row"><span class="event-time">${e(v.allDay?'All day':v.start||'')}</span><span class="event-node"></span><button class="event-detail" data-action="edit" data-type="event" data-id="${e(v.id)}" data-date="${date}" aria-label="Edit event: ${e(v.title)}"><span class="event-title">${e(v.title)}<small>${e(v.area)}${v.end&&!v.allDay?' · Until '+e(v.end):''}${v.repeat&&v.repeat!=='None'?' · '+e(v.repeat):''}</small></span>${icon('next')}</button></div>`).join('')}</div>${deadlines.length?`<div class="section-head"><h3>Project deadlines</h3></div>${deadlines.map(p=>`<div class="list-row">${nav(e(p.title),'project/'+p.id,'body text-button deadline-link')}<span class="tag">Deadline</span></div>`).join('')}`:''}${tasks.length?`<div class="section-head"><h3>Due tasks</h3></div>${taskList(tasks)}`:''}`;
}
const sleepLabel=h=>{const mins=Math.round(Number(h)*60);return Math.floor(mins/60)+'h'+(mins%60?' '+mins%60+'m':'')};
function checkinCard(s,date){
 const day=s.days[date]||{};
 return `<div class="card"><div class="card-header"><h2>Daily check-in</h2>${edit('checkin','Edit','',`data-date="${e(date)}"`)}</div><div class="chips">${moodOptions(day.mood).map(m=>btn(e(m),'mood',`data-mood="${e(m)}" data-date="${e(date)}" aria-pressed="${day.mood===m}"`,'chip '+(day.mood===m?'active':''))).join('')}</div><p class="status">${day.energy?'Energy '+e(day.energy)+'/5':'Energy not logged'}${day.stress?' · Stress '+e(day.stress)+'/5':''}${day.sleepHours!==undefined&&day.sleepHours!==''?' · '+e(sleepLabel(day.sleepHours))+' sleep':''}</p></div>`;
}
function todayView(s){
 const d=today(),low=s.settings.lowEnergy;
 const due=[...s.tasks.filter(t=>!t.done&&t.date&&t.date<d),...pendingTasksOn(s,d)].sort(taskSort);
 const visible=low?due.slice(0,2):due;
 const tomorrow=shiftDate(d,1);
 const prep=s.prep[tomorrow]||[];
 return hero('Today',dateLabel(d),btn(icon(low?'check':'moon'),'low-energy','aria-label="'+(low?'Turn off low-energy mode':'Turn on low-energy mode')+'"','icon-btn'))+
 (low?`<div class="card"><h2>Low-energy mode</h2><p class="muted">Up to two priority tasks, today’s agenda and optional check-in.</p>${btn('Return to full dashboard','low-energy','','text-button')}</div>`:'')+
 section(low?'Essential tasks':'Priorities',taskList(visible,low?'No essential tasks today.':'No tasks due today.',edit('task','Add a task','',`data-date="${d}"`)),nav('All tasks','plan/tasks'))+
 (low&&due.length>visible.length?`<p class="muted section">${due.length-visible.length} other due tasks hidden. ${nav('All tasks','plan/tasks')}</p>`:'')+section('Agenda',agenda(s,d),nav('Calendar','plan/calendar'))+
 (s.settings.dashboard.checkin?checkinCard(s,d):'')+
 (!low&&(s.settings.dashboard.exercise||s.settings.dashboard.meals)?`<div class="grid-two section">${s.settings.dashboard.exercise?`<div class="card"><h3>Exercise</h3><p class="muted">${s.exercise.filter(x=>x.date===d).length?'Logged today':'Not logged'}</p>${edit('exercise','Log exercise','',`data-date="${d}"`)}</div>`:''}${s.settings.dashboard.meals?`<div class="card"><h3>Meals</h3><p class="muted">${s.meals.filter(x=>x.date===d).length} logged</p>${edit('meal','Log a meal','',`data-date="${d}"`)}</div>`:''}</div>`:'')+
 (!low&&s.settings.dashboard.tomorrow?section('Tomorrow',`<div class="card"><p class="muted">${e(dateLabel(tomorrow,{weekday:'long',day:'numeric',month:'long'}))} · ${pendingTasksOn(s,tomorrow).length} tasks · ${prep.filter(x=>!x.done).length} preparation items</p>${nav('Prepare tomorrow '+icon('arrow'),'plan/tomorrow')}</div>`):'');
}
function monthGrid(s,ui){
 const d=parseDate(ui.calendarDate),y=d.getFullYear(),m=d.getMonth(),first=new Date(y,m,1,12),offset=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),count=Math.ceil((offset+days)/7)*7;
 const start=shiftDate(localDate(first),-offset);
 return `<div class="calendar-grid">${['M','T','W','T','F','S','S'].map(x=>`<span class="day-label">${x}</span>`).join('')}${Array.from({length:count},(_,i)=>{const day=shiftDate(start,i);return dayCell(s,ui,day,parseDate(day).getMonth()!==m)}).join('')}</div>`;
}
function dayCell(s,ui,date,other=false){
 const active=ui.calendarDate===date,has=eventsOn(s,date).length||pendingTasksOn(s,date).length||s.projects.some(p=>p.deadline===date&&p.status!=='Completed')||(s.prep[date]||[]).some(x=>!x.done);
 return btn(`<span>${parseDate(date).getDate()}</span><i class="dot ${has?'':'blank'}"></i>`,'select-date',`data-date="${date}" data-today="${date===today()}" aria-label="${e(dateLabel(date))}" aria-pressed="${active}"`,'day-cell '+(active?'selected ':'')+(other?'other':''));
}
function calendarView(s,ui){
 const mode=ui.calendarMode,date=ui.calendarDate,d=parseDate(date),label=mode==='Month'?d.toLocaleDateString('en-GB',{month:'long',year:'numeric'}):mode==='Week'?dateLabel(weekStart(date),{day:'numeric',month:'short'})+' – '+dateLabel(shiftDate(weekStart(date),6),{day:'numeric',month:'short'}):dateLabel(date,{weekday:'short',day:'numeric',month:'short'});
 return `<div class="form-group calendar-jump"><label for="calendar-jump">Go to date</label><input id="calendar-jump" type="date" data-input="calendarDate" value="${e(date)}"></div>`+seg('calendarMode',[['Day'],['Week'],['Month']],mode)+`<div class="calendar-head">${btn(icon('back'),'calendar-shift','data-step="-1" aria-label="Previous period"','icon-btn')}<h2>${e(label)}</h2>${btn(icon('next'),'calendar-shift','data-step="1" aria-label="Next period"','icon-btn')}</div>`+
 (mode==='Month'?monthGrid(s,ui):mode==='Week'?`<div class="calendar-grid">${['M','T','W','T','F','S','S'].map(x=>`<span class="day-label">${x}</span>`).join('')}${Array.from({length:7},(_,i)=>dayCell(s,ui,shiftDate(weekStart(date),i))).join('')}</div>`:'')+
 section(dateLabel(date,{weekday:'long',day:'numeric',month:'long'}),`<div class="button-row calendar-actions">${edit('event','+ Event','',`data-date="${date}"`,'button secondary')}${edit('task','+ Task','',`data-date="${date}"`,'button secondary')}</div>`+agenda(s,date,true,false),btn('Today','select-date',`data-date="${today()}"`,'text-button'))+prepSection(s,date)+btn('Open preparation list','prep-date',`data-date="${date}"`,'button secondary full');
}
function tasksView(s,ui){
 let d=today(),list=[...s.tasks,...pendingTasksOn(s,d).filter(t=>t.virtual)].filter(t=>ui.taskArea==='All'||t.area===ui.taskArea);
 const active=list.filter(t=>!t.done),completed=list.filter(t=>t.done);
 return seg('taskArea',[['All'],['Personal'],['Work']],ui.taskArea)+section('Today & overdue',taskList(active.filter(t=>t.date&&t.date<=d),'No tasks due.'),edit('task','+ Task','',`data-area="${e(ui.taskArea==='Work'?'Work':'Personal')}"`))+
 section('Upcoming',taskList(upcomingTasks(s,d).filter(t=>ui.taskArea==='All'||t.area===ui.taskArea),'No upcoming tasks.')+'<p class="muted action-help">Repeating tasks show their next scheduled occurrence.</p>')+
 section('Someday',taskList(active.filter(t=>!t.date),'No undated tasks.'))+
 section('Completed',taskList(completed,'No completed tasks yet.'));
}
function prepSection(s,date){
 const list=s.prep[date]||[];
 return section('Preparation',list.length?list.map(x=>`<div class="list-row"><label class="check-wrap"><input class="check" type="checkbox" data-action="toggle-prep" data-date="${date}" data-id="${e(x.id)}" ${x.done?'checked':''} aria-label="Complete ${e(x.title)}"></label><button class="body ${x.done?'complete':''}" data-action="edit" data-type="prep" data-date="${date}" data-id="${e(x.id)}">${e(x.title)}<small>${e(x.category||'Preparation')}</small></button></div>`).join(''):empty('No preparation items.'),edit('prep','+ Item','',`data-date="${date}"`))
}
function tomorrowView(s,ui){
 const date=ui.prepDate||shiftDate(today(),1),tomorrow=shiftDate(today(),1);
 const prior=Object.keys(s.prep).filter(d=>d<date&&(s.prep[d]||[]).some(x=>!x.done)).sort().reverse();
 return hero(date===tomorrow?'Tomorrow':'Preparation',dateLabel(date))+back('plan/calendar','Plan')+datePicker({...ui,prepDate:date},'prepDate')+
 section('Priorities',taskList(pendingTasksOn(s,date),'No tasks scheduled.'),edit('task','+ Task','',`data-date="${date}"`))+
 prepSection(s,date)+(date<tomorrow&&(s.prep[date]||[]).some(x=>!x.done)?btn('Move unfinished to tomorrow','carry-prep',`data-date="${e(date)}"`,'button secondary full section'):'')+section('Appointments',agenda(s,date))+
 (prior.length?section('Earlier unfinished preparation',prior.map(d=>`<div class="list-row"><button class="body" data-action="prep-date" data-date="${e(d)}">${e(dateLabel(d))}<small>${s.prep[d].filter(x=>!x.done).length} unfinished</small></button></div>`).join('')):'')+
 (Object.keys(s.prep).some(d=>d!==date&&!prior.includes(d)&&(s.prep[d]||[]).length)?section('Other preparation dates',Object.keys(s.prep).filter(d=>d!==date&&!prior.includes(d)&&s.prep[d].length).sort().reverse().map(d=>`<div class="list-row"><button class="body" data-action="prep-date" data-date="${e(d)}">${e(dateLabel(d))}<small>${s.prep[d].length} items</small></button></div>`).join('')):'');
}
function planView(s,ui,sub){
 return sub==='tomorrow'?tomorrowView(s,ui):hero('Plan')+`<div class="segmented">${['calendar','tasks'].map(x=>`<button class="segment" data-nav="plan/${x}" aria-pressed="${sub===x}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}</div>`+(sub==='tasks'?tasksView(s,ui):calendarView(s,ui))+nav('Prepare tomorrow '+icon('arrow'),'plan/tomorrow','button secondary full');
}
function projectCard(s,p){
 const all=s.tasks.filter(t=>t.projectId===p.id&&!t.seriesId&&!repeatsTask(t)),done=all.filter(t=>t.done).length,pct=all.length?Math.round(100*done/all.length):0;
 return `<article class="card"><button class="body" data-nav="project/${e(p.id)}" style="text-align:left;padding:0;width:100%"><h3>${e(p.title)}</h3><p class="muted">${e(p.status||'Active')}${p.deadline?' · '+e(smallDate(p.deadline)):''} · ${done}/${all.length} one-off tasks</p>${bar(pct)}</button></article>`;
}
function paperRow(p){
 return `<div class="list-row"><button class="body" data-nav="paper/${e(p.id)}">${e(p.title)}<small>${e(p.type||'Paper')}${p.authors?' · '+e(p.authors):''}${p.year?' · '+e(p.year):''}</small></button><span class="tag">${e(p.status||'To read')}</span></div>`;
}
function workView(s,ui){
 const work=[...s.tasks.filter(t=>!t.done&&t.area==='Work'&&t.date),...pendingTasksOn(s,today()).filter(t=>t.virtual&&t.area==='Work')].sort((a,b)=>a.date.localeCompare(b.date)||taskSort(a,b)).slice(0,5);
 return hero('Work','Projects and research')+
 section('Active projects',s.projects.filter(p=>p.status==='Active').length?s.projects.filter(p=>p.status==='Active').slice(0,3).map(p=>projectCard(s,p)).join(''):empty('Create a project for a set of related tasks and research.',edit('project','New project')),nav('All projects','projects'))+
 section('Next up',taskList(work,'No scheduled work tasks.',edit('task','Add a work task','','data-area="Work"')),btn('All work tasks','work-tasks','','text-button'))+
 section('Research library',s.papers.some(p=>p.status!=='Finished')?s.papers.filter(p=>p.status!=='Finished').slice(0,4).map(paperRow).join(''):empty('No unread resources. Save papers, articles and books to read later.',edit('paper','Add a resource')),nav('View library','reading'))+
 menu('Focus timer','Start a focused session','clock','focus');
}
function projectsView(s){
 return hero('Projects')+back('work','Work')+section('Projects',s.projects.length?s.projects.map(p=>projectCard(s,p)).join(''):empty('No projects yet.'),edit('project','+ Project'));
}
function projectView(s,id){
 const p=s.projects.find(p=>p.id===id);if(!p)return hero('Project unavailable')+back('projects');
 const all=s.tasks.filter(t=>t.projectId===id),oneOff=all.filter(t=>!t.seriesId&&!repeatsTask(t)),done=oneOff.filter(t=>t.done).length;
 return hero(p.title,(p.status||'Active')+(p.deadline?' · Due '+smallDate(p.deadline):''),edit('project','Edit',p.id))+back('projects','Projects')+
 `<div class="card"><p class="muted">${done} of ${oneOff.length} one-off tasks complete</p>${bar(oneOff.length?Math.round(done/oneOff.length*100):0)}${p.objectives?`<p class="detail-text" style="margin-top:14px">${e(p.objectives)}</p>`:''}</div>`+
 section('Tasks',taskList(all.filter(t=>!t.seriesId||!t.done),'No tasks in this project.'),edit('task','+ Task','',`data-project="${e(id)}" data-area="Work"`))+
 (all.some(t=>t.seriesId&&t.done)?`<details class="advanced-fields section"><summary>Completed recurring tasks</summary>${taskList(all.filter(t=>t.seriesId&&t.done))}</details>`:'')+section('Project notes',s.notes.filter(n=>n.projectId===id).map(noteRow).join('')||empty('No related notes.'),edit('note','+ Note','',`data-project="${e(id)}" data-area="Work"`))+
 section('Related reading',s.papers.filter(r=>r.projectId===id).map(paperRow).join('')||empty('No linked resources.'),edit('paper','+ Resource','',`data-project="${e(id)}"`));
}
function readingView(s,ui){
 const query=ui.readingQuery.toLowerCase().trim();
 const list=s.papers.filter(p=>(ui.readingFilter==='All'||(ui.readingFilter==='Favorites'?p.favorite:p.status===ui.readingFilter))&&(!query||[p.title,p.authors,p.year,p.type,p.tags,p.doi,p.isbn,p.venue,p.notes,p.takeaways,p.url].join(' ').toLowerCase().includes(query)));
 return hero('Reading','Your library of saved resources')+back('work','Work')+
 `<input type="search" class="search-field" data-input="readingQuery" value="${e(ui.readingQuery)}" placeholder="Search resources" aria-label="Search resources" style="margin-bottom:14px">`+
 seg('readingFilter',[['All'],['To read'],['Reading'],['Finished','Done'],['Favorites','Starred']],ui.readingFilter)+section('Resources',list.map(paperRow).join('')||empty(query?'No matching resources.':'Nothing saved here yet.'),edit('paper','+ Resource'))+
 `<section class="section bibliography"><h2>Bibliography</h2><div class="card action-card"><div class="button-row">${btn('Import .bib','import-bib','','button secondary')}${btn('Export all BibTeX','export-bib','','button secondary')}</div><p class="muted action-help">Bibliography exports are not encrypted.</p><div class="action-divider">${btn('Check for existing duplicates','review-duplicates','','text-button')}</div></div></section>`;
}
function paperView(s,id){
 const p=s.papers.find(x=>x.id===id);if(!p)return hero('Resource unavailable')+back('reading');
 const project=s.projects.find(x=>x.id===p.projectId);
 return hero(p.title,[p.type,p.year,p.venue].filter(Boolean).join(' · '))+back('reading','Research library')+
 `<div class="label-row">${[p.status,p.favorite?'Favorite':'',p.tags].filter(Boolean).map(tag).join('')}${project?nav(e(project.title),'project/'+project.id,'badge'):''}</div>`+
 (p.authors?`<p class="muted">${e(p.authors)}</p>`:'')+
 `<div class="button-row section detail-actions">${edit('paper','Edit resource',p.id,'','button secondary')}${btn(p.favorite?'Remove favorite':'Favorite','favorite-paper',`data-id="${e(p.id)}"`,'button secondary')}${(safeURL(p.url)||normalizeDOI(p.doi))?`<a class="button secondary" href="${e(safeURL(p.url)||doiURL(p.doi))}" target="_blank" rel="noopener noreferrer">Open source ${icon('arrow')}</a>`:''}</div>`+
 (p.doi?section('DOI',`<p class="detail-text">${e(p.doi)}</p>`):'')+(p.isbn?section('ISBN',`<p class="detail-text">${e(p.isbn)}${p.edition?' · '+e(p.edition):''}</p>`):'')+
 section('Key takeaways',p.takeaways?`<p class="detail-text">${e(p.takeaways)}</p>`:empty('Add your own takeaways.',edit('paper','Edit',p.id)))+
 section('Notes',p.notes?`<p class="detail-text">${e(p.notes)}</p>`:empty('No notes yet.',edit('paper','Edit',p.id)))+
 section('Citations',`<div class="card action-card"><p class="muted">Citation key: ${e(citeKey(p))}</p><div class="button-row" style="margin-top:14px">${btn('Copy BibTeX','copy-bib',`data-id="${e(p.id)}"`,'button secondary')}${btn('Copy citation','copy-cite',`data-id="${e(p.id)}"`,'button secondary')}</div><div class="action-divider">${btn('Download .bib','export-bib',`data-id="${e(p.id)}"`,'text-button')}</div></div>`);
}
function noteRow(n){
 return `<div class="list-row"><button class="body" data-nav="note/${e(n.id)}">${n.pinned?icon('pin')+' ':''}${e(n.title||'Untitled note')}<small>${e(n.area||'Personal')}${n.tags?' · '+e(n.tags):''} · ${e(smallDate((n.updated||n.created||'').slice(0,10)))}</small></button>${icon('next')}</div>`;
}
function notesView(s,ui){
 const q=ui.notesQuery.trim().toLowerCase(),list=s.notes.filter(n=>(ui.noteArea==='All'||n.area===ui.noteArea)&&(!q||[n.title,n.body,n.tags].join(' ').toLowerCase().includes(q)));
 return hero('Notes','Ideas, reminders and brain dumps')+`<input type="search" class="search-field" data-input="notesQuery" placeholder="Search notes" aria-label="Search notes" value="${e(ui.notesQuery)}" style="margin-bottom:14px">`+
 seg('noteArea',[['All'],['Personal'],['Work']],ui.noteArea)+section('Pinned',list.filter(n=>n.pinned).map(noteRow).join('')||empty('Pin a note to keep it close.'),edit('note','+ Note','',`data-area="${e(ui.noteArea==='Work'?'Work':'Personal')}"`))+
 section('Recent',list.filter(n=>!n.pinned).slice().sort((a,b)=>String(b.updated).localeCompare(String(a.updated))).map(noteRow).join('')||empty(q?'No matching notes.':'No notes yet.',edit('note','Create a note','',`data-area="${e(ui.noteArea==='Work'?'Work':'Personal')}"`)));
}
function noteView(s,id){
 const n=s.notes.find(n=>n.id===id);if(!n)return hero('Note unavailable')+back('notes');const project=s.projects.find(p=>p.id===n.projectId);
 return hero(n.title||'Untitled note')+back('notes','Notes')+
 `<div class="label-row">${[n.area,n.tags,n.pinned?'Pinned':''].filter(Boolean).map(tag).join('')}${project?nav(e(project.title),'project/'+project.id,'badge'):''}</div><p class="detail-text">${e(n.body)}</p><div class="button-row section detail-actions">${edit('note','Edit note',id,'','button secondary')}${btn(n.pinned?'Unpin':'Pin note','pin-note',`data-id="${e(id)}"`,'button secondary')}</div>`+
 section('Export',`<div class="card action-card"><div class="button-row export-formats">${['txt','md','tex'].map(x=>btn('.'+x,'export-note',`data-id="${e(id)}" data-format="${x}"`,'button secondary')).join('')}</div><p class="muted action-help">Exported notes are not encrypted.</p></div>`);
}
const journalRows=s=>Object.entries(s.days).filter(([date,x])=>hasText(journalText(x))).sort(([a],[b])=>b.localeCompare(a));
function lifeView(s){
 const d=today(),day=s.days[d]||{},entries=journalRows(s);
 return hero('Life','Space for yourself')+checkinCard(s,d)+
 section('Journal',`<div class="card"><p class="muted">${journalText(day)?'Today’s entry saved.':'Reflect on the day whenever you have a moment.'}</p>${edit('journal',journalText(day)?'Edit today’s entry':'Write today’s entry','',`data-date="${d}"`)}</div>`,nav('History','journal'))+
 `<div class="section">${menu('Well-being','Sleep, stress and energy','life','wellbeing')}${menu('Exercise','Movement and training','exercise','exercise')}${menu('Meals','Food and preparations','meal','meals')}${menu('Weekly review','Reflect and prepare','calendar','review')}${menu('Insights','Your patterns over time','chart','insights')}</div>`+
 (entries.length?section('Recent reflections',entries.slice(0,2).map(([date,x])=>`<div class="list-row"><button class="body" data-action="edit" data-type="journal" data-date="${e(date)}">${e(dateLabel(date,{weekday:'long',day:'numeric',month:'long'}))}<small>${e(journalText(x).slice(0,90))}</small></button></div>`).join('')):'');
}
function datePicker(ui,field='logDate',step=1){
 return `<div class="date-input-inline section">${btn(icon('back'),'date-shift',`data-key="${field}" data-step="-${step}" aria-label="${step===7?'Previous week':'Previous day'}"`,'icon-btn')}<input aria-label="Log date" type="date" data-input="${field}" value="${e(ui[field]||today())}">${btn(icon('next'),'date-shift',`data-key="${field}" data-step="${step}" aria-label="${step===7?'Next week':'Next day'}"`,'icon-btn')}</div>`;
}
function journalView(s,ui){
 const entries=journalRows(s);
 return hero('Journal','Personal reflections')+back('life','Life')+datePicker(ui)+btn('Write or edit entry','edit',`data-type="journal" data-date="${ui.logDate}"`,'button full')+
 section('Entries',entries.length?entries.map(([date,x])=>`<div class="list-row"><button class="body" data-action="edit" data-type="journal" data-date="${e(date)}">${e(dateLabel(date,{weekday:'long',day:'numeric',month:'long'}))}<small>${e(journalText(x).slice(0,120))}</small></button>${icon('next')}</div>`).join(''):empty('Your reflections will appear here.'));
}
function wellbeingView(s,ui){
 let d=ui.logDate,x=s.days[d]||{};
 return hero('Well-being')+back('life','Life')+datePicker(ui)+checkinCard(s,d)+
 `<div class="grid-two section">${stat(x.sleepHours!==''&&x.sleepHours!==undefined?sleepLabel(x.sleepHours):'—','Sleep duration')}${stat(x.sleepQuality?x.sleepQuality+'/5':'—','Sleep quality')}</div>`+
 section('Optional comment',x.checkinNote?`<p class="detail-text">${e(x.checkinNote)}</p>`:empty('No comment.'),edit('checkin','Edit','',`data-date="${d}"`))+
 section('Recent check-ins',Object.entries(s.days).filter(([_,v])=>hasCheckin(v)).sort(([a],[b])=>b.localeCompare(a)).slice(0,10).map(([day,v])=>`<div class="list-row"><button class="body" data-action="edit" data-type="checkin" data-date="${e(day)}">${e(smallDate(day))}<small>${e([v.mood,v.energy?'Energy '+v.energy+'/5':'',v.stress?'Stress '+v.stress+'/5':''].filter(Boolean).join(' · '))}</small></button></div>`).join('')||empty('No check-ins yet.'));
}
function exerciseView(s,ui){
 const d=ui.logDate,list=s.exercise.filter(x=>x.date===d),start=weekStart(d),week=s.exercise.filter(x=>x.date>=start&&x.date<=shiftDate(start,6));
 return hero('Exercise','Movement and training')+back('life','Life')+datePicker(ui)+
 `<div class="grid-two section">${stat(week.length,'Sessions selected week')}${stat(week.reduce((a,b)=>a+Number(b.duration||0),0)+'m','Time selected week')}</div>`+
 section('Activity',list.map(x=>`<div class="list-row"><button class="body" data-action="edit" data-type="exercise" data-id="${e(x.id)}">${e(x.activity)}<small>${e(x.duration)} min${x.intensity?' · '+e(x.intensity):''}</small></button></div>`).join('')||empty('No exercise logged for this day.'),edit('exercise','+ Activity','',`data-date="${d}"`))+
 section('Recent history',s.exercise.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10).map(x=>`<div class="list-row"><button class="body" data-action="edit" data-type="exercise" data-id="${e(x.id)}">${e(x.activity)}<small>${e(smallDate(x.date))} · ${e(x.duration)} min</small></button></div>`).join('')||empty('No sessions yet.'));
}
function mealsView(s,ui){
 const d=ui.logDate,list=s.meals.filter(x=>x.date===d);
 return hero('Meals')+back('life','Life')+datePicker(ui)+['Breakfast','Lunch','Dinner','Snack'].map(m=>section(m,list.filter(x=>x.type===m).map(x=>`<div class="card"><button class="body" data-action="edit" data-type="meal" data-id="${e(x.id)}" style="text-align:left;padding:0;width:100%"><p class="detail-text">${e(x.food)}</p>${x.notes?`<small>${e(x.notes)}</small>`:''}</button></div>`).join('')||empty('Not logged.'),edit('meal','+ Add','',`data-date="${d}" data-meal="${m}"`))).join('')+nav('Tomorrow’s meal prep','plan/tomorrow','button secondary full');
}
function reviewView(s,ui){
 const start=weekStart(ui.logDate),end=shiftDate(start,6),r=s.reviews[start]||{},done=s.tasks.filter(t=>t.done&&t.completedAt?.slice(0,10)>=start&&t.completedAt?.slice(0,10)<=end).length,m=s.exercise.filter(x=>x.date>=start&&x.date<=end).length;
 return hero('Weekly review',smallDate(start)+' – '+smallDate(end))+back('life','Life')+datePicker(ui,'logDate',7)+
 `<div class="grid-two section">${stat(done,'Tasks completed')}${stat(m,'Exercise sessions')}</div>`+
 section('Weekly notes',reviewText(r)?`<div class="card"><p class="detail-text">${e(reviewText(r))}</p></div>`:empty('No weekly notes yet.'),edit('review',reviewText(r)?'Edit':'Write','',`data-date="${start}"`));
}
function chart(days,range){
 if(days.length>60){const buckets=[];for(let i=0;i<days.length;i+=7){const group=days.slice(i,i+7);const avg=k=>{const values=group.map(x=>x[1][k]).filter(x=>x!==''&&x!=null&&Number(x)>=1&&Number(x)<=5).map(Number);return values.length?values.reduce((a,b)=>a+b,0)/values.length:''};buckets.push([group[0][0],{energy:avg('energy'),stress:avg('stress')}])}days=buckets}
 const W=320,H=144,dx=(W-32)/Math.max(1,days.length-1);
 const val=(v)=>Number.isFinite(Number(v))&&v!==''&&v!=null&&Number(v)>=1&&Number(v)<=5;
 const path=key=>{let out=[],seg=[];days.forEach(([date,v],i)=>{const a=v?.[key];if(val(a)){seg.push([22+i*dx,10+(5-Number(a))*26]);}else if(seg.length){out.push(seg);seg=[]}});if(seg.length)out.push(seg);return out.map(p=>`<polyline points="${p.map(x=>x.join(',')).join(' ')}" class="data-line ${key==='stress'?'second':''}"/>${p.map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="2.5" class="point ${key==='stress'?'second':''}"/>`).join('')}`).join('')};
 return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Energy and stress trends over ${range} days">${[5,4,3,2,1].map((n,i)=>`<text x="5" y="${14+i*26}">${n}</text><line class="grid" x1="22" y1="${10+i*26}" x2="310" y2="${10+i*26}"/>`).join('')}${path('energy')}${path('stress')}<text x="22" y="137">${e(smallDate(days[0][0]))}</text><text x="310" y="137" text-anchor="end">${e(smallDate(days.at(-1)[0]))}</text></svg>`;
}
function insightsView(s,ui){
 const num=Number(ui.insightRange),d=today(),start=shiftDate(d,-num+1),days=Array.from({length:num},(_,i)=>{const k=shiftDate(start,i);return [k,s.days[k]||{}]});const mean=k=>{const a=days.map(([_,x])=>x[k]).filter(v=>v!==''&&v!=null&&Number.isFinite(Number(v))).map(Number);return a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):'—'};
 const logged=days.filter(([_,x])=>x.energy||x.stress).length;
 return hero('Insights','Your patterns over time')+back('life','Life')+
 seg('insightRange',[['7','7 days'],['30','30 days'],['365','365 days']],ui.insightRange)+
 `<div class="card section"><h2>Energy & stress</h2>${logged?chart(days,num):empty('Record check-ins to see your trends. Missing days remain blank.')}${logged?`<p class="muted"><span class="accent">━ Energy</span> · <span class="stress-legend">┄ Stress</span>${num>60?' · Weekly averages':''}</p>`:''}</div>`+
 `<div class="grid-two section">${stat(mean('sleepHours'),'Average sleep (hours)')}${stat(mean('energy'),'Average energy / 5')}${stat(s.exercise.filter(x=>x.date>=start&&x.date<=d).length,'Exercise sessions')}${stat(s.tasks.filter(x=>x.done&&x.completedAt?.slice(0,10)>=start&&x.completedAt?.slice(0,10)<=d).length,'Tasks completed')}</div><p class="muted">These are descriptive summaries of your entries, not medical assessments or productivity scores.</p>`;
}
function focusView(s,ui){
 const value=ui.focusRemaining;const time=String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
 return hero('Focus','One thing at a time')+back('work','Work')+seg('focusMinutes',[['25','25 min'],['50','50 min'],['15','15 min']],String(ui.focusMinutes))+
 `<div class="form-group"><label for="focus-custom">Custom duration (minutes)</label><input id="focus-custom" data-input="focusCustom" type="number" min="1" max="180" step="1" value="${e(ui.focusMinutes)}" ${ui.focusRunning?'disabled':''}></div><div class="timer"><div><strong id="timer-display">${time}</strong><small id="timer-status">${ui.focusRunning?'In progress':value===0?'Complete':'Ready'}</small></div></div><div class="form-group"><label for="focus-task">Current task (optional)</label><select id="focus-task" data-input="focusTask"><option value="">No task</option>${ui.focusTask&&!s.tasks.some(t=>t.id===ui.focusTask)?`<option value="${e(ui.focusTask)}" selected>${e(ui.focusTaskTitle||'Previously selected task')}</option>`:''}${s.tasks.filter(t=>!t.done||t.id===ui.focusTask).map(t=>`<option value="${e(t.id)}" ${ui.focusTask===t.id?'selected':''}>${e(t.title)}</option>`).join('')}</select></div><div class="button-row">${btn(ui.focusRunning?'Pause':value===0?'Start again':'Start','focus-toggle','','button')}${btn('Reset','focus-reset','','button secondary')}</div><p class="muted section">The timer continues while locked. Completion is recorded when the app resumes; background alerts are not guaranteed.</p>`+section('History',s.focus.length?s.focus.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(f=>`<div class="list-row"><div class="body">${e(f.minutes)} min<small>${e(smallDate(f.date))} · ${e(f.taskTitle||s.tasks.find(t=>t.id===f.taskId)?.title||'Focus session')}</small></div>${btn(icon('trash'),'delete-focus',`data-id="${e(f.id)}" aria-label="Delete focus session"`,'icon-btn')}</div>`).join(''):empty('No completed sessions.'));
}
function searchView(s,ui){
 const q=ui.searchQuery.toLowerCase().trim();
 const match=(v,fields)=>q&&fields.map(k=>String(v[k]??'')).join(' ').toLowerCase().includes(q);
 const item=(title,kind,type,id,date)=>({title,kind,type,id,date});
 const results=[...s.tasks.filter(t=>match(t,['title','area','priority','description','date'])||t.subtasks?.some(x=>match(x,['title']))).map(t=>item(t.title,'Task','task',t.id)),
 ...s.events.filter(t=>match(t,['title','notes','date','area'])).map(t=>item(t.title,'Event','event',t.id,t.date)),
 ...s.projects.filter(t=>match(t,['title','objectives','deadline','status'])).map(t=>({title:t.title,kind:'Project',route:'project/'+t.id})),
 ...s.papers.filter(t=>match(t,['title','authors','year','venue','doi','isbn','url','tags','takeaways','notes','status'])).map(t=>({title:t.title,kind:'Resource',route:'paper/'+t.id})),
 ...s.notes.filter(t=>match(t,['title','body','tags','area'])).map(t=>({title:t.title,kind:'Note',route:'note/'+t.id})),
 ...Object.entries(s.days).flatMap(([d,x])=>[...(match({text:journalText(x),date:d},['text','date'])&&journalText(x)?[item(journalText(x).slice(0,100),'Journal','journal','',d)]:[]),...(hasCheckin(x)&&match({...x,date:d},['date','mood','energy','stress','sleepHours','sleepQuality','checkinNote'])?[item(x.checkinNote||x.mood||dateLabel(d),'Check-in','checkin','',d)]:[])]),
 ...Object.entries(s.prep).flatMap(([d,list])=>list.filter(x=>match({...x,date:d},['title','category','date'])).map(x=>item(x.title,'Preparation','prep',x.id,d))),
 ...s.exercise.filter(x=>match(x,['activity','notes','date','intensity'])).map(x=>item(x.activity,'Exercise','exercise',x.id,x.date)),
 ...s.meals.filter(x=>match(x,['food','type','notes','date'])).map(x=>item(x.food,'Meal','meal',x.id,x.date)),
 ...s.focus.filter(x=>match({...x,title:x.taskTitle||s.tasks.find(t=>t.id===x.taskId)?.title},['title','date','minutes'])).map(x=>({title:x.taskTitle||'Focus session',kind:'Focus',route:'focus'})),
 ...Object.entries(s.reviews).filter(([d,x])=>match({text:reviewText(x),date:d},['text','date'])).map(([d,x])=>item(reviewText(x).slice(0,100),'Review','review','',d))];
 return hero('Search')+`<input class="search-field" type="search" data-input="searchQuery" placeholder="Find anything…" aria-label="Search LOCUS" value="${e(ui.searchQuery)}" autofocus><div class="search-results">${q?results.length?results.map(r=>`<div class="list-row"><button class="body" ${r.route?`data-nav="${e(r.route)}"`:`data-action="edit" data-type="${r.type}" data-id="${e(r.id)}" data-date="${e(r.date||today())}"`}>${e(r.title)}<small>${r.kind}</small></button>${icon('next')}</div>`).join(''):empty('No matches found.'):empty('Search tasks, events, projects, research, notes and daily logs.')}</div>`;
}
export const dedication=()=>`<div class="dedication" lang="mk"><p>За моето цуци буци.</p><p>Помалку стрес, повеќе организација.</p><p>Со многу љубов,<br>Нина</p></div>`;
function privacyView(s,ui){
 return hero('Privacy & security')+back('settings','Settings')+
 section('Planner protection',`<div class="card"><p class="status"><span class="accent">●</span> Local encryption enabled</p><p class="muted">Your saved planner is encrypted using your passphrase. No account or cloud sync. Locking removes the open planner from view and drops its active encryption key.</p><p class="status">Storage: ${e(ui.storageMode)}</p><div class="settings-option"><label for="auto-lock">Lock after inactivity</label><select id="auto-lock" data-input="autoLock">${[1,5,15,30].map(n=>`<option value="${n}" ${s.settings.autoLock===n?'selected':''}>${n} min</option>`).join('')}</select></div><div class="button-row" style="margin-top:15px">${btn('Lock now','lock','','button')}${btn('Change passphrase','change-pass','','button secondary')}</div><p class="status">Unsaved form drafts are discarded when the planner automatically locks. Save before leaving the app.</p></div>`)+
 section('Backup & restore',`<div class="card"><p class="muted">Backups are encrypted with a passphrase you choose. You will need it to restore the file. Older unencrypted JSON backups can also be imported.</p><div class="button-row" style="margin-top:15px">${btn('Export encrypted backup','backup','','button')}${btn('Restore backup','restore','','button secondary')}</div>${ui.lastBackup?`<p class="status">Last export this session: ${e(ui.lastBackup)}</p>`:''}</div>`)+
 section('Privacy information',`<div class="card"><p class="muted">Optional DOI lookup sends the public DOI to Crossref. Opening links visits third-party sites. Clipboard, BibTeX, and note exports are not encrypted. Android sharing is for public resources only. Encryption cannot protect an unlocked planner, a compromised device, or code changes from an untrusted host. Do not store confidential employer information. There is no password recovery.</p></div>`)+
 section('Delete local data',`<div class="card"><p class="muted">Remove all planner entries and settings from this browser. This cannot be undone without a backup.</p>${btn('Delete all data','clear-data','','button danger full')}</div>`);
}
function settingsView(s,ui){
 const dash=s.settings.dashboard;
 return hero('Settings')+
 section('Appearance',`<div class="card"><button class="settings-option" data-action="theme" data-value="navy"><span class="theme-swatch">L</span><span class="body">Nordic Navy</span>${s.settings.theme==='navy'?icon('check'):''}</button><button class="settings-option" data-action="theme" data-value="red"><span class="theme-swatch red">L</span><span class="body">Midnight Red</span>${s.settings.theme==='red'?icon('check'):''}</button><div class="settings-option"><span class="body">Text size</span>${btn(s.settings.size==='large'?'Large':'Standard','text-size','','chip')}</div><label class="settings-option"><span class="body">Reduce motion</span><input type="checkbox" data-setting="reduceMotion" ${s.settings.reduceMotion?'checked':''}></label></div>`)+
 section('Today dashboard',`<div class="card">${Object.entries({checkin:'Daily check-in',meals:'Meal logging',exercise:'Exercise logging',tomorrow:'Tomorrow preview'}).map(([k,v])=>`<label class="settings-option"><span class="body">${v}</span><input type="checkbox" data-dashboard="${k}" ${dash[k]?'checked':''}></label>`).join('')}<label class="settings-option"><span class="body">Low-energy mode</span><input type="checkbox" data-setting="lowEnergy" ${s.settings.lowEnergy?'checked':''}></label></div>`)+
 section('Privacy & security',`<div class="card"><p class="muted">Local encryption, automatic lock, encrypted backups and data deletion.</p>${nav('Manage privacy & security','privacy','button secondary full')}</div>`)+
 section('Try LOCUS B.',`<div class="card"><p class="muted">Optional fictional data for previewing the app. Available only when the planner has no entries.</p>${btn('Load example data','demo','','button secondary full')}</div>`)+
 section('Installation',`<div class="card"><p class="muted">Use Chrome’s Install app option on Android when available. Install first to enable the supported Android share target. Keep regular backups.</p>${btn('Install LOCUS B.','install','','text-button')}</div>`)+
 section('About LOCUS B.',`<div class="card about-card"><div class="about-wordmark">LOCUS <span>B.</span></div>${dedication()}<p class="status">Version 2.2.3</p></div>`);
}
export function renderView(s,ui,route){
 const [name,sub,id]=route.split('/');
 switch(name){
 case 'today':return todayView(s);
 case 'plan':return planView(s,ui,sub||'calendar');
 case 'work':return workView(s,ui);
 case 'projects':return projectsView(s);
 case 'project':return projectView(s,sub);
 case 'reading':return readingView(s,ui);
 case 'paper':return paperView(s,sub);
 case 'notes':return notesView(s,ui);
 case 'note':return noteView(s,sub);
 case 'life':return lifeView(s);
 case 'journal':return journalView(s,ui);
 case 'wellbeing':return wellbeingView(s,ui);
 case 'exercise':return exerciseView(s,ui);
 case 'meals':return mealsView(s,ui);
 case 'review':return reviewView(s,ui);
 case 'insights':return insightsView(s,ui);
 case 'focus':return focusView(s,ui);
 case 'settings':return settingsView(s,ui);
 case 'privacy':return privacyView(s,ui);
 case 'search':return searchView(s,ui);
 default:return todayView(s);
 }
}
