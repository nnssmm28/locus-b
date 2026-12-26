import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,load,setupVault,save,lockVault,unlockVault,clearVault} from '../js/data.js';
test('transactional storage migration and encrypted save paths',async()=>{
 let value=emptyState(),fallback=null;
 value.notes.push({id:'testnote',title:'Previously plaintext',body:'private content'});
 function transaction(name,mode){
  const tx={oncomplete:null,onabort:null,error:null,aborted:false,abort(){this.aborted=true;queueMicrotask(()=>this.onabort?.())}};
  const done=()=>queueMicrotask(()=>{if(!tx.aborted)tx.oncomplete?.()});
  const os={get(){const r={result:undefined};queueMicrotask(()=>{r.result=value===null?undefined:structuredClone(value);r.onsuccess?.();if(mode==='readonly')done()});return r},put(v){value=structuredClone(v);done()},delete(){value=null;done()}};
  tx.objectStore=()=>os;return tx;
 }
 globalThis.indexedDB={open(){const r={result:{transaction,close(){}}};queueMicrotask(()=>r.onsuccess?.());return r}};
 globalThis.localStorage={getItem:()=>fallback,setItem:(_,s)=>{fallback=s},removeItem:()=>{fallback=null}};
 try{
  assert.equal(await load(),'legacy');
  const s=await setupVault('indexed db test phrase');
  assert.equal(value.format,'locus-b-vault');assert.ok(!JSON.stringify(value).includes('Previously plaintext'));assert.equal(fallback,null);
  s.notes[0].body='new private content';await save(s);await lockVault();
  assert.equal((await unlockVault('indexed db test phrase')).notes[0].body,'new private content');
  await clearVault();assert.equal(value,null);
 }finally{delete globalThis.localStorage;delete globalThis.indexedDB}
});
