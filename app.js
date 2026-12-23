(()=>{
'use strict';
const q=s=>document.querySelector(s), main=q('main'), city=EDITION;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function safeURL(s){
  if(!s)return '';
  try{const url=new URL(s,city.origin+city.base);return url.protocol==='https:'?esc(url.href):''}catch{return ''}
}
const key='won-'+city.id+'-';
function read(k,def){try{return JSON.parse(localStorage.getItem(key+k))??def}catch{return def}}
function save(k,v){try{localStorage.setItem(key+k,JSON.stringify(v))}catch{q('#status').textContent='Device storage unavailable. Changes may not persist.'}}
try{localStorage.setItem('won-city',city.id);document.documentElement.dataset.theme=localStorage.getItem('whatsonnz-theme')||'day'}catch{}
q('#city').textContent=city.name+' ▾';
const icons={
  Home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  Explore:'M20 10A8 8 0 1 1 4 10A8 8 0 1 1 20 10M17 16L22 21',
  Saved:'M12 21 3 12C-2 4 7 0 12 6C17 0 26 4 21 12Z',
  Nearby:'M12 22Q4 14 4 10A8 8 0 0 1 20 10Q20 14 12 22M15 10A3 3 0 1 0 9 10A3 3 0 1 0 15 10',
  Settings:'M3 7H8M14 7H21M3 17H13M19 17H21M14 7A3 3 0 1 1 8 7A3 3 0 1 1 14 7M19 17A3 3 0 1 1 13 17A3 3 0 1 1 19 17'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
q('nav').innerHTML=Object.keys(icons).map(n=>'<a href="#'+n+'">'+icon(n)+n+'</a>').join('');
const defaults={area:'all',category:'all',budget:'any',young:false,inside:false};
let prefs={...defaults,...read('prefs',{})},when='all',near='',message='',rows=[],tab;
const saved=new Set(read('saved',[]));
const base=STATIC_EVENTS.filter(belongsToEdition).map(publicEventCopy);
const curated=new Map(base.map(e=>[eventListingKey(e),e]));
let live=read('live',[]),picks=read('picks',{}),events;
function refresh(){
  events=eventCatalogue(base,live).published.map(publicEventCopy);
  render();
}
function dropdown(id,label,options,value){
  return '<label>'+label+'<select id="'+id+'">'+Object.entries(options).map(([k,v])=>'<option value="'+esc(k)+'" '+(value===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
}
function filters(dates){
  return '<div class="filters">'+(dates?dropdown('when','Date',{all:'All dates',today:'Today',tomorrow:'Tomorrow',weekend:'This weekend',next:'Next weekend'},when):'')+
    dropdown('area','Area',{all:'All areas',...city.areas},prefs.area)+
    dropdown('category','Category',{all:'All events',...EVENT_CATEGORIES},prefs.category)+
    dropdown('budget','Entry',{any:'Any price',free:'Free',low:'Under $30'},prefs.budget)+
    [['young','Under fives'],['inside','Indoors']].map(([id,label])=>'<label><input type="checkbox" id="'+id+'" '+(prefs[id]?'checked':'')+'> '+label+'</label>').join('')+
    '<button id="reset">Reset filters</button></div>';
}
function matches(e){
  const tier=eventPrice(e,curated).tier;
  return matchesArea(prefs.area,e.region)&&(!prefs.inside||e.indoor)&&(!prefs.young||forYoung(e))&&
    (prefs.category==='all'||eventCategory(e)===prefs.category)&&
    (prefs.budget==='any'||tier==='Free'||prefs.budget==='low'&&tier==='$');
}
const dayLabel=d=>calendarDay(d).toLocaleDateString('en-NZ',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
function card(row){
  const {e,date,id}=row, i=rows.push(row)-1,price=eventPrice(e,curated);
  const img=safeURL(e.img),url=safeURL(e.url);
  return `<article><details data-id="${esc(id)}"><summary><small>${dayLabel(date)} · ${esc(city.areas[e.region]||city.name)}</small>
  <h3>${esc(e.title)}</h3><span>${esc(e.time||'Check times')} · ${price.estimated?'Est. ':''}${esc(PRICE_LABELS[price.tier]||'Check price')}</span></summary>
  ${img?'<img loading="lazy" src="'+img+'" alt="'+esc(e.imgAlt)+'"><small>'+esc(e.imgCredit)+'</small>':''}
  <p><strong>${esc(e.venue)}</strong></p><p>${esc(e.description)}</p><p>${esc(e.cost)}</p>
  <div class="tools">${url?'<a href="'+url+'" target="_blank" rel="noopener">Organiser ↗</a>':''}
  <button data-calendar="${i}">Add to calendar</button><button data-share="${i}">Share</button></div>
  </details><button data-save="${i}" aria-label="Save ${esc(e.title)}" aria-pressed="${saved.has(id)}">${icon('Saved')}</button></article>`;
}
function render(){
  const opened=new Set([...main.querySelectorAll('details[open]')].map(d=>d.dataset.id));
  const active=document.activeElement.id;
  tab=Object.hasOwn(icons,location.hash.slice(1))?location.hash.slice(1):'Home';
  for(const a of q('nav').children)if(a.hash==='#'+tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  rows=[];
  const now=Date.now(),today=aucklandToday(now),week=eventWeekStart(today),add=n=>addCalendarDays(week,n);
  const ranges={today:[today,today],tomorrow:Array(2).fill(addCalendarDays(today,1)),weekend:[add(4),add(6)],next:[add(11),add(13)]};
  let [start,end]=tab==='Explore'&&ranges[when]||[today,'9999-12-31'];
  if(start<today)start=today;
  const list=events.flatMap(e=>{
    const schedule=eventSchedule(e),date=nextEventDate(schedule,start,end,now);
    return date?[{e,schedule,date,id:eventSlug(e)}]:[];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  const cards=items=>items.map(card).join('')||'<p>No matching upcoming events. <a href="#Explore">Explore events</a></p>';
  let html='<h1>'+tab+'</h1>';
  if(tab==='Home'){
    const ids=resolveWeeklyPicks(events,week,picks,now);
    const chosen=ids.map(id=>list.find(r=>r.id===id)).filter(Boolean);
    const filterOn=Object.keys(defaults).some(k=>prefs[k]!==defaults[k]);
    html='<h1>'+esc(city.name)+'</h1><small>'+dayLabel(today)+' · Family events</small>'+
      (chosen.length?'<h2>Weekend picks</h2><section class="picks">'+cards(chosen)+'</section>':'')+
      '<h2>'+(filterOn?'For you':'Coming up')+'</h2><p><a href="#Explore">'+(filterOn?'Edit filters':'Browse by date, area or price')+' →</a></p>'+
      cards(list.filter(r=>matches(r.e)&&!chosen.includes(r)).slice(0,10))+'<a class="action" href="#Explore">See all events →</a>';
  }else if(tab==='Explore'){
    html+=filters(true)+cards(list.filter(r=>matches(r.e)));
  }else if(tab==='Saved'){
    const items=list.filter(r=>saved.has(r.id));
    html+=items.length?cards(items):'<p>Tap the heart on an event to keep it here. <a href="#Explore">Find an outing →</a></p>';
    html+='<p class="hint">Saved on this device. Past events drop off automatically.</p>';
  }else if(tab==='Nearby'){
    html+='<p>Find the nearest area in this guide. Your coordinates stay on this device and aren’t saved.</p><button class="action" id="locate">Use my location</button><p role="status">'+esc(message)+'</p>'+
      dropdown('near','Or choose an area',{'':'Select area',...city.areas},near)+(near?'<h2>'+esc(city.areas[near])+'</h2>'+cards(list.filter(r=>r.e.region===near)):'');
  }else{
    html+='<a href="/app/?choose">Change city →</a><h2>My preferences</h2><p class="hint">Home and Explore remember these filters. Weekend picks always show the whole region.</p>'+filters(false)+
    dropdown('theme','Appearance',{day:'Day',night:'Night'},document.documentElement.dataset.theme)+
    '<h2>On this phone</h2><button data-install '+(matchMedia('(display-mode: standalone)').matches||navigator.standalone?'hidden':'')+'>Add to home screen</button><p class="hint">Calendar files include a reminder one hour before timed events. Check your calendar settings after import.</p><a href="'+city.origin+city.base+'">Visit the '+esc(city.name)+' website ↗</a>';
  }
  main.innerHTML=html;
  main.querySelectorAll('details').forEach(d=>d.open=opened.has(d.dataset.id));
  if(active)document.getElementById(active)?.focus({preventScroll:true});
}
main.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true},true);
main.onchange=({target:t})=>{
  if(t.id==='theme'){
    document.documentElement.dataset.theme=t.value;
    try{localStorage.setItem('whatsonnz-theme',t.value)}catch{}
  }else if(t.id==='when')when=t.value;
  else if(t.id==='near'){near=t.value;message=''}
  else if(Object.hasOwn(defaults,t.id)){prefs[t.id]=t.type==='checkbox'?t.checked:t.value;save('prefs',prefs)}
  render();
};
function locate(){
  const fail=()=>{message='Location unavailable. Choose an area below.';render()};
  if(!navigator.geolocation)return fail();
  message='Finding your area…';render();
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
    const distance=([,lat,lon])=>Math.hypot(lat-c.latitude,(lon-c.longitude)*Math.cos(c.latitude*Math.PI/180));
    const closest=[...city.centres].sort((a,b)=>distance(a)-distance(b))[0];
    if(!closest)return fail();
    near=closest[0];message='Closest area in this guide, based on area centres.';render();
  },fail,{timeout:10000});
}
function calendar({e,schedule,date,id}){
  const slot=schedule.find(p=>nextEventDate([p],date,date,Date.now())===date);
  const text=v=>String(v||'').replace(/\\/g,'\\\\').replace(/\r?\n|\r/g,'\\n').replace(/[,;]/g,'\\$&');
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Whats On NZ//EN','BEGIN:VEVENT','UID:'+id+'-'+date+'@whatsonnz.co.nz','DTSTAMP:'+stamp(Date.now()),'SUMMARY:'+text(e.title),'LOCATION:'+text(e.venue),'DESCRIPTION:'+text([e.time,e.url].filter(Boolean).join(' '))];
  if(slot?.opening){
    const start=aucklandInstant(date,slot.opening);
    lines.push('DTSTART:'+stamp(start));
    if(slot.closing){
      const end=slot.closing==="24:00:00"?aucklandInstant(addCalendarDays(date,1)):aucklandInstant(slot.closing<=slot.opening?addCalendarDays(date,1):date,slot.closing);
      if(end>start)lines.push('DTEND:'+stamp(end));
    }
    lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+text(e.title),'TRIGGER:-PT1H','END:VALARM');
  }else lines.push('DTSTART;VALUE=DATE:'+date.replaceAll('-',''));
  lines.push('END:VEVENT','END:VCALENDAR','');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}));a.download='outing.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
main.onclick=async event=>{
  const b=event.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(b.id==='reset'){prefs={...defaults};when='all';save('prefs',prefs);render()}
  if(b.id==='locate')locate();
  if(d.save!==undefined){
    const id=rows[d.save].id;
    if(saved.has(id))saved.delete(id);else saved.add(id);
    save('saved',[...saved]);b.setAttribute('aria-pressed',saved.has(id));
    if(saved.has(id))window.dispatchEvent(new Event('outing-saved'));
    if(tab==='Saved')render();
  }
  if(d.calendar!==undefined)calendar(rows[d.calendar]);
  if(d.share!==undefined){
    const {e,id}=rows[d.share],url=city.origin+city.base+'?e='+encodeURIComponent(id);
    try{if(navigator.share)await navigator.share({title:e.title,url});else{await navigator.clipboard.writeText(url);b.textContent='Copied!'}}
    catch(err){if(err.name!=='AbortError')window.prompt('Copy event link',url)}
  }
};
window.onhashchange=()=>{render();scrollTo(0,0)};
function status(msg=''){q('#status').textContent=navigator.onLine?msg:'Offline · Showing saved listings. Check times when connected.'}
window.onoffline=()=>status();
window.ononline=()=>{status();connect()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
refresh();status();
let started=false;
async function connect(){
  if(city.id!=='wellington'||started||!navigator.onLine)return;
  started=true;
  try{
    for(const lib of ['app','firestore']){
      if(window.firebase&&(lib==='app'||firebase.firestore))continue;
      await new Promise((resolve,reject)=>{
        const s=document.createElement('script');s.src='https://www.gstatic.com/firebasejs/10.12.0/firebase-'+lib+'-compat.js';
        s.onload=resolve;s.onerror=reject;document.head.append(s);
      });
    }
    const db=firebase.initializeApp(FIREBASE_CONFIG).firestore();
    const fail=()=>status('Live updates unavailable · Showing the last available listings.');
    editionCollection(db,'events').where('active','==',true).onSnapshot(s=>{
      live=s.docs.map(doc=>({...doc.data(),id:doc.id})).filter(belongsToEdition);
      save('live',live);refresh();
    },fail);
    editionCollection(db,'siteConfig').doc('about').onSnapshot(doc=>{
      picks=readWeeklyPicks(doc.data()?.weeklyPicks);save('picks',picks);render();
    },fail);
  }catch{started=false;status('Live updates unavailable · Showing the last available listings.')}
}
connect();
})();
