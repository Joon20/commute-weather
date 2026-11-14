import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validBetaAuthorization,createBetaLimits} from '../src/server/beta-access.mjs';
test('베타 접근은 계정과 비밀번호가 모두 맞아야 허용한다',()=>{const pass='a-secure-test-password';const h=x=>'Basic '+Buffer.from(x).toString('base64');assert.equal(validBetaAuthorization(h('beta:'+pass),pass),true);assert.equal(validBetaAuthorization(h('other:'+pass),pass),false);assert.equal(validBetaAuthorization(h('beta:wrong'),pass),false);assert.equal(validBetaAuthorization('',pass),false)});
test('공유 호출 한도는 시간 경과 후 초기화된다',()=>{let time=0;const allow=createBetaLimits({now:()=>time});assert.equal(allow('chat',2,1000),true);assert.equal(allow('chat',2,1000),true);assert.equal(allow('chat',2,1000),false);time=1000;assert.equal(allow('chat',2,1000),true)});
