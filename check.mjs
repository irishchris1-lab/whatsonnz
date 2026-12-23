import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const dir=process.argv[2];
const read=p=>fs.readFileSync(dir+'/'+p,'utf8');
const ids=new Set();
for(const city of ['auckland','christchurch','tauranga']){
 const html=read(city+'/index.html');
 assert(!fs.existsSync(dir+'/'+city+'/admin'));
 assert(!/preview@example|chatgpt\.site|local-preview|noindex|gstatic.com\/firebase/.test(html));
 assert(html.includes('/install.js'));
 assert(read('index.html').includes('href="https://whatsonnz.co.nz/'+city+'/"'));
 assert(read('app/index.html').includes('href="/app/'+city+'/"'));
 const web=read(city+'/js/events-data.js');
 assert.equal(web,read('app/'+city+'/events.js'));
 const rows=JSON.parse(web.split('STATIC_EVENTS = ')[1].trim().slice(0,-1));
 const data=JSON.parse(fs.readFileSync('events/'+city+'.json'));
 assert(data.length>0);
 assert.equal(rows.length,data.length);
 const config=JSON.parse(html.match(/id="editionConfig">(.+?)<\/script>/)[1]);
 const ctx=vm.createContext({});
 for(const name of ['event-dates','event-catalogue'])vm.runInContext(read(city+'/js/'+name+'.js'),ctx);
 for(const [i,e] of rows.entries()){
  assert.equal(e.edition,city);
  assert(config.areas[e.region] && e.title && e.url.startsWith('https://'));
  assert(e.publicId && !ids.has(e.publicId));
  ids.add(e.publicId);
  for(const [k,v] of Object.entries(data[i]))if(!['pick','pickWeek','img','imgAlt'].includes(k))assert.deepEqual(e[k],v);
  ctx.e=e;
  assert(vm.runInContext('eventSchedule(e).length>0',ctx));
  if(e.img?.startsWith('/'))read(e.img);
 }
 for(const [,link] of html.matchAll(/href="(\/[^"]+\/)"/g))assert(fs.existsSync(dir+link+'index.html'),link);
 assert(html.includes('aria-label="Family guides"'));
 console.log(city,rows.length);
}
console.log(ids.size,'unique IDs');
