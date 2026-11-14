import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculateSaju} from '../src/chat/saju.mjs';
test('양력과 음력의 같은 생일은 같은 명식을 반환한다',()=>{const now=new Date('2026-11-14T03:00:00Z');const solar=calculateSaju({birth:'1992-10-24',calendar:'solar',time:'05:30'},now);const lunar=calculateSaju({birth:'1992-09-29',calendar:'lunar',time:'05:30'},now);assert.deepEqual(solar.명식,lunar.명식);assert.equal(solar.명식.일주.간지,'계유');assert.equal(solar.명식.일주.천간.오행,'수');assert.equal(solar.띠,'원숭이띠')});
test('태어난 시간이 없으면 시주를 계산해 공개하지 않는다',()=>{const result=calculateSaju({birth:'1992-10-24',calendar:'solar',time:''});assert.equal(result.명식.시주,null);assert.match(result.주의,/출생 시간 미상/)});
test('잘못된 날짜는 오류로 처리한다',()=>assert.throws(()=>calculateSaju({birth:'1992-02-30',calendar:'solar'}),/유효/));
test('시간을 모르는 입춘 당일에는 바뀔 수 있는 연주와 띠를 보류한다',()=>{const r=calculateSaju({birth:'2024-02-04',calendar:'solar',time:''});assert.equal(r.명식.연주,null);assert.equal(r.띠,null);assert.equal(r.명식.월주,null)});
test('음력 윤달과 해당 양력 날짜의 명식이 같다',()=>{const leap=calculateSaju({birth:'2020-04-01',calendar:'lunar-leap',time:'12:00'});const solar=calculateSaju({birth:'2020-05-23',calendar:'solar',time:'12:00'});assert.deepEqual(leap.명식,solar.명식)});
