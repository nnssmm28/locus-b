import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,normalizeState,localDate,shiftDate,load,setupVault,save,lockVault,unlockVault,changePassphrase,clearVault} from '../js/data.js';
import {isVault,seal,openVault,createContext,validatePassphrase} from '../js/vault.js';

test('migrates legacy state, encrypts saves, locks, unlocks, changes password and deletes data',async()=>{
 const store=new Map(),key='locus-state-v1';
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const old=emptyState(),date=localDate();
 old.tasks.push({id:'one',title:'Private task title',date,done:false,repeat:'Daily'});
 store.set(key,JSON.stringify(old));
 try{
  assert.equal(await load(),'legacy');
  let s=await setupVault('test phrase very long');
  assert.deepEqual(s,normalizeState(old));
  const original=JSON.parse(store.get(key));
  assert.ok(isVault(original));assert.ok(!store.get(key).includes('Private task title'));
  s.tasks[0].done=true;s.tasks.push({...s.tasks[0],id:'two',date:shiftDate(date,1),done:false});
  s.settings.theme='red';await save(s);
  const second=JSON.parse(store.get(key));
  assert.notEqual(second.iv,original.iv);
  assert.equal(second.salt,original.salt);
  await lockVault();
  await assert.rejects(save(s),/locked/);
  await assert.rejects(unlockVault('wrong password'),/Incorrect/);
  assert.deepEqual(await unlockVault('test phrase very long'),s);
  await changePassphrase(s,'test phrase very long','different strong phrase');
  await lockVault();
  await assert.rejects(unlockVault('test phrase very long'));
  assert.equal((await unlockVault('different strong phrase')).settings.theme,'red');
  await clearVault();assert.equal(store.has(key),false);assert.equal(await load(),'new');
 }finally{delete globalThis.localStorage}
});
test('independent encrypted backup uses fresh salt and authenticates all ciphertext',async()=>{
 const s=emptyState();s.notes.push({id:'note',title:'private journal',body:'secret'});
 const ctx=await createContext('different backup phrase'),backup=await seal(s,ctx);
 assert.ok(!JSON.stringify(backup).includes('secret'));
 assert.deepEqual((await openVault(backup,'different backup phrase')).state,s);
 const bad={...backup,ciphertext:(backup.ciphertext[0]==='A'?'B':'A')+backup.ciphertext.slice(1)};
 await assert.rejects(openVault(bad,'different backup phrase'),/Incorrect/);
 await assert.rejects(openVault({...backup,iterations:1},'different backup phrase'),/Unsupported/);
 assert.throws(()=>validatePassphrase('short','short'));
 assert.throws(()=>validatePassphrase('some sufficiently long phrase','wrong'));
});
