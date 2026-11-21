import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGuestSnapshot,readGuestSnapshot} from '../public/guest-snapshot.js';

function storage(){const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}}
test('비로그인 종합 점수는 첫 확정값을 유지하고 오전 6시에 갱신된다',()=>{
 const store=storage(),before=new Date('2026-11-20T20:59:00Z');
 assert.equal(createGuestSnapshot(store,{weather:50,traffic:70,world:90},before).total,70);
 assert.equal(createGuestSnapshot(store,{weather:90,traffic:90,world:90},before).total,70);
 const next=new Date('2026-11-20T21:00:00Z');
 assert.equal(readGuestSnapshot(store,next),null);
 assert.equal(createGuestSnapshot(store,{weather:90,traffic:90,world:null},next).total,90);
});
test('확인된 점수가 둘 미만이면 기록하지 않는다',()=>{
 const store=storage();assert.equal(createGuestSnapshot(store,{weather:90,traffic:null,world:undefined}),null);
});
