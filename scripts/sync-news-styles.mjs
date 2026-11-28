import fs from 'node:fs';
import postcss from 'postcss';
const source=postcss.parse(fs.readFileSync('../icm/styles.css','utf8'));
function select(node){
 if(node.type==='rule'){
  const selectors=node.selectors.filter(s=>/\.(news-feature(?:-|\b)|news-pinned\b|news-detail(?:-|\b)|news-undated\b)/.test(s));
  if(!selectors.length)return null;
  const clone=node.clone();clone.selector=selectors.join(',').replace(/\.(news-feature[\w-]*|news-pinned|news-detail[\w-]*|news-undated)\b/g,'.w-$1');return clone;
 }
 if(node.type==='atrule'&&node.nodes){const clone=node.clone({nodes:[]});if(clone.name==='media'&&/^\((min|max)-width:/.test(clone.params)){clone.name='container';clone.params='icm-phone '+clone.params;}node.nodes.forEach(n=>{const child=select(n);if(child)clone.append(child)});return clone.nodes.length?clone:null;}
 return null;
}
const result=postcss.root();source.nodes.forEach(n=>{const copy=select(n);if(copy)result.append(copy)});
const p='assets/prototype/icm-mobile-app.html';let html=fs.readFileSync(p,'utf8');const block=`/* WEBSITE_NEWS_START */\n${result.toString()}\n/* WEBSITE_NEWS_END */`;
const marker=/\/\* WEBSITE_NEWS_START \*\/[\s\S]*?\/\* WEBSITE_NEWS_END \*\//;
html=marker.test(html)?html.replace(marker,()=>block):html.replace('  </style>',block+'\n  </style>');fs.writeFileSync(p,html);
