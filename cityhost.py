"""Compile one GitHub Pages root from a validated national build. Never edit the source artifact."""
import json, re, shutil, sys
from pathlib import Path
from urllib.parse import urlsplit
from html.parser import HTMLParser

NATIONAL = 'https://whatsonnz.co.nz'
CITIES = ('auckland','christchurch','tauranga')

class Assets(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for k,v in attrs:
            if k in ('href','src') and v and not urlsplit(v).scheme and not v.startswith('#'):
                path = urlsplit(v).path.lstrip('/')
                assert '..' not in Path(path).parts
                target = self.root/path
                assert target.is_file() or (target/'index.html').is_file(), v

def build(source, city, dest):
    if city not in CITIES or dest.exists():
        raise ValueError('Expected a supported city and a fresh destination')
    base = '/'+city+'/'
    host = 'https://'+city+'.whatsonnz.co.nz'
    src = source/city
    dest.mkdir(parents=True)
    for folder in ('css','js'):
        shutil.copytree(src/folder,dest/folder)
    for file in ('guide.svg','outing.svg'):
        shutil.copy(src/file,dest/file)
    for n in (180,192,512):
        shutil.copy(source/f'icon{n}.png',dest)
    edition = dest/'js/edition.js'
    old = "(EDITION.id === 'wellington' ? '/' : '/' + EDITION.id + '/')"
    assert old in edition.read_text()
    edition.write_text(edition.read_text().replace(old,"'/' || EDITION.id !== "+json.dumps(city)))
    events = dest/'js/events-data.js'
    prefix = 'const STATIC_EVENTS = '
    data = json.loads(events.read_text().split(prefix,1)[1].strip()[:-1])
    ids = set()
    for event in data:
        assert event['edition']==city and event['publicId'] not in ids
        ids.add(event['publicId'])
        if event.get('img','').startswith(base):
            event['img']='/'+event['img'][len(base):]
            assert (dest/event['img'][1:]).is_file()
    events.write_text(prefix+json.dumps(data,ensure_ascii=False)+';\n')
    urls=[]
    for page in sorted(src.rglob('index.html')):
        rel = page.relative_to(src)
        assert 'admin' not in rel.parts
        out = dest/rel
        out.parent.mkdir(exist_ok=True)
        html = page.read_text().replace(NATIONAL+base,host+'/')
        html = html.replace('href="'+base,'href="/').replace('"base": "'+base+'"','"base": "/"')
        html = html.replace('href="/app/', 'href="'+NATIONAL+'/app/')
        # App installation and saved outings stay on their original origin.
        html = html.replace('<link rel="manifest" href="/manifest.webmanifest">','')
        html = html.replace('<script src="/install.js" defer></script>','')
        url = host+'/'+str(rel).removesuffix('index.html')
        assert f'rel="canonical" href="{url}"' in html
        cfg = json.loads(re.search(r'id="editionConfig">(.+?)</script>', html)[1])
        assert cfg['id']==city and cfg['base']=='/' and not cfg['preview']
        out.write_text(html)
        urls.append(url)
    assert ids and host+'/' in urls
    checker = Assets()
    checker.root = dest
    for page in dest.rglob('index.html'):
        checker.feed(page.read_text())
    (dest/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+host+'/sitemap.xml\n')
    (dest/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+u+'</loc></url>' for u in urls)+'</urlset>')
    print(host,len(ids),'events,',len(urls),'pages')

if __name__=='__main__':
    build(Path(sys.argv[1]),sys.argv[2],Path(sys.argv[3]))
