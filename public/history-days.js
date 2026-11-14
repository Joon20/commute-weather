const weekdays=['일','월','화','수','목','금','토'];
export function sevenScoreDays(records,now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(({type,value})=>[type,value]));
 const today=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day));
 const byDate=new Map((Array.isArray(records)?records:[]).filter(item=>item&&typeof item.date==='string'&&Number.isInteger(item.total)&&item.total>=0&&item.total<=100).map(item=>[item.date,item]));
 return Array.from({length:7},(_,index)=>{
  const day=new Date(today-(6-index)*86400000),date=day.toISOString().slice(0,10);
  return {date,day:day.getUTCDate(),month:day.getUTCMonth()+1,weekday:weekdays[day.getUTCDay()],today:index===6,item:byDate.get(date)||null};
 });
}
