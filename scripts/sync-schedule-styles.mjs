import fs from 'node:fs';
import postcss from 'postcss';
const source=postcss.parse(fs.readFileSync('../icm/styles.css','utf8'));
function select(node){
 if(node.type==='rule'){
  const selectors=node.selectors.filter(s=>/\.(prayer-(?:times|month|date|day|table)[\w-]*|section-heading|page-band|eyebrow)\b/.test(s)&&!s.includes('skeleton'));
  if(!selectors.length)return null;
  const clone=node.clone();clone.selector=selectors.map(s=>'.mobile-schedule-site '+s.replaceAll('.prayer-times-table','.website-prayer-table')).join(',');return clone;
 }
 if(node.type==='atrule'&&node.nodes){const clone=node.clone({nodes:[]});if(clone.name==='media'&&/^\((min|max)-width:/.test(clone.params)){clone.name='container';clone.params='icm-phone '+clone.params;}node.nodes.forEach(n=>{const child=select(n);if(child)clone.append(child)});return clone.nodes.length?clone:null;}
 return null;
}
const result=postcss.root();source.nodes.forEach(n=>{const copy=select(n);if(copy)result.append(copy)});
const file='assets/prototype/icm-mobile-app.html';let html=fs.readFileSync(file,'utf8');const block=`/* WEBSITE_SCHEDULE_START */\n${result.toString()}\n/* WEBSITE_SCHEDULE_END */`;
const marker=/\/\* WEBSITE_SCHEDULE_START \*\/[\s\S]*?\/\* WEBSITE_SCHEDULE_END \*\//;
html=marker.test(html)?html.replace(marker,()=>block):html.replace('  </style>',block+'\n  </style>');fs.writeFileSync(file,html);
