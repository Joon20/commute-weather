const prefixes={profile:'daily-fortune-profile',score:'daily-fortune-score',brief:'daily-fortune-brief'};
const ownerKey='daily-fortune-legacy-owner';
function key(user,kind){return prefixes[kind]&&/^[a-f0-9]{64}$/.test(user?.profileKey||'')?`${prefixes[kind]}:${user.profileKey}`:null}
export function readFortuneData(user,kind,storage=localStorage){try{const k=key(user,kind);return k?JSON.parse(storage.getItem(k)||'null'):null}catch{return null}}
export function writeFortuneData(user,kind,value,storage=localStorage){const k=key(user,kind);if(!k)throw Error('LOGIN_REQUIRED');storage.setItem(k,JSON.stringify(value))}
export function canImportLegacyFortune(user,storage=localStorage){try{return Boolean(key(user,'profile')&&!storage.getItem(ownerKey)&&!storage.getItem(key(user,'profile'))&&storage.getItem(prefixes.profile))}catch{return false}}
// Old storage had no account owner. Import only after an explicit action, once per browser.
export function importLegacyFortune(user,storage=localStorage){
 if(!canImportLegacyFortune(user,storage))return false;
 const values=Object.entries(prefixes).map(([kind,old])=>[key(user,kind),storage.getItem(old)]).filter(([,value])=>value!==null);
 for(const [k,value] of values)storage.setItem(k,value);
 storage.setItem(ownerKey,user.profileKey);
 return true;
}
