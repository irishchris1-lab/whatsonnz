"""Assemble only published city editions into the national Pages artifact."""
from pathlib import Path
from html import escape
import hashlib, json, re, shutil, sys
from build import HERE, directory, editions
from publish import publish

root, out = map(Path,sys.argv[1:])
directory(root) # validate canonical URLs
(out/'app').mkdir(parents=True)
for name in ['index.html','install.js','install.css','app.css','app.js']:
    shutil.copy(HERE/name,out/name)

for n in (180,192,512):
    shutil.copy(HERE/'artwork'/f'pin{n}.png', out/f'pin{n}.png')
    # Keep existing icon URLs working for older installed clients.
    shutil.copy(out/f'pin{n}.png', out/f'icon{n}.png')
manifest=dict(name='What’s On NZ',short_name='What’s On NZ',id='/app/',start_url='/app/',scope='/',display='standalone',
              background_color='#f8f6ef',theme_color='#073e42',icons=[
              dict(src=f'/pin{n}.png',sizes=f'{n}x{n}',type='image/png',purpose=purpose) for n in (192,512) for purpose in ('any','maskable')])
(out/'manifest.webmanifest').write_text(json.dumps(manifest))
shared=root/'js'
edition=(shared/'edition.js').read_text()
assert 'startsWith(EDITION.base)' in edition
edition=edition.replace('startsWith(EDITION.base)',"startsWith('/app/'+EDITION.id+'/')")
planner=(shared/'planner.js').read_text().replace('Install web app','Add to home screen')
# Bundle the same navigation without importing the guide's planner state.
(out/'menu.js').write_text(planner.split('// Shared platform menu (also bundled independently for the directory and app).\n',1)[1])
young=re.search(r'function forYoung\(ev\) \{.*?\n\}',planner,re.S).group()
(out/'shared.js').write_text('\n'.join([edition,*[(shared/file).read_text() for file in ('event-dates.js','event-catalogue.js')],young]))
links=[]
template=(HERE/'app.template').read_text()
cities=editions(root)
publish(root,out,cities)
for key,city in cities.items():
    if city['status']!='live': continue

    assert re.fullmatch('[a-z][a-z0-9-]*',key)
    dest=out/'app'/key
    dest.mkdir()
    config={k:city[k] for k in ('name','origin','areas','groups','centres','base')}
    config.update(id=key,preview=False)
    data=shared if key=='wellington' else out/key/'js'
    shutil.copy(data/'events-data.js',dest/'events.js')
    links.append(f'<a class="action" data-city="{key}" href="/app/{key}/">{escape(city["name"])} →</a>')
    body=f'<script id="editionConfig" type="application/json">{json.dumps(config).replace("<", chr(92)+"u003c")}</script>'
    body+='<script src="/shared.js"></script><script src="./events.js"></script><script src="/app.js"></script>'
    (dest/'index.html').write_text(template.replace('@@BODY@@',body))
(out/'app/index.html').write_text(template.replace('@@BODY@@','<section id="choose"><h1>Choose your city</h1>'+''.join(links)+'</section>'))
sw=(HERE/'sw.js').read_text()
version=hashlib.sha256(sw.encode())
urls=[]
for path in sorted(out.rglob('*')):
    if path.is_file():
        url='/'+path.relative_to(out).as_posix()
        urls.append(url.removesuffix('index.html'))
        version.update(url.encode()+path.read_bytes())
(out/'sw.js').write_text(sw.replace('@@HASH@@',version.hexdigest()[:16]).replace('/*URLS*/',json.dumps(urls)))
