"""Render live city guides and an explicit allowlist of non-interactive announcements."""
from pathlib import Path
from html import escape
from urllib.parse import quote
import json, re, sys

HERE = Path(__file__).resolve().parent
ANNOUNCED = ('auckland','christchurch','tauranga')
GUIDES = [('this-weekend','This weekend'),('free-events','Free events'),('rainy-day-activities','Rainy days'),('school-holidays','School holidays'),('under-fives','Under fives')]

def art(key):
    file = HERE/'artwork'/(key+'.svg')
    return file.read_text() if file.is_file() else ''

def directory(root):
    cities = {f.parent.name:json.loads(f.read_text()) for f in sorted((root/'editions').glob('*/config.json'))}
    cards, soon = [], []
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
        links = ''.join(f'<a href="{url}{path}/">{title}</a>' for path,title in GUIDES)
        label = escape(city['label'].split(' / ')[0])
        cards.append(f'''<article class="region">
        <div class="feature">
          <a class="city" href="{url}">
            <div class="copy"><span class="kicker">{label} · Regional guide</span>
            <h2>{name}</h2><span class="go">Explore events <span aria-hidden="true">→</span></span></div>
            {art(key)}
          </a>
          <nav class="guides" aria-label="{name} guides">{links}</nav>
        </div>
        <details><summary>Browse {name} by area</summary>
        <nav class="area-links" aria-label="Areas in {name}">{places}</nav></details>
        </article>''')
    if not cards:
        raise ValueError('No live editions')
    upcoming = '<section class="soon"><h2>Coming soon</h2><ul>'+''.join(soon)+'</ul></section>' if soon else ''
    return '\n'.join(cards), upcoming

if __name__ == '__main__':
    root=Path(sys.argv[1])
    cards,soon=directory(root)
    css=(root/'css/guide.css').read_text()
    masthead=next(line.strip() for line in (root/'templates/home.html').read_text().splitlines() if '<div class="masthead-top">' in line)
    top=masthead.replace('@@label@@','Aotearoa / New Zealand')
    assert 'data-mode="night"' in top and 'data-mode="day"' in top
    page=(HERE/'home.template').read_text().replace('@@GUIDE_CSS@@',css).replace('@@MASTHEAD_TOP@@',top).replace('@@SOON@@',soon).replace('@@CITIES@@',cards)
    assert '@@' not in page
    (HERE/'index.html').write_text(page)
