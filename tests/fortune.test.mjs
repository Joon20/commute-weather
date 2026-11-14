import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatFortune } from '../src/chat/fortune.mjs';
test('운세 상담은 저장된 정보와 대화 맥락을 전달하고 답변을 반환한다',async()=>{
 let request;
 const result=await chatFortune({apiKey:'test-key',message:'오늘은 어떤가요?',profile:{birth:'1990-01-01',calendar:'solar'},history:[{role:'user',text:'안녕하세요'},{role:'model',text:'반갑습니다'}],fetchImpl:async(url,options)=>{request=JSON.parse(options.body);return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'오늘은 차분하게 살펴보세요.'}]}}]})}}});
 assert.equal(result.answer,'오늘은 차분하게 살펴보세요.');assert.equal(request.contents.length,3);assert.match(request.system_instruction.parts[0].text,/계산된 명식/);
});
test('API 오류와 비어 있는 답변을 성공으로 처리하지 않는다',async()=>{
 await assert.rejects(chatFortune({apiKey:'key',message:'질문',profile:{birth:'1990-01-01',calendar:'solar'},fetchImpl:async()=>({ok:false,status:429})}),/GEMINI_HTTP_429/);
 await assert.rejects(chatFortune({apiKey:'key',message:'질문',profile:{birth:'1990-01-01',calendar:'solar'},fetchImpl:async()=>({ok:true,json:async()=>({})})}),/GEMINI_EMPTY_RESPONSE/);
});
