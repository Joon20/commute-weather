const DAY = 86400000;
const KST = 9 * 60 * 60 * 1000;
const days = ['SU','MO','TU','WE','TH','FR','SA'];
const formatDate = date => date.toISOString().slice(0, 10).replaceAll('-', '');
const isoDate = date => date.toISOString().slice(0, 10);
function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('날짜를 확인해 주세요.');
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || isoDate(date) !== value) throw new Error('날짜를 확인해 주세요.');
  return date;
}
export function koreaToday(now = new Date()) { return isoDate(new Date(now.getTime() + KST)); }
export function defaultCalendarEnd(now = new Date()) {
  const date = parseDate(koreaToday(now));
  date.setUTCDate(date.getUTCDate() + 29);
  return isoDate(date);
}
function escapeText(value) { return String(value).replaceAll('\\', '\\\\').replace(/\r?\n/g, '\\n').replaceAll(';', '\\;').replaceAll(',', '\\,'); }
// RFC 5545 lines are folded at 75 UTF-8 octets without splitting characters.
function foldLine(line) {
  const encoder = new TextEncoder();
  let result = '', current = '', bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) { result += current + '\r\n'; current = ' '; bytes = 1; }
    current += char; bytes += size;
  }
  return result + current;
}
export function createBriefingCalendar({startDate, endDate, hour, now = new Date(), uid, url = 'https://commute-weather.onrender.com/?briefing=1'}) {
  if (![7, 8, 9].includes(Number(hour))) throw new Error('오전 7시, 8시, 9시 중 선택해 주세요.');
  const start = parseDate(startDate), end = parseDate(endDate);
  if (start > end) throw new Error('종료일은 시작일 이후로 선택해 주세요.');
  const first = new Date(start);
  while (first <= end && (first.getUTCDay() === 0 || first.getUTCDay() === 6 || first.getTime() + Number(hour) * 3600000 - KST <= now.getTime())) first.setUTCDate(first.getUTCDate() + 1);
  if (first > end) throw new Error('선택한 기간에 앞으로 알림을 받을 평일이 없어요. 날짜를 다시 선택해 주세요.');
  if (!uid || /[\r\n]/.test(uid)) throw new Error('일정을 준비하지 못했어요. 다시 시도해 주세요.');
  const hh = String(hour).padStart(2, '0');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const until = new Date(end.getTime() + Number(hour) * 3600000 - KST).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Oneul Score//Morning Brief//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    'BEGIN:VTIMEZONE','TZID:Asia/Seoul','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:+0900','TZOFFSETTO:+0900','TZNAME:KST','END:STANDARD','END:VTIMEZONE',
    'BEGIN:VEVENT',`UID:${escapeText(uid)}`,`DTSTAMP:${stamp}`,`DTSTART;TZID=Asia/Seoul:${formatDate(first)}T${hh}0000`,`DTEND;TZID=Asia/Seoul:${formatDate(first)}T${hh}1000`,
    `RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=${until}`,'SUMMARY:오늘의 브리프 확인하기',
    `DESCRIPTION:${escapeText('오늘의 날씨와 출근길, 소식을 확인해 보세요.\n' + url)}`,`URL:${url}`,'TRANSP:TRANSPARENT',
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:오늘의 브리프를 확인해 보세요.','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR'
  ];
  return {content: lines.map(foldLine).join('\r\n') + '\r\n', firstDate: isoDate(first), firstWeekday: days[first.getUTCDay()]};
}
