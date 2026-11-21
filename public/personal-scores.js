// Daily aggregates are provided by a future, explicitly authorized connector.
// A date is the user's local calendar date (sleep uses the wake-up date).
const DAY = 86400000;
const VALID_DAYS = 3;
const MIN_DAYS = 2;
const DEFAULTS = Object.freeze({sleepMinutes:480,steps:7000,calendarMinutes:360,unreadMessages:20});

export function personalScoreDays(now = new Date(), timeZone = 'Asia/Seoul') {
 const date = new Date(now);
 if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid current time');
 const today = new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 const midnight = Date.parse(`${today}T00:00:00Z`);
 const day = offset => new Date(midnight + offset * DAY).toISOString().slice(0,10);
 return {sleep:[day(-2),day(-1),day(0)],completed:[day(-3),day(-2),day(-1)]};
}

// A row is present only when the connector has completed retrieval for that day.
// Conflicting duplicates are dropped instead of counting the same day twice.
function metric(rows, dates, key, {min=0,max,goal,weight,averageFirst=false}) {
 const byDate = new Map();
 for (const row of Array.isArray(rows) ? rows : []) {
  if (!row || !dates.includes(row.date)) continue;
  if (byDate.has(row.date)) { byDate.set(row.date,null); continue; }
  const value=row[key];
  byDate.set(row.date,Number.isFinite(value)&&value>=min&&value<=max?value:null);
 }
 const values=dates.map(date=>byDate.get(date)).filter(Number.isFinite);
 const average=values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
 return {days:values.length,expectedDays:VALID_DAYS,average,goal,weight,eligible:values.length>=MIN_DAYS,
  contribution:values.length>=MIN_DAYS?(averageFirst?Math.min(average/goal,1):values.reduce((sum,value)=>sum+Math.min(value/goal,1),0)/values.length)*weight:null};
}
function goal(value,fallback,max) { return Number.isFinite(value)&&value>0&&value<=max?value:fallback; }
function combine(parts) {
 const used=Object.values(parts).filter(part=>part.eligible),weight=used.reduce((sum,part)=>sum+part.weight,0);
 return {score:weight?Math.round(used.reduce((sum,part)=>sum+part.contribution,0)/weight*100):null,
  coverage:used.length===0?'insufficient':used.length<Object.keys(parts).length||used.some(part=>part.days<VALID_DAYS)?'partial':'complete',parts};
}

// This is an experimental goal-attainment indicator, not a medical assessment.
export function healthScore({sleepDays=[],activityDays=[],sleepGoalMinutes=DEFAULTS.sleepMinutes,stepGoal=DEFAULTS.steps,now=new Date(),timeZone='Asia/Seoul'}={}) {
 const dates=personalScoreDays(now,timeZone);
 return combine({sleep:metric(sleepDays,dates.sleep,'minutes',{min:1,max:1440,goal:goal(sleepGoalMinutes,DEFAULTS.sleepMinutes,1440),weight:70}),
  activity:metric(activityDays,dates.completed,'steps',{max:200000,goal:goal(stepGoal,DEFAULTS.steps,200000),weight:30})});
}

// Higher means more scheduled time / unread email, not a better outcome.
// Calendar rows must contain the union of included event intervals, capped to the day.
// Mail counts are currently unread messages received on the given day, not action items.
export function busyScore({calendarDays=[],mailDays=[],calendarGoalMinutes=DEFAULTS.calendarMinutes,unreadGoal=DEFAULTS.unreadMessages,now=new Date(),timeZone='Asia/Seoul'}={}) {
 const dates=personalScoreDays(now,timeZone).completed;
 return combine({calendar:metric(calendarDays,dates,'busyMinutes',{max:1440,goal:goal(calendarGoalMinutes,DEFAULTS.calendarMinutes,1440),weight:70,averageFirst:true}),
  mail:metric(mailDays,dates,'unreadCount',{max:100000,goal:goal(unreadGoal,DEFAULTS.unreadMessages,100000),weight:30,averageFirst:true})});
}
