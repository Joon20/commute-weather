import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSmalltalk} from '../src/chat/smalltalk.mjs';
test('여러 뉴스의 키워드를 검증하고 중복이나 근거 없는 항목을 제외한다',async()=>{
 const headlines=['새로운 전시 개막','주말 공연 할인','도심 산책 행사','지역 축제 시작','겨울 패딩 유행'];
 const topics=[...headlines.map((_,index)=>({index,keyword:['전시','공연','산책','축제','패딩'][index]})),{index:0,keyword:'전시'},{index:1,keyword:'없는말'}];
 const result=await composeSmalltalk({apiKey:'test',headlines,fetchImpl:async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({topics})}]}}]})})});
 assert.equal(result.length,5);assert.deepEqual(result.map(x=>x.index),[0,1,2,3,4]);
});
