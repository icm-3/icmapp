import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const html=fs.readFileSync(new URL('../assets/prototype/icm-mobile-app.html',import.meta.url),'utf8');
const helpers=html.slice(html.indexOf('    function icmDate('),html.indexOf('    function currentPrayerState('));
test('Eastern prayer instants stay the same in every phone timezone and across DST',()=>{
 const script=helpers+`;console.log(JSON.stringify(['2026-10-07','2026-11-01','2026-03-08'].map(key=>{const d=new Date(key+'T12:00:00');return easternInstant('5:30 AM',d).toISOString()})));`;
 for(const TZ of ['America/New_York','UTC','Asia/Tokyo','Pacific/Honolulu'])assert.deepEqual(JSON.parse(execFileSync(process.execPath,['-e',script],{env:{...process.env,TZ},encoding:'utf8'})),['2026-10-07T09:30:00.000Z','2026-11-01T10:30:00.000Z','2026-03-08T09:30:00.000Z']);
});
test('Eastern date remains the previous day near UTC midnight',()=>{const ctx=vm.createContext({});vm.runInContext(helpers+`;result=icmDate(new Date('2026-10-08T01:00:00Z')).getDate()`,ctx);assert.equal(ctx.result,7);});
test('the clock enters the Sunrise period at the timetable minute and counts down to Dhuhr',()=>{
 const clock=html.slice(html.indexOf('    function currentPrayerState('),html.indexOf('    // Only observe actual content'));
 const duration=html.slice(html.indexOf('    function formatDuration('),html.indexOf('    function normalizeDegrees('));
 const ctx=vm.createContext({
  timetableRecordForDate:()=>[
   ['Fajr','5:35 AM','fajr'],['Sunrise','7:04 AM','sunrise'],['Dhuhr','12:04 PM','dhuhr'],['Asr','3:24 PM','asr'],
  ],
  scheduleToPrayers:row=>row,
 });
 vm.runInContext(helpers+clock+duration,ctx);
 for(const [instant, current, next, remaining] of [
  ['2026-11-28T12:03:59.500Z','Fajr','Sunrise','00:00:01'],
  ['2026-11-28T12:04:00.000Z','Sunrise','Dhuhr','05:00:00'],
  ['2026-11-28T17:04:00.000Z','Dhuhr','Asr','03:20:00'],
 ]) {
  const state=vm.runInContext(`currentPrayerState(new Date(${JSON.stringify(instant)}))`,ctx);
  assert.equal(state.previous.name,current);
  assert.equal(state.next.name,next);
  assert.equal(vm.runInContext(`formatDuration(${state.next.date-state.now})`,ctx),remaining);
 }
});
test('all inline scripts parse, including embedded website content',()=>{
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
 const source=fs.readFileSync(new URL('../assets/prototype/assets/content/fallback-content.txt',import.meta.url),'utf8');const ctx=vm.createContext({window:{}});vm.runInContext(source,ctx);
 assert.ok(ctx.window.ICM_FALLBACK_CONTENT.news.length>0);assert.ok(ctx.window.ICM_FALLBACK_CONTENT.news.some(n=>n.pinned));assert.ok(ctx.window.ICM_WEBSITE_ABOUT.includes('Our Community'));
 assert.equal(ctx.window.ICM_FALLBACK_CONTENT.donation.url,'https://icmwebsite.vercel.app/donate.html');
});
test('bell modes produce a silent start alert, sounding adhan alert, or no prayer alerts',()=>{
 const a=html.indexOf('    function buildNotificationSchedule('),b=html.indexOf('    async function syncNotificationSchedule(',a);
 const now=Date.now(), future=new Date(now+3600000);const ctx=vm.createContext({Date,notificationPreferences:{enabled:true,prayerModes:{Fajr:'notification'},selectedPrayers:['Fajr'],prayerLeadMinutes:0,jummahEnabled:false},prayerMode:name=>ctx.notificationPreferences.prayerModes[name],icmDate:()=>new Date(),timetableRecordForDate:()=>({fajr:'5:30 AM',fajrIqamah:'6:15 AM'}),parseTime:()=>future,dateKey:()=> '2026-10-07'});
 vm.runInContext(html.slice(a,b),ctx);let items=vm.runInContext('buildNotificationSchedule()',ctx);assert.ok(items.length>0);assert.equal(items[0].sound,false);assert.equal(items[0].title,'ICM');assert.equal(items[0].body,'Fajr');
 ctx.notificationPreferences.prayerModes.Fajr='adhan';items=vm.runInContext('buildNotificationSchedule()',ctx);assert.equal(items[0].sound,true);
 ctx.notificationPreferences.selectedPrayers=[];assert.equal(vm.runInContext('buildNotificationSchedule().length',ctx),0);
});
test('ICM notification copy covers advance, Shuruq, and Jummah reminders',()=>{
 const a=html.indexOf('    function buildNotificationSchedule('),b=html.indexOf('    async function syncNotificationSchedule(',a);
 const ctx=vm.createContext({Date,notificationPreferences:{enabled:true,selectedPrayers:['Fajr'],prayerLeadMinutes:30,jummahEnabled:true,jummahLeadMinutes:30,selectedJummahShifts:['1st Shift']},prayerMode:()=> 'notification',icmDate:()=>new Date('2099-01-02T12:00:00'),timetableRecordForDate:()=>({fajr:'5:30 AM',sunrise:'7:00 AM'}),parseTime:(_,d)=>new Date(d.getTime()+3600000),dateKey:d=>d.toISOString().slice(0,10),jummah:[['1st Shift','1:00 PM','Imam Example']]});
 vm.runInContext(html.slice(a,b),ctx);const items=vm.runInContext('buildNotificationSchedule()',ctx);
 assert.ok(items.every(i=>i.title==='ICM'));
 const fajr=items.find(i=>i.body==='Fajr is approaching');
 const shuruq=items.find(i=>i.body==='Shuruq is approaching');
 assert.ok(fajr && shuruq && !shuruq.sound);
 assert.equal(fajr.date,items.find(i=>i.body==='Fajr').date-30*60000);
 assert.ok(items.some(i=>i.body==='1st Shift Jummah is approaching\nImam Example'));
 ctx.notificationPreferences.prayerLeadMinutes=1;
 const shorter=vm.runInContext('buildNotificationSchedule()',ctx).find(i=>i.body==='Fajr is approaching');
 assert.equal(shorter.date-fajr.date,29*60000);
 ctx.notificationPreferences.enabled=false;assert.equal(vm.runInContext('buildNotificationSchedule().length',ctx),0);
});

