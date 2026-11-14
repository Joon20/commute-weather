import test from 'node:test';
import assert from 'node:assert/strict';
import {createBriefingCalendar, koreaToday, defaultCalendarEnd} from '../public/calendar-briefing.js';

const make = options => createBriefingCalendar({startDate:'2026-11-13',endDate:'2026-11-30',hour:8,uid:'test@oneul-score',now:new Date('2026-11-12T21:00:00Z'),...options});

test('평일 일정에 한국 시간, 종료일, 알림과 브리프 링크를 담는다', () => {
  const {content, firstDate} = make();
  assert.equal(firstDate,'2026-11-13');
  assert.match(content,/DTSTART;TZID=Asia\/Seoul:20261113T080000/);
  assert.match(content,/RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20261129T230000Z/);
  assert.match(content,/BEGIN:VALARM\r\nACTION:DISPLAY\r\n/);
  assert.match(content,/TRIGGER:PT0M/);
  assert.match(content,/URL:https:\/\/commute-weather\.onrender\.com\/\?briefing=1/);
  for (const line of content.split('\r\n')) assert.ok(Buffer.byteLength(line,'utf8')<=75);
});

test('지난 시간과 주말을 건너뛰고 다음 평일부터 시작한다', () => {
  const {firstDate,content}=make({now:new Date('2026-11-13T00:00:00Z')});
  assert.equal(firstDate,'2026-11-16');
  assert.match(content,/DTSTART;TZID=Asia\/Seoul:20261116T080000/);
});

test('평일에 알림을 보낼 수 없는 기간이나 잘못된 선택은 거절한다', () => {
  assert.throws(()=>make({startDate:'2026-11-14',endDate:'2026-11-15'}),/평일이 없어요/);
  assert.throws(()=>make({startDate:'2026-11-30',endDate:'2026-11-13'}),/종료일/);
  assert.throws(()=>make({startDate:'2026-02-30'}),/날짜/);
  assert.throws(()=>make({hour:10}),/오전 7시/);
});

test('기기 시간대와 관계없이 한국 날짜로 기본 기간을 계산한다', () => {
  const now=new Date('2026-12-31T16:30:00Z');
  assert.equal(koreaToday(now),'2027-01-01');
  assert.equal(defaultCalendarEnd(now),'2027-01-30');
});
