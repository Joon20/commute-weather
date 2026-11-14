function storageKey(user,field){return /^[a-f0-9]{64}$/.test(user?.profileKey||'')?`daily-profile-${field}:${user.profileKey}`:null}
export function profileName(user){if(!user)return '';try{const key=storageKey(user,'name'),saved=key&&localStorage.getItem(key);return saved?.trim()||user.name||''}catch{return user.name||''}}
export function profilePicture(user){if(!user)return '';try{const key=storageKey(user,'photo'),saved=key&&localStorage.getItem(key);return saved||user.picture||''}catch{return user.picture||''}}
export function saveProfileName(user,value){const key=storageKey(user,'name');if(!key)throw Error('LOGIN_REQUIRED');const name=value.trim();if(!name||name===user.name)localStorage.removeItem(key);else localStorage.setItem(key,name)}
export function saveProfilePicture(user,value){const key=storageKey(user,'photo');if(!key)throw Error('LOGIN_REQUIRED');if(value)localStorage.setItem(key,value);else localStorage.removeItem(key)}