test('warning fields accept only whole numbers from 0 to 30',()=>{
 const source=html.slice(html.indexOf('    function updateWarningTime('),html.indexOf('    function renderSettings('));
 const ctx=vm.createContext({notificationPreferences:{prayerLeadMinutes:10},showConfirmationBanner:()=>{},input:{value:'',hasAttribute:()=>true}});
 vm.runInContext(source,ctx);
 for(const value of ['-1','3.5','3e0','31','100',' 4','']) {
  ctx.input.value=value;
  assert.equal(vm.runInContext('updateWarningTime(input,true)',ctx),false);
  assert.equal(ctx.notificationPreferences.prayerLeadMinutes,10);
 }
 for(const value of ['0','07','30']) {
  ctx.input.value=value;
  assert.equal(vm.runInContext('updateWarningTime(input,true)',ctx),true);
  assert.equal(ctx.input.value,String(Number(value)));
 }
});

test('Jumuah cards keep their layout when a bell changes',()=>{
 const start=html.indexOf('    function renderFrontJummah() {');
 const end=html.indexOf('    function newsImagePresentation(',start);
 let writes=0;
 const root={dataset:{},set innerHTML(value){writes++;assert.ok(value.includes('Speaker'));}};
 const ctx=vm.createContext({$:()=>root,appContent:{jummah:{}},jummahLayoutTestEnabled:false,jummah:[['1st Shift','1:00 PM','Imam Example','Topic']],notificationPreferences:{enabled:true,selectedJummahShifts:[]},jummahReminderEnabled:label=>ctx.notificationPreferences.enabled&&ctx.notificationPreferences.selectedJummahShifts.includes(label),nextFridayLabel:()=> 'FRI, NOV 27',escapeHtml:value=>String(value),renderStaticSiteIcons:()=>{}});
 vm.runInContext(html.slice(start,end),ctx);
 vm.runInContext('renderFrontJummah();renderFrontJummah()',ctx);
 assert.equal(writes,1);
 ctx.jummah[0][3]='Updated topic';vm.runInContext('renderFrontJummah()',ctx);assert.equal(writes,2);
 ctx.notificationPreferences.selectedJummahShifts.push('1st Shift');vm.runInContext('renderFrontJummah()',ctx);assert.equal(writes,2);
});

