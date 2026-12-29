// Local encryption. No password, key or plaintext is written to storage.
export const MAX_CIPHERTEXT=40*1024*1024;
export const MAX_BACKUP_FILE=MAX_CIPHERTEXT+4096;
const FORMAT='locus-b-vault', VERSION=1, ITERATIONS=600000;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const cryptoAPI=()=>{if(!globalThis.crypto?.subtle)throw new Error('Encryption requires HTTPS or localhost.');return globalThis.crypto};
export const encryptionAvailable=()=>Boolean(globalThis.crypto?.subtle);
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const bytes=n=>cryptoAPI().getRandomValues(new Uint8Array(n));
const header=salt=>({format:FORMAT,version:VERSION,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,salt});
const aad=h=>enc.encode(JSON.stringify(header(h.salt)));
export const isVault=v=>v?.format===FORMAT;
function checked(v){
 if(!isVault(v)||v.version!==VERSION||v.kdf!=='PBKDF2-SHA256'||v.iterations!==ITERATIONS||typeof v.salt!=='string'||typeof v.iv!=='string'||typeof v.ciphertext!=='string'||v.salt.length!==24||v.iv.length!==16||v.ciphertext.length>MAX_CIPHERTEXT)throw new Error('Unsupported or damaged encrypted file.');
 if(unb64(v.salt).length!==16||unb64(v.iv).length!==12||unb64(v.ciphertext).length<16)throw new Error('Unsupported or damaged encrypted file.');
 return v;
}
export function validatePassphrase(p,confirmation){
 if(typeof p!=='string'||p.length<12||p.length>256||!p.trim())throw new Error('Use a passphrase of 12–256 characters, ideally several random words.');
 if(p!==confirmation)throw new Error('The passphrases do not match.');
}
async function keyFor(passphrase,salt){
 if(typeof passphrase!=='string'||!passphrase.length||passphrase.length>256)throw new Error('Enter the passphrase.');
 const c=cryptoAPI(),material=await c.subtle.importKey('raw',enc.encode(passphrase),'PBKDF2',false,['deriveKey']);
 return c.subtle.deriveKey({name:'PBKDF2',salt:unb64(salt),iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function createContext(passphrase){
 const salt=b64(bytes(16));return {salt,key:await keyFor(passphrase,salt)};
}
export async function seal(value,ctx){
 const h=header(ctx.salt),iv=bytes(12);
 const plain=enc.encode(JSON.stringify(value));
 if(Math.ceil((plain.length+16)/3)*4>MAX_CIPHERTEXT)throw new Error('Planner exceeds the supported encrypted size. Export or remove large entries before saving.');
 const encrypted=await cryptoAPI().subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(h),tagLength:128},ctx.key,plain);
 return {...h,iv:b64(iv),ciphertext:b64(new Uint8Array(encrypted))};
}
export async function openVault(value,passphrase){
 const h=checked(value),ctx={salt:h.salt,key:await keyFor(passphrase,h.salt)};
 try{
  const plain=await cryptoAPI().subtle.decrypt({name:'AES-GCM',iv:unb64(h.iv),additionalData:aad(h),tagLength:128},ctx.key,unb64(h.ciphertext));
  return {state:JSON.parse(dec.decode(plain)),context:ctx};
 }catch{throw new Error('Incorrect passphrase or damaged encrypted data. Nothing has been changed.')}
}
