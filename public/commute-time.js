// 시간은 한국 표준시로 해석하며, 명시된 미래 날짜는 그대로 유지합니다.
export function nextCommuteTime(hour,selectedValue='',now=new Date()){
 if(!/^([01]\d|2[0-3])$/.test(String(hour))||!Number.isFinite(now.getTime()))return null;
 const today=new Date(now.getTime()+9*3600000).toISOString().slice(0,10);
 const selected=/^\d{4}-\d{2}-\d{2}T/.test(selectedValue)?selectedValue.slice(0,10):'';
 let date=selected&&selected>today?selected:today;
 if(Date.parse(`${date}T${hour}:00:00+09:00`)<=now.getTime())date=new Date(Date.parse(`${today}T00:00:00Z`)+86400000).toISOString().slice(0,10);
 return `${date}T${hour}:00`;
}
