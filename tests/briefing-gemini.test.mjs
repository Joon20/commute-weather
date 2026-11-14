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
