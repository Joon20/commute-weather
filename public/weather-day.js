export function koreaDay(value){
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))return '';
 return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}

// Each provider is filtered independently: a missing day must never reuse another day's forecast.
export function selectForecastDay(data,day,now=new Date()){
 const timestamp=now.getTime(),isToday=day===koreaDay(now);
 const rows=(data?.forecasts||[]).filter(item=>koreaDay(item.validAt)===day).sort((a,b)=>Date.parse(a.validAt)-Date.parse(b.validAt));
 const future=rows.filter(item=>Date.parse(item.validAt)>=timestamp);
 const noon=Date.parse(`${day}T12:00:00+09:00`);
 const representative=isToday?(future[0]||rows.at(-1)||null):rows.reduce((best,item)=>!best||Math.abs(Date.parse(item.validAt)-noon)<Math.abs(Date.parse(best.validAt)-noon)?item:best,null);
 const upcoming=(data?.forecasts||[]).filter(item=>Date.parse(item.validAt)>=timestamp).sort((a,b)=>Date.parse(a.validAt)-Date.parse(b.validAt));
 const nextDay=upcoming.length?koreaDay(upcoming[0].validAt):'';
 return {rows,representative,isToday,current:isToday?data?.current||null:null,timeline:(isToday?future:rows).slice(0,7),nextDay,nextTimeline:upcoming.filter(item=>koreaDay(item.validAt)===nextDay).slice(0,7)};
}

// Prefer current observations today, then the selected day's morning forecasts.
// If providers differ, use the cooler available value and show its source and time.
export function selectOuterwearBasis(sources,day,now=new Date()){
 const valid=(Array.isArray(sources)?sources:[]).filter(s=>s?.ok&&s.data).map(s=>s.data);
 const isToday=day===koreaDay(now),label=d=>d.provider==='openweather'?'오픈웨더':d.providerName||'날씨 제공처';
 if(isToday){
  const observations=valid.filter(d=>Number.isFinite(d.current?.temperatureC)).map(d=>({temperatureC:d.current.temperatureC,provider:label(d),kind:'current',validAt:d.current.observedAt||null}));
  if(observations.length)return observations.reduce((a,b)=>b.temperatureC<a.temperatureC?b:a);
 }
 const rows=valid.flatMap(d=>(d.forecasts||[]).filter(f=>koreaDay(f.validAt)===day&&Number.isFinite(f.temperatureC)&&(!isToday||Date.parse(f.validAt)>=now.getTime())).map(f=>({temperatureC:f.temperatureC,provider:label(d),kind:'forecast',validAt:f.validAt})));
 if(!rows.length)return null;
 const target=Date.parse(`${day}T08:00:00+09:00`),hour=entry=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date(entry.validAt)));
 const morning=rows.filter(entry=>hour(entry)>=7&&hour(entry)<=10),pool=morning.length?morning:rows;
 const bestPerProvider=[];
 for(const entry of pool){const index=bestPerProvider.findIndex(x=>x.provider===entry.provider);if(index<0)bestPerProvider.push(entry);else if(Math.abs(Date.parse(entry.validAt)-target)<Math.abs(Date.parse(bestPerProvider[index].validAt)-target))bestPerProvider[index]=entry;}
 return bestPerProvider.reduce((a,b)=>b.temperatureC<a.temperatureC?b:a);
}
