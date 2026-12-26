import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,normalizeState,normalizeTaskSeries,saveTaskRecord,toggleTaskOccurrence,stopTaskSeries,deleteTaskOccurrence,deleteTaskSeries,seriesMembers,repeatsTask,pendingTasksOn,MOODS,localDate,shiftDate,weekStart,journalText,reviewText} from '../js/data.js';
import {renderView} from '../js/views.js';
import {getForm} from '../js/forms.js';
const date='2027-01-05',t=(id,extra={})=>({id,title:'Read',repeat:'Daily',date,done:false,...extra});
const finish=(tasks,key)=>toggleTaskOccurrence(tasks,key,true,date,'2027-01-05T12:00:00Z');
const reopen=(tasks,key)=>toggleTaskOccurrence(tasks,key,false,date,'2027-01-05T12:00:00Z');

test('legacy recurring chains have stable IDs; unrelated tasks with identical titles stay separate',()=>{
 const tasks=normalizeTaskSeries([t('root',{done:true}),t('next',{spawnedFrom:'root',date:'2027-01-06',done:true}),t('third',{spawnedFrom:'next',date:'2027-01-07'}),t('other')]);
 assert.equal(tasks.find(x=>x.id==='third').seriesId,'root');
 assert.equal(tasks.find(x=>x.id==='other').seriesId,'other');
 const stopped=stopTaskSeries(tasks,'third');
 assert.deepEqual(stopped.map(x=>x.id),['root','next','other']);
 assert.ok(stopped.filter(x=>x.seriesId==='root').every(x=>x.done&&x.seriesStopped));
 assert.ok(!stopped.find(x=>x.id==='other').seriesStopped);
 const rechecked=finish(reopen(stopped,'root'),'root');
 assert.equal(rechecked.length,3,'stopped historic occurrence must not restart the series');
 assert.deepEqual(deleteTaskSeries(rechecked,'root').map(x=>x.id),['other']);
});
test('skip a pending occurrence, delete one from history, and never revive a deleted series',()=>{
 let tasks=saveTaskRecord([],t('a'));
 tasks=finish(tasks,'a');
 const next=tasks.find(x=>!x.done);
 assert.equal(next.date,'2027-01-06');
 tasks=deleteTaskOccurrence(tasks,next.id);
 const afterSkip=tasks.find(x=>!x.done);
 assert.equal(afterSkip.date,'2027-01-07');
 assert.equal(afterSkip.seriesId,'a');
 tasks=deleteTaskOccurrence(tasks,'a');
 assert.equal(tasks.length,1);
 assert.equal(tasks[0].seriesId,'a');
 tasks=deleteTaskSeries(tasks,afterSkip.id);
 assert.deepEqual(tasks,[]);
});
test('undo, rapid completion and reopened history do not create duplicate future occurrences',()=>{
 let tasks=saveTaskRecord([],t('a'));
 tasks=finish(tasks,'a');
 assert.equal(finish(tasks,'a').length,2);
 tasks=reopen(tasks,'a');
 assert.equal(tasks.length,1);
 tasks=finish(tasks,'a');
 const second=tasks.find(x=>!x.done);
 tasks=finish(tasks,second.id);
 tasks=reopen(tasks,'a');
 assert.equal(tasks.length,3,'the already completed child is retained');
 tasks=finish(tasks,'a');
 assert.equal(tasks.filter(x=>!x.done).length,1);
 assert.equal(tasks.find(x=>!x.done).date,'2027-01-07');
});
test('turning Repeat to None ends the active series while retaining the edited task and history',()=>{
 let tasks=finish(saveTaskRecord([],t('a')),'a');
 const current=tasks.find(x=>!x.done);
 tasks=saveTaskRecord(tasks,{...current,repeat:'None'});
 assert.equal(tasks.length,2);
 assert.equal(tasks.find(x=>x.id===current.id).repeat,'None');
 assert.ok(tasks.every(x=>x.seriesStopped));
 tasks=finish(tasks,current.id);
 assert.equal(tasks.length,2);
});
test('month and week calendar dots match pending tasks and events, not completed tasks',()=>{
 const s=emptyState();s.tasks=[t('done',{done:true,title:'Completed test'})];
 const u={calendarDate:date,calendarMode:'Month',taskArea:'All'};
 const dot=(html)=>html.match(/class="day-cell[^"]*"[^>]*data-date="2027-01-05"[^>]*>.*?<i class="([^"]*)"/)?.[1];
 for(const mode of ['Month','Week']){
  u.calendarMode=mode;
  let html=renderView(s,u,'plan/calendar');
  assert.equal(dot(html),'dot blank');assert.match(html,/No appointments or unfinished tasks/);
  assert.ok(!html.includes('Completed test'));
  s.tasks.push(t('pending',{title:'Pending test'}));html=renderView(s,u,'plan/calendar');
  assert.equal(dot(html),'dot ');assert.match(html,/Pending test/);s.tasks.pop();
  s.events.push({id:'event',title:'Appointment',date,allDay:true,repeat:'None'});html=renderView(s,u,'plan/calendar');
  assert.equal(dot(html),'dot ');assert.match(html,/Appointment/);s.events.pop();
 }
});
test('new and old mood details agree, and historical Good is preserved',()=>{
 const s=emptyState(),d=localDate();s.days[d]={mood:'Good'};
 const f=getForm(s,'checkin',{date:d}).html,html=renderView(s,{calendarDate:d},'today');
 for(const mood of MOODS){assert.ok(f.includes('value="'+mood+'"'));assert.ok(html.includes('data-mood="'+mood+'"'))}
 assert.match(f,/value="Good" selected/);assert.match(html,/data-mood="Good"[^>]+aria-pressed="true"/);
});
test('journal and review consolidate old prompts without losing existing text or check-ins',()=>{
 const s=emptyState(),d=localDate(),w=weekStart(d);
 s.days[d]={journal:'Original diary',wentWell:'Old positive',difficult:'Old challenge',remember:'Old thought',mood:'Calm'};
 s.reviews[w]={wentWell:'Week positive',difficult:'Week challenge',intention:'Next week'};
 const n=normalizeState(s);
 for(const text of ['Original diary','Old positive','Old challenge','Old thought'])assert.ok(n.days[d].journal.includes(text));
 assert.equal(n.days[d].mood,'Calm');assert.equal('wentWell' in n.days[d],false);
 for(const text of ['Week positive','Week challenge','Next week'])assert.ok(n.reviews[w].reflection.includes(text));
 assert.deepEqual(normalizeState(n),n,'migration is idempotent');
 const j=getForm(n,'journal',{date:d}).html,r=getForm(n,'review',{date:w}).html;
 assert.equal((j.match(/<textarea/g)||[]).length,1);assert.equal((r.match(/<textarea/g)||[]).length,1);
 assert.ok(!j.includes('name="wentWell"'));assert.ok(!r.includes('name="intention"'));
 assert.match(j,/Old thought/);assert.match(r,/Week positive/);
 const review=renderView(n,{logDate:w},'review');
 assert.match(review,/Weekly notes/);assert.ok(!review.includes('<h2>What went well?'));assert.match(review,/Previous week/);
});
