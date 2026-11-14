import {calculateFourPillars,getHeavenlyStemElement,getEarthlyBranchElement,getHeavenlyStemYinYang,getEarthlyBranchYinYang} from 'manseryeok';
const zodiac={자:'쥐',축:'소',인:'호랑이',묘:'토끼',진:'용',사:'뱀',오:'말',미:'양',신:'원숭이',유:'닭',술:'개',해:'돼지'};
function describe(p){return {간지:p.heavenlyStem+p.earthlyBranch,천간:{글자:p.heavenlyStem,오행:getHeavenlyStemElement(p.heavenlyStem),음양:getHeavenlyStemYinYang(p.heavenlyStem)},지지:{글자:p.earthlyBranch,오행:getEarthlyBranchElement(p.earthlyBranch),음양:getEarthlyBranchYinYang(p.earthlyBranch)}}}
export function calculateSaju(profile,now=new Date()){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(profile.birth||'');if(!match)throw Error('생년월일을 확인해 주세요.');
 if(!['solar','lunar','lunar-leap'].includes(profile.calendar))throw Error('양력 또는 음력 구분을 확인해 주세요.');
 const time=profile.time? /^(\d{2}):(\d{2})$/.exec(profile.time):null;if(profile.time&&!time)throw Error('태어난 시간을 확인해 주세요.');
 const base={year:Number(match[1]),month:Number(match[2]),day:Number(match[3]),isLunar:profile.calendar!=='solar',isLeapMonth:profile.calendar==='lunar-leap'};
 let first,last;try{first=calculateFourPillars({...base,hour:time?Number(time[1]):0,minute:time?Number(time[2]):0});last=time?first:calculateFourPillars({...base,hour:23,minute:59})}catch{throw Error('생년월일과 음력 윤달 여부가 유효한지 확인해 주세요. 지원 범위는 양력 1800~2300년, 음력 1800~2100년입니다.')}
 const pillars={};for(const [key,label] of [['year','연주'],['month','월주'],['day','일주'],['hour','시주']]){if(key==='hour'&&!time){pillars[label]=null;continue}pillars[label]=JSON.stringify(first[key])===JSON.stringify(last[key])?describe(first[key]):null}
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);const get=x=>Number(parts.find(p=>p.type===x).value);const daily=calculateFourPillars({year:get('year'),month:get('month'),day:get('day'),hour:get('hour'),minute:get('minute')});
 return {명식:pillars,띠:pillars.연주?zodiac[first.year.earthlyBranch]+'띠':null,오늘의일주:describe(daily.day),기준:'한국 표준시 입력, 진태양시 보정 없음, 자정 기준 일 경계. 띠는 입춘 기준 연주의 지지.',주의:time?'출생지 경도와 과거 서머타임 보정 미적용.':'출생 시간 미상: 시주 미제공. 절기 경계에 걸쳐 변할 수 있는 주는 미제공.'};
}
