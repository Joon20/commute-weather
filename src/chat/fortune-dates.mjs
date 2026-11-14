const kstDate=date=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const parseISO=value=>{const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);if(!match)return null;const d=new Date(`${value}T03:00:00Z`);return Number.isFinite(d.getTime())&&kstDate(d)===value?d:null};
const addDays=(date,offset)=>new Date(date.getTime()+offset*86400000);

// Calculate the next three Korean dates and any explicit ISO-like dates in the question.
export function fortuneDates(message,now=new Date()){
 const today=kstDate(now),base=parseISO(today),dates=new Set([today,kstDate(addDays(base,1)),kstDate(addDays(base,2))]);
 const text=String(message||'');
 for(const match of text.matchAll(/(?:^|[^\d])(\d{4})\s*(?:년|[.\-/])\s*(\d{1,2})\s*(?:월|[.\-/])\s*(\d{1,2})\s*(?:일)?/g)){
  const surrounding=text.slice(Math.max(0,match.index-20),Math.min(text.length,match.index+match[0].length+14));
  if(/(?:생년월일|생일|출생|태어)/.test(surrounding))continue;
  const value=`${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`;
  if(Number(match[1])>=1800&&Number(match[1])<=2300&&parseISO(value))dates.add(value);
 }
 if(/(?:운세|사주|궁금|어때|알려|보여)/.test(text))for(const match of text.matchAll(/(?:^|[^\d])(\d{1,2})\s*월\s*(\d{1,2})\s*일/g)){
  const prefix=text.slice(Math.max(0,match.index-14),match.index+1);
  if(/(?:생년월일|생일|출생|태어|\d{4}\s*년)/.test(prefix))continue;
  const year=Number(today.slice(0,4))+(/내년/.test(prefix)?1:/작년/.test(prefix)?-1:0);
  const value=`${year}-${match[1].padStart(2,'0')}-${match[2].padStart(2,'0')}`;
  if(parseISO(value))dates.add(value);
 }
 return {today,dates:[...dates].slice(0,8)};
}
