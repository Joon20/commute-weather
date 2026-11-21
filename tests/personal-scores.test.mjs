import test from 'node:test';
import assert from 'node:assert/strict';
import {personalScoreDays,healthScore,busyScore} from '../public/personal-scores.js';
const now=new Date('2026-11-15T22:00:00Z'); // 11월 16일 한국 시간
const rows=(dates,key,values)=>dates.map((date,i)=>({date,[key]:values[i]}));
test('최근 세 밤과 완료된 세 날짜를 한국 시각의 날짜 경계로 나눈다',()=>{
 assert.deepEqual(personalScoreDays(now),{sleep:['2026-11-14','2026-11-15','2026-11-16'],completed:['2026-11-13','2026-11-14','2026-11-15']});
 assert.deepEqual(personalScoreDays(new Date('2025-12-31T15:01:00Z')).completed,['2025-12-29','2025-12-30','2025-12-31']);
});
test('건강은 날짜별 목표 달성률에 수면 70과 활동 30을 적용한다',()=>{
 const {sleep,completed}=personalScoreDays(now);
 const result=healthScore({now,sleepDays:rows(sleep,'minutes',[480,480,480]),activityDays:rows(completed,'steps',[3500,3500,3500])});
 assert.equal(result.score,85);assert.equal(result.coverage,'complete');assert.equal(result.parts.sleep.days,3);
});
test('가져오지 못한 날은 0이 아니며 한 날짜만 있으면 점수를 보류한다',()=>{
 const {sleep,completed}=personalScoreDays(now);
 assert.equal(healthScore({now}).score,null);
 assert.equal(healthScore({now,sleepDays:rows(sleep.slice(0,1),'minutes',[480])}).score,null);
 const partial=healthScore({now,sleepDays:rows(sleep.slice(0,2),'minutes',[240,480]),activityDays:rows(completed.slice(0,1),'steps',[0])});
 assert.equal(partial.score,75);assert.equal(partial.coverage,'partial');assert.equal(partial.parts.activity.days,1);
});
test('기록된 0은 유효하고 중복 일자, 미래 일자, 불가능한 입력은 제외한다',()=>{
 const {completed}=personalScoreDays(now);
 const result=busyScore({now,calendarDays:[{date:completed[0],busyMinutes:0},{date:completed[1],busyMinutes:360},{date:completed[2],busyMinutes:60},{date:completed[2],busyMinutes:90},{date:'2026-11-16',busyMinutes:600}],mailDays:[]});
 assert.equal(result.score,50);assert.equal(result.parts.calendar.days,2);assert.equal(result.coverage,'partial');
 assert.equal(busyScore({now,calendarDays:[{date:completed[0],busyMinutes:-1},{date:completed[1],busyMinutes:1500}]}).score,null);
});
test('바쁨은 3일 일정과 미확인 메일의 하루 평균으로 높을수록 바쁘다',()=>{
 const {completed}=personalScoreDays(now);
 const result=busyScore({now,calendarDays:rows(completed,'busyMinutes',[180,180,180]),mailDays:rows(completed,'unreadCount',[12,12,12])});
 assert.equal(result.score,53);assert.equal(result.parts.mail.average,12);assert.equal(result.coverage,'complete');
});
test('사용자 목표와 점수 상한을 적용한다',()=>{
 const {sleep,completed}=personalScoreDays(now);
 assert.equal(healthScore({now,sleepGoalMinutes:420,stepGoal:5000,sleepDays:rows(sleep,'minutes',[600,600,600]),activityDays:rows(completed,'steps',[6000,6000,6000])}).score,100);
});

test('바쁨 점수는 날짜별로 먼저 자르지 않고 3일 평균을 기준으로 계산한다',()=>{
 const {completed}=personalScoreDays(now);
 const result=busyScore({now,calendarDays:rows(completed,'busyMinutes',[0,0,720])});
 assert.equal(result.score,67);
});

test('두 항목이 있어도 빠진 날짜가 있으면 부분 기록으로 표시한다',()=>{
 const {sleep,completed}=personalScoreDays(now);
 const result=healthScore({now,sleepDays:rows(sleep.slice(0,2),'minutes',[480,480]),activityDays:rows(completed.slice(0,2),'steps',[7000,7000])});
 assert.equal(result.score,100);assert.equal(result.coverage,'partial');
});
