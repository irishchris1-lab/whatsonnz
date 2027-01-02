"""Publish static national editions using the Wellington guide compiler."""
import importlib.util, json, re, shutil, tempfile
from pathlib import Path
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from build import HERE

PICKS_BY_WEEK = {
 '2026-12-21': {
    'auckland': ['motat-summer-holiday-2026','rodney-play-passport-2026','auckland-smash-northern-brave-2026'],
    'christchurch': ['air-force-museum-summer-trail-2026','still-life-studio-2026','riccarton-market-summer-2026'],
    'tauranga': ['tauranga-summer-carnival-2026','surfbreaker-triathlon-2026','papamoa-community-market-summer-2026']
 },
 '2026-12-28': {
    'auckland': ['march-triceratops-auckland-museum-2026','glenbrook-steam-train-summer-2026','rodney-play-passport-2026'],
    'christchurch': ['christchurch-nye-kids-countdown-2026','air-force-museum-summer-trail-2026','riccarton-market-summer-2026'],
    'tauranga': ['tauranga-summer-carnival-2026','mclaren-falls-summer-scavenger-hunt-2026','papamoa-community-market-summer-2026']
 },
 '2027-01-04': {
    'auckland': ['motat-summer-holiday-2026','rodney-play-passport-2026','march-triceratops-auckland-museum-2026'],
    'christchurch': ['ninja-run-christchurch-2027','air-force-museum-summer-trail-2026','riccarton-market-summer-2026'],
    'tauranga': ['mind-the-gap-incubator-2026','papamoa-community-market-summer-2026','mclaren-falls-summer-scavenger-hunt-2026']
 }
}

def publish(root,out,cities):
    today = datetime.now(ZoneInfo('Pacific/Auckland')).date()
    week = (today - timedelta(days=today.weekday())).isoformat()
    picks = PICKS_BY_WEEK.get(week, {})
    spec=importlib.util.spec_from_file_location('compiler',root/'scripts/build-guides.py')
    compiler=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(compiler)
    compiler.CONFIGS=cities
    sites={k:c['base'] for k,c in cities.items() if c['status']=='live'}
    host='https://whatsonnz.co.nz'
    urls=[host+'/']
    for key,base in sites.items():
        if key=='wellington': continue
        city=cities[key]
        assert city['origin']==host and base=='/'+key+'/'
        dest=out/key
        # Stage the shared compiler output privately and copy only public assets.
        with tempfile.TemporaryDirectory() as tmp:
            compiler.generate(key,city,Path(tmp),sites,False)
            src=Path(tmp)/key
            shutil.copytree(src/'css',dest/'css')
            (dest/'js').mkdir()
            for name in ('edition','event-catalogue','event-dates','planner','script'):
                code=(src/'js'/(name+'.js')).read_text().replace('welly-theme','whatsonnz-theme')
                if name=='script':
                    code=code[code.index('const MONTHS_FULL'):]
                    code=code[:code.index('    // Install banner')]+code[code.index('\n  }',code.index('    // Install banner')):]
                    code=code[:code.index('  let firebaseReady')]+'  const firebaseReady = false;\n'+code[code.index('  const EVENT_TYPE_MAP'):]
                    code=code[:code.index('  function loadFirestoreEvents()')]+code[code.index('  function showToast('):]
                if name=='planner':
                    code=code.replace('Install web app','Add to home screen')
                    code=re.sub(r"(?m)^.*byID\('installGuide'\).*?$",'',code)
                if name=='edition':
                    code=code.split('// Shared Firebase')[0]
                (dest/'js'/(name+'.js')).write_text(code)
            for f in src.rglob('index.html'):
                relative=f.relative_to(src)
                if 'admin' in relative.parts: continue
                page=f.read_text().replace('welly-theme','whatsonnz-theme')
                page=re.sub(r'<script src="https://www.gstatic.com/firebasejs/[^"]+"></script>','',page)
                page=re.sub(r"<script>\s+if \('serviceWorker' in navigator\).*?</script>",'<script src="/install.js" defer></script>',page,flags=re.S)
                page=page.replace('</head>','<link rel="stylesheet" href="/install.css"></head>')
                page=page.replace('href="manifest.json"','href="/manifest.webmanifest"').replace('icons/apple-touch-icon.png','/pin180.png').replace('icons/favicon-32.png','/pin192.png').replace('icons/icon-192.png','/pin192.png').replace(base+'icons/icon-512.png','/pin512.png')
                page=re.sub(r'<details class="join" id="join">.*?</details>','<div id="join" hidden></div>',page,flags=re.S)
                page=re.sub(r'<div id="installBanner".*?(?=<nav class="guides")', '',page,flags=re.S)
                page=page.replace('<button id="installGuide" hidden>Add to home screen</button>',f'<a href="/app/{key}/">Plan outings</a>')
                page=page.replace('a local whānau','a New Zealand whānau')
                page=re.sub(r'<nav class="edition-links".*?</nav>', '', page, flags=re.S)
                target=dest/relative
                target.parent.mkdir(exist_ok=True)
                target.write_text(page)
                url=host+base+('' if f.parent==src else f.parent.name+'/')
                assert f'rel="canonical" href="{url}"' in page
                urls.append(url)
        shutil.copy(HERE/'artwork'/(key+'-outing.svg'),dest/'outing.svg')
        records=json.loads((HERE/'events'/(key+'.json')).read_text())
        assert set(picks.get(key, [])).issubset({e['publicId'] for e in records})
        for event in records:
            assert event['edition']==key and event['region'] in city['areas']
            if event['publicId'] in picks.get(key, []):
                # Preserve credited event artwork. No generic illustrations on event cards.
                event.update(pick=True,pickWeek=week)
        shutil.copy(HERE/'artwork'/(key+'.svg'), dest/'guide.svg')
        (dest/'js/events-data.js').write_text('const STATIC_EVENTS = '+json.dumps(records,ensure_ascii=False)+';\n')
    (out/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+host+'/sitemap.xml\n')
    (out/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+u+'</loc></url>' for u in urls)+'</urlset>')
