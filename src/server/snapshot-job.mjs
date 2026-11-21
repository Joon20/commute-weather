import {snapshotDay,snapshotStart} from '../../public/snapshot-time.js';

export function nextSnapshotDelay(now=new Date()){
 const today=snapshotStart(snapshotDay(now)).getTime(),elapsed=now.getTime()-today;
 if(elapsed>=0&&elapsed<5000)return 0;
 return Math.max(0,today+86400000-now.getTime());
}

// Never backfill a missed 06:00 run with later live data.
export async function runSnapshotJob({db,collect,now=()=>new Date()}){
 const started=now(),day=snapshotDay(started),elapsed=started-snapshotStart(day);
 if(elapsed<0||elapsed>=5000)return {status:'outside-window',count:0};
 const settings=await db.listSnapshotSettings();
 const outcomes=await Promise.allSettled(settings.map(async setting=>{
  const individualStart=now();
  if(individualStart-snapshotStart(day)>=5000)return false;
  if(!await db.claimDailySnapshot(setting.user_id,day,individualStart.toISOString()))return false;
  try{
   const scores=await collect({settings:setting,now:individualStart});
   const values=['weather','traffic','world'].map(key=>scores[key]).filter(value=>Number.isInteger(value)&&value>=0&&value<=100);
   if(values.length<2)throw Error('INSUFFICIENT_DATA');
   await db.finishDailySnapshot(setting.user_id,day,{status:'ready',finishedAt:now().toISOString(),total:Math.round(values.reduce((a,b)=>a+b,0)/values.length),weather:scores.weather??null,traffic:scores.traffic??null,world:scores.world??null});
  }catch{await db.finishDailySnapshot(setting.user_id,day,{status:'unavailable',finishedAt:now().toISOString()})}
  return true;
 }));
 return {status:'ran',count:outcomes.filter(result=>result.status==='fulfilled'&&result.value).length};
}
