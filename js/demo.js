import {emptyState,localDate,shiftDate,id,weekStart,normalizeState} from './data.js?v=2.2.0';
export function sampleState(settings){
 const s=emptyState();s.settings={...s.settings,...settings};const d=localDate(),tomorrow=shiftDate(d,1),yesterday=shiftDate(d,-1),p=id();
 const t=(title,area,date,priority='Normal',projectId='',done=false)=>({id:id(),title,area,date,time:'',priority,projectId,done,repeat:'None',description:'',subtasks:[],created:d,updated:d,completedAt:done?d:''});
 s.projects=[{id:p,title:'Model evaluation',objectives:'Review results and identify the next steps.',deadline:shiftDate(d,7),status:'Active',updated:d}];
 s.tasks=[t('Review experiment results','Work',d,'High',p),t('Prepare tomorrow’s lunch','Personal',d,'High'),t('Prepare meeting notes','Work',tomorrow,'Normal',p),t('Book train ticket','Personal',d,'Normal','',true),t('Organize reading notes','Personal','')];
 const event=(title,date,start,end,area)=>({id:id(),title,date,start,end,area,repeat:'None',allDay:false,notes:'',updated:d});
 s.events=[event('Team meeting',d,'09:00','09:30','Work'),event('Lunch',d,'12:30','13:00','Personal'),event('Gym',d,'18:00','19:00','Personal'),event('Research meeting',tomorrow,'09:00','09:30','Work')];
 s.notes=[{id:id(),title:'Ideas for future projects',body:'Compare approaches to evaluation. Keep a list of useful references and questions.',area:'Work',projectId:p,tags:'Research',pinned:true,created:d,updated:d},{id:id(),title:'Things to remember',body:'Take time to switch off.',area:'Personal',projectId:'',tags:'',pinned:false,created:d,updated:d}];
 s.papers=[{id:id(),title:'Research paper — example',type:'Paper',authors:'',year:'',venue:'',doi:'',url:'',status:'Reading',tags:'Evaluation',favorite:false,projectId:p,takeaways:'Illustrative entry only. Replace with a real paper.',notes:'',created:d,updated:d}];
 s.days[d]={mood:'Focused',energy:'4',stress:'2',sleepHours:'7.5',sleepQuality:'4',checkinNote:'',journal:'A productive morning. Made time for a break.'};
 s.days[yesterday]={mood:'Calm',energy:'3',stress:'2',sleepHours:'8',sleepQuality:'4',journal:'A quiet day.'};
 s.exercise=[{id:id(),date:d,activity:'Strength training',duration:45,intensity:'Moderate',notes:''}];
 s.meals=[{id:id(),date:d,type:'Breakfast',food:'Yogurt, fruit and oats',notes:''},{id:id(),date:d,type:'Lunch',food:'Rice, vegetables and chicken',notes:''}];
 s.prep[tomorrow]=[{id:id(),title:'Pack lunch',category:'Meal prep',done:false},{id:id(),title:'Check tomorrow’s appointments',category:'Preparation',done:false}];
 return normalizeState(s);
}
