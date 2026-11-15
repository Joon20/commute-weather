import test from 'node:test';
import assert from 'node:assert/strict';
import {chatWithWeather} from '../src/chat/gemini.mjs';

test('날씨 상담은 세 제공처를 조회하고 예보 기온과 강수량을 구분하도록 안내한다',async()=>{
 const calls=[];
 const fetchImpl=async(_url,request)=>{
  calls.push(JSON.parse(request.body));
  return {ok:true,json:async()=>calls.length===1?{candidates:[{content:{parts:[{functionCall:{name:'get_forecast',args:{dayOffset:0,hour:9}}}]}}]}:{candidates:[{content:{parts:[{text:'노르웨이 기상청의 예보를 확인했어요.'}]}}]}};
 };
 const forecast={providers:[{provider:'노르웨이 기상청',forecasts:[{temperatureC:10,precipitationAmountText:'1 mm / 1시간',precipitationProbabilityPercent:null}]}]};
 const result=await chatWithWeather({apiKey:'test',message:'내일 비 올까?',getForecast:async()=>forecast,fetchImpl});
 assert.match(calls[0].tools[0].functionDeclarations[0].description,/노르웨이 기상청/);
 assert.match(calls[0].system_instruction.parts[0].text,/강수량\(mm\)과 강수확률\(%\)/);
 assert.deepEqual(calls[1].contents.at(-1).parts[0].functionResponse.response.content,forecast);
 assert.match(result.answer,/노르웨이 기상청/);
});
