import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const html=fs.readFileSync(new URL('../assets/prototype/icm-mobile-app.html',import.meta.url),'utf8');
const helpers=html.slice(html.indexOf('    function icmDate('),html.indexOf('    parseTime=easternInstant;'));
test('Eastern prayer instants stay the same in every phone timezone and across DST',()=>{
 const script=helpers+`;console.log(JSON.stringify(['2026-10-07','2026-11-01','2026-03-08'].map(key=>{const d=new Date(key+'T12:00:00');return easternInstant('5:30 AM',d).toISOString()})));`;
 for(const TZ of ['America/New_York','UTC','Asia/Tokyo','Pacific/Honolulu'])assert.deepEqual(JSON.parse(execFileSync(process.execPath,['-e',script],{env:{...process.env,TZ},encoding:'utf8'})),['2026-10-07T09:30:00.000Z','2026-11-01T10:30:00.000Z','2026-03-08T09:30:00.000Z']);
});
test('Eastern date remains the previous day near UTC midnight',()=>{const ctx=vm.createContext({});vm.runInContext(helpers+`;result=icmDate(new Date('2026-10-08T01:00:00Z')).getDate()`,ctx);assert.equal(ctx.result,7);});
test('all inline scripts parse, including embedded website content',()=>{
 for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
 const source=fs.readFileSync(new URL('../assets/prototype/assets/content/fallback-content.txt',import.meta.url),'utf8');const ctx=vm.createContext({window:{}});vm.runInContext(source,ctx);
 assert.ok(ctx.window.ICM_FALLBACK_CONTENT.news.length>0);assert.ok(ctx.window.ICM_FALLBACK_CONTENT.news.some(n=>n.pinned));assert.ok(ctx.window.ICM_WEBSITE_ABOUT.includes('Our Community'));
 assert.equal(ctx.window.ICM_FALLBACK_CONTENT.donation.url,'https://icmwebsite.vercel.app/donate.html');
 assert.ok(ctx.window.ICM_FALLBACK_CONTENT.events.every(event => event.date && event.title));
 assert.ok(new Set(ctx.window.ICM_FALLBACK_CONTENT.events.map(event => event.date)).size > 1);
});
test('event archive uses the end time in Morrisville, and keeps undated events out of the archive', () => {
 const source = html.slice(html.indexOf('    function eventHasEnded('), html.indexOf('    function newsPosterMarkup('));
 const dateSource = html.slice(html.indexOf('    function dateKey('), html.indexOf('    function monthKey('));
 const ctx = vm.createContext({});
 vm.runInContext(helpers + dateSource + source, ctx);
 assert.equal(vm.runInContext(`eventHasEnded({ date: '2026-10-07', time: '11:00 AM - 1:15 PM' }, new Date('2026-10-07T17:14:59Z'))`, ctx), false);
 assert.equal(vm.runInContext(`eventHasEnded({ date: '2026-10-07', time: '11:00 AM - 1:15 PM' }, new Date('2026-10-07T17:15:00Z'))`, ctx), true);
 assert.equal(vm.runInContext(`eventHasEnded({ date: '2026-10-07', time: 'After Maghrib' }, new Date('2026-10-08T03:59:59Z'))`, ctx), false);
 assert.equal(vm.runInContext(`eventHasEnded({ date: '2026-10-07', time: 'After Maghrib' }, new Date('2026-10-08T04:00:00Z'))`, ctx), true);
 assert.equal(vm.runInContext(`eventHasEnded({ date: '' }, new Date('2026-10-08T04:00:00Z'))`, ctx), false);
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
 assert.ok(items.every(i=>i.title==='ICM'));assert.ok(items.some(i=>i.body==='Fajr is in 30 minutes'));assert.ok(items.some(i=>i.body==='30 minutes remaining until Shuruq'));assert.ok(items.some(i=>i.body==='1st Shift Jummah in 30 minutes\nImam Example'));
 ctx.notificationPreferences.prayerLeadMinutes=1;assert.ok(vm.runInContext('buildNotificationSchedule()',ctx).some(i=>i.body==='Fajr is in 1 minute'));
 ctx.notificationPreferences.enabled=false;assert.equal(vm.runInContext('buildNotificationSchedule().length',ctx),0);
});


test('unchanged Jumuah content keeps existing cards; changed content and bell state refresh them',()=>{
 const start=html.indexOf('    function renderFrontJummah() {');
 const end=html.indexOf('    function newsImagePresentation(',start);
 let writes=0;
 const root={dataset:{},set innerHTML(value){writes++;assert.ok(value.includes('Speaker'));}};
 const ctx=vm.createContext({$:()=>root,jummah:[['1st Shift','1:00 PM','Imam Example','Topic']],notificationPreferences:{enabled:true,selectedJummahShifts:[]},jummahReminderEnabled:label=>ctx.notificationPreferences.enabled&&ctx.notificationPreferences.selectedJummahShifts.includes(label),nextFridayLabel:()=> 'FRI, NOV 27',escapeHtml:value=>String(value),renderStaticSiteIcons:()=>{}});
 vm.runInContext(html.slice(start,end),ctx);
 vm.runInContext('renderFrontJummah();renderFrontJummah()',ctx);
 assert.equal(writes,1);
 ctx.jummah[0][3]='Updated topic';vm.runInContext('renderFrontJummah()',ctx);assert.equal(writes,2);
 ctx.notificationPreferences.selectedJummahShifts.push('1st Shift');vm.runInContext('renderFrontJummah()',ctx);assert.equal(writes,3);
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
