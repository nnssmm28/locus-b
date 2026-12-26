// Small BibTeX importer for ordinary literal fields. Does not expand @string macros.
export function parseBibtex(text){
 const records=[];let i=0;
 const skip=()=>{while(i<text.length&&/\s|,/.test(text[i]))i++};
 const readValue=()=>{
  skip();let out='';
  if(text[i]==='{'){i++;let n=1;while(i<text.length&&n){let c=text[i++];if(c==='\\'&&i<text.length){out+=c+text[i++];continue}if(c==='{')n++;if(c==='}')n--;if(n)out+=c;}return out.trim()}
  if(text[i]==='"'){i++;while(i<text.length&&text[i]!=='"'){let c=text[i++];if(c==='\\'&&i<text.length)out+=c+text[i++];else out+=c;}i++;return out.trim()}
  while(i<text.length&&!/[},)]/.test(text[i]))out+=text[i++];return out.trim();
 };
 while(i<text.length){
  if(text[i]!=='@'){i++;continue}i++;let t='';while(i<text.length&&/[a-z]/i.test(text[i]))t+=text[i++];skip();
  if(!['{','('].includes(text[i]))continue;const close=text[i++]==='{'?'}':')';let key='';while(i<text.length&&text[i]!==','&&text[i]!==close)key+=text[i++];
  if(text[i]===close){i++;continue;}i++;
  const fields={};
  while(i<text.length&&text[i]!==close){skip();if(text[i]===close)break;let k='';while(i<text.length&&/[A-Za-z0-9_-]/.test(text[i]))k+=text[i++];skip();if(text[i]!=='='){if(text[i]===close)break;i++;continue;}i++;fields[k.toLowerCase()]=readValue();skip()}
  if(text[i]===close)i++;
  if(!['comment','string','preamble'].includes(t.toLowerCase())&&fields.title)records.push({title:fields.title,authors:fields.author||'',year:fields.year||'',doi:fields.doi||'',url:fields.url||'',venue:fields.journal||fields.booktitle||fields.publisher||'',bibType:['article','inproceedings','book','misc'].includes(t.toLowerCase())?t.toLowerCase():'auto',volume:fields.volume||'',issue:fields.number||'',pages:fields.pages||'',type:t.toLowerCase()==='book'?'Book':t.toLowerCase()==='article'||t.toLowerCase()==='inproceedings'?'Paper':'Other',status:'To read',citationKey:key.trim(),notes:'',takeaways:'',tags:'',favorite:false,projectId:''});
 }
 return records;
}
