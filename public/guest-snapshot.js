import {snapshotDay} from './snapshot-time.js';

// The guest snapshot belongs to this browser and is never sent to the server.
const KEY='daily-guest-snapshot-v1';
export function readGuestSnapshot(storage, now=new Date()){
 try{
  const value=JSON.parse(storage.getItem(KEY)||'null');
  if(value?.day!==snapshotDay(now)||!Number.isInteger(value.total)||value.total<0||value.total>100||!Number.isFinite(Date.parse(value.capturedAt)))return null;
  return value;
 }catch{return null}
}
export function createGuestSnapshot(storage,scores,now=new Date()){
 const existing=readGuestSnapshot(storage,now);
 if(existing)return existing;
 const values=Object.values(scores).filter(value=>Number.isInteger(value)&&value>=0&&value<=100);
 if(values.length<2)return null;
 const result={day:snapshotDay(now),capturedAt:now.toISOString(),total:Math.round(values.reduce((sum,value)=>sum+value,0)/values.length)};
 try{storage.setItem(KEY,JSON.stringify(result))}catch{return null}
 return readGuestSnapshot(storage,now);
}
