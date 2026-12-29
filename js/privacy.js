import {btn,e,dedication} from './views.js?v=2.2.3';
export const wordmark=()=>'<span class="wordmark">LOCUS <span>B.</span></span>';
const field=(name,label,newPass=false)=>`<div class="form-group"><label for="private-${name}">${label}</label><input id="private-${name}" name="${name}" type="password" autocomplete="${newPass?'new-password':'current-password'}" maxlength="256" ${newPass?'minlength="12"':''} required></div>`;
const passHelp='<p class="muted pass-help">Use at least 12 characters, ideally several random words. There is no password reset or recovery service. Keep your passphrase somewhere safe.</p>';
export const gateView=(kind,message='')=>{
 const busy=kind==='loading'||kind==='locking';
 return `<div class="gate-inner"><div class="gate-brand">${wordmark()}</div>
 ${kind==='new'||kind==='legacy'?dedication():''}
 ${kind==='new'||kind==='legacy'?`<h1>${kind==='legacy'?'Protect your planner':'Your private space'}</h1><p class="muted">${kind==='legacy'?'Your existing entries will be encrypted in place when you set your passphrase.':'Set your own passphrase to encrypt your entries on this device.'}</p>
 <form data-private="setup">${field('passphrase','Choose passphrase',true)}${field('confirm','Confirm passphrase',true)}${passHelp}<p id="private-error" class="error" role="alert"></p><button class="button full" type="submit">Create private planner</button></form>`:kind==='locked'?`<h1>Welcome back</h1><p class="muted">Your planner is locked. Unlock it with your passphrase.</p>${message?`<p class="error" role="alert">${e(message)}</p>`:''}<form data-private="unlock">${field('passphrase','Passphrase')}<p id="private-error" class="error" role="alert"></p><button class="button full" type="submit">Unlock</button></form><button class="text-button" data-action="reset-locked">Forgot passphrase? Reset planner</button>`: `<h1>${busy?(kind==='locking'?'Locking…':'Opening LOCUS B.'):'Unable to open planner'}</h1><p class="muted" role="status">${e(message||'Preparing device storage…')}</p>${!busy?btn('Reload','reload','','button secondary full'):''}`}
 </div>`;
};
export function privateForm(type){
 const footer=(label)=>`<p id="private-error" class="error" role="alert"></p><button class="button full" type="submit">${label}</button>`;
 if(type==='change-pass')return `<form data-private="change-pass">${field('old','Current passphrase')}${field('passphrase','New passphrase',true)}${field('confirm','Confirm new passphrase',true)}${passHelp}<p class="muted">Old exported backups retain their own passphrase.</p>${footer('Change passphrase')}</form>`;
 if(type==='backup')return `<form data-private="backup"><p class="muted">Choose a passphrase for this encrypted backup. You will need it to restore the file, even on another device.</p>${field('passphrase','Backup passphrase',true)}${field('confirm','Confirm backup passphrase',true)}${passHelp}${footer('Download encrypted backup')}</form>`;
 if(type==='restore')return `<form data-private="restore"><p class="muted">Enter the passphrase used to encrypt this backup. After restoring, your current planner passphrase will still be used.</p>${field('passphrase','Backup passphrase')}${footer('Review and restore')}</form>`;
 return `<form data-private="reset"><p class="muted">This permanently removes your entries, settings, and local encryption key. Exported files are not deleted. To continue, type DELETE.</p><div class="form-group"><label for="private-delete">Confirmation</label><input id="private-delete" name="confirmation" autocomplete="off" required></div>${footer('Permanently delete local data')}</form>`;
}
