// Compare local, reviewed preview exports with both built catalogues.
// node verify-launch.mjs ../private-exports public
// Exports are JSON arrays named <city>.json. Keep private inputs outside Git.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const minimum = {auckland:22, christchurch:17, tauranga:43};
const [source, build] = process.argv.slice(2);
assert(source && build, 'Supply the export and output directories');
const read = (...parts) => fs.readFileSync(path.join(...parts),'utf8');
function catalogue(file) {
  // Parse data only. Never execute an imported preview script.
  const m = file.match(/const\s+STATIC_EVENTS\s*=\s*(\[[\s\S]*\])\s*;?\s*$/);
  assert(m,'Expected a JSON array assigned to STATIC_EVENTS');
  return JSON.parse(m[1]);
}
function index(rows,city) {
  const map = new Map();
  for (const e of rows) {
    assert.equal(e.edition,city);
    assert(e.title && e.venue && e.date && e.region && e.url?.startsWith('https://'),city+' incomplete entry');
    assert(e.active!==false && !e.draft && e.status!=='draft','Draft in '+city);
    assert(/^[\w-]+$/.test(e.publicId||'') && !map.has(e.publicId),'Invalid or duplicate ID in '+city);
    map.set(e.publicId,e);
  }
  return map;
}
function verify(readFile=read){
  let total=0;
  for (const [city,count] of Object.entries(minimum)) {
    const expected=index(JSON.parse(readFile(source,city+'.json')),city);
    assert(expected.size>=count,city+' incomplete export');
    const website=index(catalogue(readFile(build,city,'js','events-data.js')),city);
    const app=index(catalogue(readFile(build,'app',city,'events.js')),city);
    assert.deepEqual(app,website,city+' app and website differ');
    for(const [id,e] of expected){
      const published=website.get(id);
      assert(published,city+' missing '+id);
      for(const key of ['title','date','region','venue','url','time','occurrences','endDate']){
        assert.deepEqual(published[key],e[key],city+' '+id+' '+key);
      }
    }
    for(const route of [[city],['app',city]]){
      const html=readFile(build,...route,'index.html');
      assert(!/local-preview\.js|preview@example\.invalid|\.irishchris\.chatgpt\.site/i.test(html),'Preview content leaked');
      assert(html.includes('editionConfig') && html.includes('"'+city+'"'));
    }
    total+=expected.size;
    console.log(city,expected.size,'verified');
  }
  console.log(total,'listings reconciled');
}
verify();
