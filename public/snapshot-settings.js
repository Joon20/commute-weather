// Keep changes from this page in the order the user made them. Checking the
// account again prevents queued changes being sent after an account switch.
let pending=Promise.resolve();
export function syncSnapshotSettings(settings,{accountKey}={}){
 if(!accountKey)return Promise.resolve('changed');
 const patch={...settings};
 const run=async()=>{
  const sessionResponse=await fetch('/api/auth/session',{cache:'no-store'});
  if(!sessionResponse.ok)throw Error('SESSION_UNAVAILABLE');
  const session=await sessionResponse.json();
  if(session.user?.profileKey!==accountKey)return 'changed';
  const response=await fetch('/api/daily-snapshot/settings',{method:'POST',headers:{'content-type':'application/json','x-snapshot-account':accountKey},body:JSON.stringify(patch)});
  if(!response.ok)throw Error('SNAPSHOT_SETTINGS_UNAVAILABLE');
  return 'saved';
 };
 const result=pending.then(run,run);pending=result.catch(()=>{});return result;
}
