import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profileFromConversation} from '../src/chat/fortune-profile.mjs';
import {fortuneDates} from '../src/chat/fortune-dates.mjs';
import {chatFortune} from '../src/chat/fortune.mjs';

const profile={birth:'1992-10-24',calendar:'solar',time:'05:30',name:'하루',mbti:'INFP',traits:'새로운 일을 앞두면 신중해요'};
test('상담 일정은 저장된 생년월일과 태어난 시각을 덮어쓰지 않는다',()=>{
 for(const question of ['내일 오후 3시 면접 운세는?','2026-11-16 운세는?','내일 오후 3시 면접인데 태어난 시간은 오전 5시예요']){
  const result=profileFromConversation(profile,[],question);
  assert.equal(result.birth,profile.birth,question);
  assert.equal(result.time,question.includes('태어난 시간')?'05:00':profile.time,question);
 }
});
test('대화에서 직접 알려준 출생 정보는 받고 질문 일정과 구분한다',()=>{
 assert.deepEqual(profileFromConversation({},[{role:'user',text:'1992년 10월 24일'}],'양력이에요'),{birth:'1992-10-24',calendar:'solar'});
 const result=profileFromConversation({},[],'생년월일은 1992년 10월 24일 양력이고 오전 5시 30분에 태어났어요');
 assert.equal(result.birth,'1992-10-24');assert.equal(result.calendar,'solar');assert.equal(result.time,'05:30');
 assert.equal(profileFromConversation({},[],'1992년 10월 24일 양력인데 오늘 운세 알려줘').birth,'1992-10-24');
});
test('한국 시간 자정과 연도 경계를 기준으로 날짜별 일주를 준비한다',()=>{
 assert.deepEqual(fortuneDates('내일과 모레는?',new Date('2026-12-31T15:10:00Z')),{today:'2027-01-01',dates:['2027-01-01','2027-01-02','2027-01-03']});
 const dates=fortuneDates('2026-12-25 운세와 11월 20일은?',new Date('2026-11-14T15:01:00Z'));
 assert.equal(dates.today,'2026-11-15');assert.ok(dates.dates.includes('2026-12-25'));assert.ok(dates.dates.includes('2026-11-20'));
});
test('Gemini에 날짜별 서로 다른 계산 결과와 사용자의 성향 및 대화 맥락을 전달한다',async()=>{
 let request;const result=await chatFortune({apiKey:'test',profile,message:'내일 면접과 모레 일은 어떨까요?',now:new Date('2026-11-15T03:00:00Z'),history:[{role:'user',text:'새 직장 면접이 걱정돼요'},{role:'model',text:'차근차근 준비해요'}],fetchImpl:async(_url,opts)=>{request=JSON.parse(opts.body);return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'준비한 내용을 살펴보세요.'}]}}]})}}});
 assert.ok(result.answer);const instructions=request.system_instruction.parts[0].text,context=JSON.parse(instructions.match(/<날짜별_일주>(.*?)<\/날짜별_일주>/s)[1]);
 assert.deepEqual(Object.keys(context),['2026-11-15','2026-11-16','2026-11-17']);assert.equal(context['2026-11-15'].간지,'계사');assert.equal(context['2026-11-16'].간지,'갑오');assert.equal(context['2026-11-17'].간지,'을미');
 assert.ok(instructions.includes(profile.traits));assert.ok(instructions.includes(profile.mbti));assert.equal(request.contents[0].parts[0].text,'새 직장 면접이 걱정돼요');
});
