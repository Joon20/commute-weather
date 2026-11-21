// A score day runs from 06:00 in Seoul to 05:59:59 the next morning.
export function snapshotDay(now=new Date()){
 const ms=now instanceof Date?now.getTime():NaN;
 if(!Number.isFinite(ms))throw new TypeError('Invalid snapshot time');
 return new Date(ms+3*60*60*1000).toISOString().slice(0,10);
}

export function snapshotStart(day){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw new TypeError('Invalid snapshot day');
 const time=Date.parse(`${day}T06:00:00+09:00`);
 if(!Number.isFinite(time)||snapshotDay(new Date(time))!==day)throw new TypeError('Invalid snapshot day');
 return new Date(time);
}
