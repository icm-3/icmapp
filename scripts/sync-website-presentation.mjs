import fs from 'node:fs';
import path from 'node:path';
const website=path.resolve(process.argv[2]||'../icm');
const cms=JSON.parse(fs.readFileSync(path.join(website,'data/cms.json'),'utf8'));
const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
function localImage(value){if(!value||/^(https?:|data:)/.test(value))return value;const file=path.resolve(website,value.replace(/^\.\//,''));if(!file.startsWith(website+path.sep)||!fs.existsSync(file))return value;return `data:${mime[path.extname(file)]||'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;}
const content={schemaVersion:1,site:{address:'',email:'',newsletterUrl:'',facebook:'',instagram:'',youtube:'',...cms.site,shortName:'ICM',name:'Islamic Center of Morrisville'},donation:{title:'Give securely on the ICM website',description:'Support our community through the official ICM donation page.',buttonLabel:'Donate to ICM',url:'https://icmwebsite.vercel.app/donate.html'},prayerTimes:{ajaxUrl:'https://www.icmnc.org/wp-admin/admin-ajax.php'},news:(cms.news||[]).map(n=>({...n,image:localImage(n.image),date:n.issueDate||n.date})),jummah:{shifts:cms.jummah?.shifts||[]}};
// Publication dates are from ICM's WordPress media records; titles name the Friday edition.
const bulletinMedia = 'https://www.icmnc.org/wp-content/uploads/2026/11/';
const appBulletins = [
  ['27', '26', 'Nov272026-FridayAnnouncements-website-768x432.png', 'Parking reminders, a Friday youth program update, and information about the Deen Circle.'],
  ['20', '19', 'Nov20-2026-FridayAnnouncements-website-1-768x432.jpg', 'Updates on the weekly Fard Ayn classes, the Deen Circle, and the monthly Mawlid.'],
  ['13', '12', 'Nov13-2026-FridayAnnouncements-website-768x432.jpg', 'The women’s quiz and fall celebration, plus new weekend classes at the masjid.'],
  ['06', '05', 'Nov06-2026-FridayAnnouncements-website-1-768x432.png', 'New information on Thursday tafsir, community programs, and weekend classes.'],
].map(([edition, published, filename, summary], index) => ({
  id: `friday-announcements-2026-11-${edition}`,
  title: index === 0 ? 'Friday Announcements' : `Friday Announcements · Nov ${Number(edition)}`,
  date: `2026-11-${published}`,
  category: 'Announcements',
  pinned: index === 0,
  summary,
  image: bulletinMedia + filename,
  imageAlt: `ICM Friday Announcements for November ${Number(edition)}, 2026`,
  imageWidth: 768,
  imageHeight: 432,
}));
content.news = content.news.filter(item => !item.sample);
if (!content.news.some(item => item.pinned && item.date >= appBulletins[0].date)) {
  const editionDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  content.news = [...appBulletins, ...content.news.map(item => item.pinned && item.date ? {
    ...item, pinned: false, title: `${item.title} · ${editionDate.format(new Date(item.date + 'T12:00:00'))}`,
  } : item)];
}
// Keep source page structure and CSS, embedding local images so About also works offline.
let about=fs.readFileSync(path.join(website,'about.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*rel="stylesheet"[^>]*>/gi,'');
about=about.replace(/src="([^"#]+)"/g,(all,url)=>`src="${localImage(url)}"`).replace(/\s+srcset="[^"]*"/g,'').replace(/data-load-state="pending"/g,'data-load-state="loaded"');
about=about.replace(/href="\.\/([^"#]+)(#[^"]*)?"/g,(all,url,hash='')=>`href="https://www.icmnc.org/${url.replace(/\.html$/,'/')} ${hash}"`.replace('/ ','/'));
const css=fs.readFileSync(path.join(website,'styles.css'),'utf8');
about=about.replace('</head>',`<style>${css}\n.site-header,.site-footer,body>header,body>footer{display:none!important}.page-main{padding-top:20px!important}.bio-panel,.imam-bio-panel,.imam-photo img,.map-panel,.feature-card,.page-band{border-color:#dce6e0!important}[data-load-reveal]{opacity:1!important;animation:none!important;filter:none!important}.map-panel{min-height:320px!important}.map-panel iframe{display:block!important;min-height:320px!important;width:100%!important}html[data-theme=dark]{color-scheme:dark;--text:#f6f1e7;--muted:#c5d2ca;--green:#f6f1e7;--gold:#e2b65d;--cream:#072b24;--white:#15443a;background:#072b24;color:#f6f1e7}html[data-theme=dark] body,html[data-theme=dark] main,html[data-theme=dark] .page-band{background:#072b24!important;color:#f6f1e7!important}html[data-theme=dark] .imam-bio-panel,html[data-theme=dark] .feature-card,html[data-theme=dark] .map-panel{background:#15443a!important;border-color:#386052!important}html[data-theme=dark] h1,html[data-theme=dark] h2,html[data-theme=dark] h3{color:#f6f1e7!important}html[data-theme=dark] p,html[data-theme=dark] li{color:#e0e6df!important}html[data-theme=dark] .feature-card p strong{color:#e5c992!important}html,body{touch-action:pan-x pan-y pinch-zoom}.is-pending,.site-reveal-pending{opacity:1!important;transform:none!important}</style></head>`);
const encode=value=>JSON.stringify(value).replace(/</g,'\\u003c');
fs.writeFileSync('assets/prototype/assets/content/fallback-content.txt',`// Snapshot from the ICM website working copy. Refresh with node scripts/sync-website-presentation.mjs.\nwindow.ICM_FALLBACK_CONTENT=${encode(content)};\nwindow.ICM_WEBSITE_ABOUT=${encode(about)};\nwindow.ICM_SOCIAL_ICONS=${encode(Object.fromEntries(["facebook","instagram","youtube"].map(name=>[name,localImage(`./public/icons/generated/${name}.png`)])))};\n`);
console.log(`Synced ${content.news.length} announcements and the website About page.`);
