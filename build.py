"""Generate only public links. Never copy edition data or execute upstream code."""
from pathlib import Path
from html import escape
import json, re, sys

def directory(root):
    cards, nav = [], []
    for file in sorted((root/'editions').glob('*/config.json')):
        city = json.loads(file.read_text())
        if city.get('status') != 'live':
            continue
        origin, base = city['origin'], city['base']
        if not re.fullmatch(r'https://(?:[a-z0-9-]+\.)+nz', origin) or base not in ('/', '/'+file.parent.name+'/'):
            raise ValueError('Invalid address for '+file.parent.name)
        name = escape(city['name'])
        url = origin+base
        nav.append(f'<a href="{url}">{name} events</a>')
        places = ''.join(f'<a href="{url}?r={escape(k)}"><span class="row-title">{escape(v)}</span><span aria-hidden="true">→</span></a>' for k,v in city['areas'].items())
        label = escape(city['label'])
        guides = [('this-weekend','This weekend'),('free-events','Free events'),('rainy-day-activities','Rainy days'),('school-holidays','School holidays'),('under-fives','Under fives')]
        links = ''.join(f'<a href="{url}{path}/">{title}</a>' for path,title in guides)
        cards.append(f'''<article class="region">
        <a class="region-title" href="{url}"><div><small>{label}</small><h2>{name}</h2></div><span class="primary">View all events <span aria-hidden="true">→</span></span></a>
        <nav class="guides" aria-label="{name} guides">{links}</nav>
        <h3>Browse by area</h3>
        <nav class="area-links" aria-label="Areas in {name}">{places}</nav></article>''')
    if not cards:
        raise ValueError('No live editions')
    return '\n'.join(cards), ''.join(nav)

if __name__ == '__main__':
    here=Path(__file__).resolve().parent
    root=Path(sys.argv[1])
    cards,nav=directory(root)
    css=(root/'css/guide.css').read_text()
    masthead=next(line.strip() for line in (root/'templates/home.html').read_text().splitlines() if '<div class="masthead-top">' in line)
    top=masthead.replace('@@label@@','Aotearoa / New Zealand')
    assert 'data-mode="night"' in top and 'data-mode="day"' in top
    page=(here/'home.template').read_text().replace('@@GUIDE_CSS@@',css).replace('@@MASTHEAD_TOP@@',top).replace('@@NAV@@',nav).replace('@@CITIES@@',cards)
    assert '@@' not in page
    (here/'index.html').write_text(page)
