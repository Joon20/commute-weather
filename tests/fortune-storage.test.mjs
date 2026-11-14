import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFortuneData,writeFortuneData,canImportLegacyFortune,importLegacyFortune} from '../public/fortune-storage.js';
const createStorage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))}};
const a={profileKey:'a'.repeat(64)},b={profileKey:'b'.repeat(64)};
test('계정별 프로필과 운세 캐시를 격리하고 비로그인에는 노출하지 않는다',()=>{
 const storage=createStorage();writeFortuneData(a,'profile',{birth:'1992-10-24'},storage);writeFortuneData(a,'score',{score:80},storage);
 assert.deepEqual(readFortuneData(a,'profile',storage),{birth:'1992-10-24'});assert.equal(readFortuneData(b,'profile',storage),null);assert.equal(readFortuneData(null,'score',storage),null);
 writeFortuneData(b,'profile',{birth:'1985-01-01'},storage);assert.equal(readFortuneData(a,'profile',storage).birth,'1992-10-24');
});
test('기존 브라우저 정보는 사용자가 가져오기 전까지 노출하지 않고 한 계정에만 연결한다',()=>{
 const storage=createStorage();storage.setItem('daily-fortune-profile',JSON.stringify({birth:'1992-10-24'}));storage.setItem('daily-fortune-score',JSON.stringify({score:80}));
 assert.equal(readFortuneData(a,'profile',storage),null);assert.equal(canImportLegacyFortune(a,storage),true);assert.equal(importLegacyFortune(a,storage),true);
 assert.equal(readFortuneData(a,'profile',storage).birth,'1992-10-24');assert.equal(readFortuneData(a,'score',storage).score,80);assert.equal(canImportLegacyFortune(b,storage),false);assert.equal(readFortuneData(b,'profile',storage),null);
});
