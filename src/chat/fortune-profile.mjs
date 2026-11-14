// Use only user-authored messages; do not infer missing birth data from model replies.
export function profileFromConversation(profile,history,message){
 const result={...profile};
 const messages=[...history.filter(x=>x?.role==='user'&&typeof x.text==='string').map(x=>x.text),message];
 let mentionedDate=false,calendar=null;
 for(const text of messages){
  const date=text.match(/(?:^|[^0-9])(\d{4})\s*(?:년|[.\-/])\s*(\d{1,2})\s*(?:월|[.\-/])\s*(\d{1,2})\s*(?:일)?/);
  if(date){const year=Number(date[1]),month=Number(date[2]),day=Number(date[3]);const parsed=new Date(Date.UTC(year,month-1,day));if(year>=1900&&parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day){result.birth=`${date[1]}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;mentionedDate=true}}
  if(/음력\s*윤달|윤달/.test(text))calendar='lunar-leap';
  else if(/음력/.test(text))calendar='lunar';
  else if(/양력/.test(text))calendar='solar';
  const time=text.match(/(오전|오후)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/);
  if(time){let hour=Number(time[2]);const minute=Number(time[3]||0);if(time[1]&&hour>=1&&hour<=12)hour=(hour%12)+(time[1]==='오후'?12:0);if(hour<=23&&minute<=59)result.time=`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`}
 }
 if(calendar)result.calendar=calendar;
 else if(mentionedDate&&!profile.birth)delete result.calendar;
 return result;
}
