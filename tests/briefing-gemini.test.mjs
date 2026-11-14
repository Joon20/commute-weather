import test from 'node:test';
import assert from 'node:assert/strict';
import {composeBriefing} from '../src/chat/briefing.mjs';
function reply(text){return async (_url,opts)=>{const body=JSON.parse(opts.body);assert.ok(body.system_instruction);assert.ok(!body.contents[0].parts[0].text.includes('집 주소'));return {ok:true,json:async()=>({candidates:[{content:{parts:[{text}]}}]})}}}
test('전달한 정보의 숫자를 유지한 브리프를 반환한다',async()=>{
 const result=await composeBriefing({apiKey:'key',weather:'강수확률 30%',traffic:'티맵 20분',news:null,fetchImpl:reply('강수확률은 30%이고 티맵은 20분이에요.')});
 assert.match(result.answer,/30%/);
});
test('입력에 없는 숫자는 허용하지 않는다',async()=>{
 await assert.rejects(composeBriefing({apiKey:'key',weather:'강수확률 30%',fetchImpl:reply('강수확률은 90%예요.')}),{message:'GEMINI_UNSUPPORTED_NUMBER'});
});

test('시즌 규칙을 한국 날짜와 함께 전달하되 실제 눈 예보는 숨기지 않도록 한다',async()=>{
 let instructions='';await composeBriefing({apiKey:'key',weather:'눈 예보가 있어요',now:new Date('2026-11-14T23:00:00Z'),fetchImpl:async(_url,opts)=>{instructions=JSON.parse(opts.body).system_instruction.parts[0].text;return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'눈 예보가 있으니 우산을 챙겨요.'}]}}]})}}});
 assert.match(instructions,/2026년 11월 15일/);assert.match(instructions,/12월 15일 전/);assert.match(instructions,/날짜와 관계없이 숨기지 말고/);
});
