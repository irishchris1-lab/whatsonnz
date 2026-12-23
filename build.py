"""Render live city guides and an explicit allowlist of non-interactive announcements."""
from pathlib import Path
from html import escape
from urllib.parse import quote
import json, re, sys

HERE = Path(__file__).resolve().parent
ANNOUNCED = ('auckland','christchurch','tauranga')
GUIDES = [('this-weekend','This weekend'),('free-events','Free events'),('rainy-day-activities','Rainy days'),('school-holidays','School holidays'),('under-fives','Under fives')]

ICONS = {
    'this-weekend':'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4',
    'free-events':'M3 4h10l9 9-9 9-10-10zM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
    'rainy-day-activities':'M2 12a10 10 0 1 1 20 0q-2-2-5 0-5-2-10 0-3-2-5 0M12 11v8a2 2 0 0 0 4 0',
    'school-holidays':'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    'under-fives':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 3q-4 5 1 4M9 11v1m6-1v1M9 15q3 4 6 0',
    'saved':'M12 21 3 12C-2 4 7 0 12 6C17 0 26 4 21 12Z'
}
def icon(key):
    return f'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="{ICONS[key]}"/></svg>'

def art(key):
    file = HERE/'artwork'/(key+'.svg')
    return file.read_text() if file.is_file() else ''

def editions(root):
    cities = {f.parent.name:json.loads(f.read_text()) for f in sorted((root/'editions').glob('*/config.json'))}
    for key in ANNOUNCED:
        if (HERE/'events'/(key+'.json')).exists():
            cities[key].update(status='live',origin='https://whatsonnz.co.nz',email=cities['wellington']['email'])
        else:
            cities[key]['status']='preview'
    return {k:cities[k] for k in ('wellington', *ANNOUNCED)}

def directory(root):
    cities=editions(root)
    cards, soon, jumps = [], [], []
    for key in ANNOUNCED:
        if cities.get(key,{}).get('status') == 'preview':
            name=escape(cities[key]['name'])
            soon.append(f'<li>{art(key)}<h3>{name}</h3></li>')
    for key, city in cities.items():
        if city.get('status') != 'live':
            continue
        origin, base = city['origin'], city['base']
        if not re.fullmatch(r'https://(?:[a-z0-9-]+\.)+nz', origin or '') or base not in ('/', '/'+key+'/'):
            raise ValueError('Invalid address for '+key)
        name, url = escape(city['name']), origin+base
        places = ''.join(f'<a href="{url}?r={quote(k,safe="")}"><span class="row-title">{escape(v)}</span><span aria-hidden="true">→</span></a>' for k,v in city['areas'].items())
        links = ''.join(f'<a href="{url}{path}/">{icon(path)}{title}</a>' for path,title in GUIDES)
        links += f'<a href="/app/{key}/#Saved">{icon("saved")}Saved outings</a>'
        label = escape(city['label'].split(' / ')[0])
        if label==name: label=escape(city['label'].split(' / ')[-1])
        jumps.append(f'<a href="#{key}">{name}</a>')
        cards.append(f'''<article class="region" id="{key}">
        <div class="feature">
          <a class="city" href="{url}">
            <div class="copy"><span class="kicker">{label}</span>
            <h2>{name}</h2><span class="go"><span>Explore events</span><span aria-hidden="true">→</span></span></div>
            {art(key)}
          </a>
          <nav class="guides" aria-label="{name} guides">{links}</nav>
        </div>
        <details><summary>Browse by area</summary>
        <nav class="area-links" aria-label="Areas in {name}">{places}</nav></details>
        </article>''')
    if not cards:
        raise ValueError('No live editions')
    upcoming = '<section class="soon"><h2>Coming soon</h2><ul>'+''.join(soon)+'</ul></section>' if soon else ''
    cards.insert(0,'<nav class="jump" aria-label="Jump to city">'+''.join(jumps)+'</nav>')
    return '\n'.join(cards), upcoming

if __name__ == '__main__':
    root=Path(sys.argv[1])
    cards,soon=directory(root)
    css=(root/'css/guide.css').read_text()
    masthead=next(line.strip() for line in (root/'templates/home.html').read_text().splitlines() if '<div class="masthead-top">' in line)
    top=masthead.replace('<span>@@label@@</span>', '<span class="brand">What’s On <b>NZ</b></span>')
    assert 'data-mode="night"' in top and 'data-mode="day"' in top
    page=(HERE/'home.template').read_text().replace('@@GUIDE_CSS@@',css).replace('@@MASTHEAD_TOP@@',top).replace('@@SOON@@',soon).replace('@@CITIES@@',cards)
    assert '@@' not in page
    (HERE/'index.html').write_text(page)
