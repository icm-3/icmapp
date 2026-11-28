import fs from 'node:fs';
import postcss from 'postcss';
const source=fs.readFileSync('../icm/styles.css','utf8');
const marker='/* Shared mobile News and prayer schedule refinements. */';
if(!source.includes(marker))throw new Error('Shared website refinements missing');
const root=postcss.parse(source.slice(source.indexOf(marker)));
root.walkAtRules('media',rule=>{if(/^\((min|max)-width:/.test(rule.params)){rule.name='container';rule.params='icm-phone '+rule.params;}});
root.walkRules(rule=>{
 if(rule.parent.type==='atrule'&&rule.parent.name==='keyframes')return;
 rule.selectors=rule.selectors.map(selector=>'.phone[data-theme] '+selector
  .replace(/\.(news-feature[\w-]*|news-pinned|news-detail[\w-]*)/g,'.w-$1')
  .replace(/\.prayer-times-table/g,'.mobile-schedule-site .website-prayer-table')
  .replace(/\.prayer-table-scroll/g,'.mobile-schedule-site .prayer-table-scroll'));
});
const file='assets/prototype/icm-mobile-app.html';let html=fs.readFileSync(file,'utf8');
const block=`/* SHARED_MOBILE_START */\n${root.toString()}\n/* SHARED_MOBILE_END */`;
const existing=/\/\* SHARED_MOBILE_START \*\/[\s\S]*?\/\* SHARED_MOBILE_END \*\//;
if(existing.test(html))html=html.replace(existing,()=>block);
else{
 const start=html.indexOf(marker),end=html.indexOf('.phone[data-theme=dark]{--bg:#072b24',start);
 if(start<0||end<0)throw new Error('App shared refinement location missing');
 html=html.slice(0,start)+block+'\n'+html.slice(end);
}
fs.writeFileSync(file,html);
