// Only treat dates and times as birth details when their context supports it.
export function profileFromConversation(profile,history,message){
 const result={...profile};
 const messages=[...history.filter(x=>x?.role==='user'&&typeof x.text==='string').map(x=>x.text),message];
 for(const text of messages){
  const birthContext=/(?:생년월일|생일|출생|태어|생시)/.test(text);
  const forecastContext=/(?:오늘|내일|모레|글피|운세|면접|약속|회의|시험|여행|예정)/.test(text);
  const dates=[...text.matchAll(/(?:^|[^0-9])(\d{4})\s*(?:년|[.\-/])\s*(\d{1,2})\s*(?:월|[.\-/])\s*(\d{1,2})\s*(?:일)?/g)];
  const nearBirth=match=>{const before=text.slice(Math.max(0,match.index-20),match.index+1),after=text.slice(match.index+match[0].length,match.index+match[0].length+12);return /(?:생년월일|생일|출생|태어)/.test(before)||/^(?:\s|에|생|에요|이에요|입니다|는|이|태어|출생)*?(?:태어|출생)/.test(after)};
  const explicitCalendarBirth=!result.birth&&dates.length===1&&/(?:양력|음력|윤달)/.test(text)&&Number(dates[0][1])<new Date().getUTCFullYear()-1;
  const date=birthContext?(dates.find(nearBirth)||(!forecastContext?dates[0]:null)):(!result.birth&&(!forecastContext||explicitCalendarBirth)?dates[0]:null);
  if(date){const year=Number(date[1]),month=Number(date[2]),day=Number(date[3]),parsed=new Date(Date.UTC(year,month-1,day));if(year>=1900&&parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day){result.birth=`${date[1]}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;if(!profile.birth&&!/(?:양력|음력|윤달)/.test(text))delete result.calendar}}
  if(birthContext||explicitCalendarBirth||(!result.calendar&&!forecastContext)){
   if(/음력\s*윤달|윤달/.test(text))result.calendar='lunar-leap';
   else if(/음력/.test(text))result.calendar='lunar';
   else if(/양력/.test(text))result.calendar='solar';
  }
  const times=[...text.matchAll(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/g)];
  const nearBirthTime=match=>{const before=text.slice(Math.max(0,match.index-20),match.index),after=text.slice(match.index+match[0].length,match.index+match[0].length+12);return /(?:태어난\s*시간|태어난\s*시각|출생\s*시간|생시)\s*(?:은|는|이|가|:)?\s*$/.test(before)||/^\s*(?:에|쯤|경)?\s*(?:태어|출생)/.test(after)};
  const time=birthContext?(times.find(nearBirthTime)||(!forecastContext?times[0]:null)):(date&&(!forecastContext||explicitCalendarBirth)?times[0]:null);
  if(time){let hour=Number(time[2]);const minute=Number(time[3]||0);if(time[1]&&hour>=1&&hour<=12)hour=(hour%12)+(time[1]==='오후'?12:0);if(hour<=23&&minute<=59)result.time=`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`}
 }
 return result;
}
