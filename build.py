"""Generate only public links. Never copy edition data or execute upstream code."""
from pathlib import Path
from html import escape
import json, re, sys

def directory(root):
    cards = []
    for file in sorted((root/'editions').glob('*/config.json')):
        city = json.loads(file.read_text())
        if city.get('status') != 'live':
            continue
        origin, base = city['origin'], city['base']
        if not re.fullmatch(r'https://(?:[a-z0-9-]+\.)+nz', origin) or base not in ('/', '/'+file.parent.name+'/'):
            raise ValueError('Invalid address for '+file.parent.name)
        name = escape(city['name'])
        url = origin+base
        places = ' · '.join(map(escape,city['areas'].values()))
        guides = [('this-weekend','This weekend'),('free-events','Free events'),('rainy-day-activities','Rainy days'),('school-holidays','School holidays'),('under-fives','Under fives')]
        links = ''.join(f'<a href="{url}{path}/">{title}</a>' for path,title in guides)
        cards.append(f'''<article><a class="city" href="{url}"><div><h2>{name}</h2><p>{places}</p></div><span aria-hidden="true">→</span></a>
        <nav aria-label="{name} guides">{links}</nav></article>''')
    if not cards:
        raise ValueError('No live editions')
    return '\n'.join(cards)

if __name__ == '__main__':
    here=Path(__file__).resolve().parent
    page=(here/'home.template').read_text().replace('@@CITIES@@', directory(Path(sys.argv[1])))
    (here/'index.html').write_text(page)