test('notification scheduling follows the individual prayer and shift selections',()=>{
 const start=html.indexOf('    function updateReminderSelection(');
 const end=html.indexOf('    function refreshReminderControls(',start);
 const ctx=vm.createContext({preferences:{prayerModes:{Fajr:'off',Isha:'notification'},selectedJummahShifts:[]}});
 vm.runInContext(html.slice(start,end)+'updateReminderSelection(preferences)',ctx);
 assert.deepEqual([...ctx.preferences.selectedPrayers],['Isha']);
 assert.equal(ctx.preferences.enabled,true);
 ctx.preferences.prayerModes.Isha='off';
 ctx.preferences.selectedJummahShifts=['1st Shift'];
 vm.runInContext('updateReminderSelection(preferences)',ctx);
 assert.equal(ctx.preferences.jummahEnabled,true);
 assert.equal(ctx.preferences.enabled,true);
 ctx.preferences.selectedJummahShifts=[];
 vm.runInContext('updateReminderSelection(preferences)',ctx);
 assert.equal(ctx.preferences.enabled,false);
});


test('official demo snapshot has sourced posters and one pinned Friday announcement',()=>{
 const ctx=vm.createContext({window:{ICM_FALLBACK_CONTENT:{site:{name:'ICM'}}}});
 vm.runInContext(fs.readFileSync(new URL('../assets/prototype/assets/content/demo-content.txt',import.meta.url),'utf8'),ctx);
 const content=ctx.window.ICM_FALLBACK_CONTENT;
 assert.equal(content.news.length,8);
 assert.equal(content.news.filter(item=>item.pinned).length,1);
 assert.equal(content.news.find(item=>item.pinned).title,'Friday Announcements');
 assert.ok(content.news.every(item=>item.summary&&item.body&&/^data:image\//.test(item.image)));
 assert.equal(content.jummah.shifts.length,4);
 assert.ok(content.jummah.shifts.every(item=>item.time&&item.speaker&&item.topic));
 assert.equal(content.site.name,'ICM');
 assert.ok(content.news.every(item=>item.sourceUrl.startsWith('https://www.icmnc.org/')));
 assert.equal(content.jummah.shifts[0].time,'12:00 PM');
 assert.equal(content.jummah.shifts[3].speaker,'Abid Ansari');
});


test('Reduce Motion restores its preference, respects system motion, and settles active animations',()=>{
 const start=html.indexOf('    let reduceMotionEnabled = false;');
 const end=html.indexOf('    const DEFAULT_WEBSITE_ORIGIN',start);
 let finished=0;const system={matches:false,addEventListener:()=>{}};
 const ctx=vm.createContext({phone:{dataset:{}},localStorage:{getItem:()=> 'true'},window:{matchMedia:()=>system},document:{getAnimations:()=>[{finish:()=>finished++,cancel:()=>{}}]}});
 vm.runInContext(html.slice(start,end),ctx);
 assert.equal(vm.runInContext('prefersReducedMotion()',ctx),true);assert.equal(ctx.phone.dataset.reduceMotion,'true');assert.equal(finished,1);
 vm.runInContext('reduceMotionEnabled=false;applyMotionPreference()',ctx);assert.equal(ctx.phone.dataset.reduceMotion,'false');
 system.matches=true;vm.runInContext('applyMotionPreference()',ctx);assert.equal(ctx.phone.dataset.reduceMotion,'true');
});
