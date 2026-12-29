// BibTeX literal parser with concatenation, standard month macros and explicit import diagnostics.
// No evaluation of TeX or other code. Preserve original literal fields for round-trip.
export function parseBibtexDetailed(source){
 const text=String(source),records=[],warnings=[],macros=new Map(Object.entries({jan:'January',feb:'February',mar:'March',apr:'April',may:'May',jun:'June',jul:'July',aug:'August',sep:'September',oct:'October',nov:'November',dec:'December'}));
 let i=0;
 const ws=()=>{while(i<text.length){if(/\s/.test(text[i]))i++;else if(text[i]==='%'){while(i<text.length&&text[i]!=='\n')i++}else break}};
 const word=()=>{const start=i;while(i<text.length&&/[A-Za-z0-9_:.+/-]/.test(text[i]))i++;return text.slice(start,i)};
 const value=()=>{
  ws();let out='';
  for(;;){ws();const c=text[i];
   if(c==='{'||c==='"'){
    i++;let depth=c==='{'?1:0,closed=false;
    while(i<text.length){const a=text[i++];if(a==='\\'&&i<text.length){out+=a+text[i++];continue}
     if(a==='{' )depth++;
     if(a==='}'){depth--;if(c==='{'&&depth===0){closed=true;break}}
     if(a==='"'&&c==='"'&&depth===0){closed=true;break}
     out+=a;
    }
    if(!closed)throw Error('Unclosed field');
   }else{const token=word();if(!token)throw Error('Expected a field value');if(/^\d+$/.test(token))out+=token;else if(macros.has(token.toLowerCase()))out+=macros.get(token.toLowerCase());else{out+=token;warnings.push('Unresolved macro: '+token)}}
   ws();if(text[i]!=='#')break;i++;
  }return out.trim();
 };
 while(i<text.length){
  ws();if(text[i]!=='@'){i++;continue}i++;const type=word().toLowerCase();ws();
  if(!['{','('].includes(text[i])){warnings.push('Malformed entry type '+type);continue}
  const close=text[i++]==='{'?'}':')';ws();
  if(type==='comment'||type==='preamble'){let depth=0;while(i<text.length){const c=text[i++];if(c==='{'||c==='(')depth++;if(c===close&&depth===0)break;if(c==='}'||c===')')depth--}continue}
  if(type==='string'){try{const key=word().toLowerCase();ws();if(text[i++]!=='=')throw Error('Missing =');macros.set(key,value());ws();if(text[i]===close)i++;else throw Error('Missing closing delimiter')}catch(err){warnings.push('Invalid string macro: '+err.message)}continue}
  let key='';while(i<text.length&&text[i]!==','&&text[i]!==close&&text[i]!=='@')key+=text[i++];key=key.trim();
  if(text[i]!==','){warnings.push('Missing fields: '+key);if(text[i]===close)i++;continue}i++;
  const fields=Object.create(null);let bad=false,closed=false;
  try{while(i<text.length){ws();if(text[i]===close){i++;closed=true;break}if(text[i]===','){i++;continue}
   const k=word().toLowerCase();if(!k||! /^[a-z][a-z0-9_-]*$/.test(k))throw Error('Invalid field name');ws();if(text[i++]!=='=')throw Error('Expected =');fields[k]=value();ws();if(text[i]!==','&&text[i]!==close)throw Error('Missing field separator');
  }}catch(err){bad=true;warnings.push((key||type)+': '+err.message)}
  if(!closed&&!bad){bad=true;warnings.push((key||type)+': incomplete record')}
  if(bad){while(i<text.length&&text[i]!=='@')i++;continue}
  if(!fields.title){warnings.push((key||type)+': no title, skipped');continue}
  const supported=['article','inproceedings','book','misc','phdthesis','mastersthesis','techreport','incollection','inbook','booklet','manual','proceedings','unpublished','online'];
  if(!supported.includes(type))warnings.push((key||type)+': unsupported entry type; exported as misc');
  records.push({title:fields.title,authors:fields.author||'',year:fields.year||'',doi:fields.doi||'',url:fields.url||'',isbn:fields.isbn||'',edition:fields.edition||'',venue:fields.journal||fields.booktitle||fields.publisher||fields.school||fields.institution||fields.howpublished||'',bibFields:fields,bibType:supported.includes(type)?type:'misc',volume:fields.volume||'',issue:fields.number||'',pages:fields.pages||'',type:['book','inbook','booklet'].includes(type)?'Book':['article','inproceedings','phdthesis','mastersthesis','techreport'].includes(type)?'Paper':'Other',status:'To read',citationKey:key,notes:'',takeaways:'',tags:'',favorite:false,projectId:''});
 }
 return {records,warnings};
}
export const parseBibtex=text=>parseBibtexDetailed(text).records;
