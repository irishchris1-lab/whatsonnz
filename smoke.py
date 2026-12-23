"""Exercise the static public guides in Chromium before uploading to Pages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import subprocess, threading, tempfile, sys, shutil
from pathlib import Path
# Inject the interaction check into local HTTP responses only.
probe = b"""<script>
window.addEventListener('load',()=>{
  const q=s=>document.querySelector(s), btn=q('#menuToggle'), drawer=q('#platformMenu');
  const click=label=>Array.from(drawer.querySelectorAll('.row')).find(el=>el.firstChild.textContent===label).click();
  btn.click();
  if(!drawer.open || !btn.getClientRects().length) return;
  click('Add to home screen');
  const help=q('dialog[open] form[method="dialog"] button');
  if(!help || drawer.open || !q('#install-help li') || !q('#install-help img')) return;
  help.click();
  btn.click();
  click('Contact us');
  if(!drawer.querySelector('a[href^="mailto:"]')) return;
  drawer.querySelector('.back').click();
  click('Switch location');
  if(drawer.querySelectorAll('.row').length!==4) return;
  drawer.querySelector('.back').click();
  if(q('#suggest')){
    if(!drawer.querySelector('a[href$="?s=about"]')) return;
    click('Suggest an event');
    if(!q('#suggest').open || drawer.open) return;
  } else {
    click('About');
    if(!drawer.querySelector('p')) return;
    drawer.querySelector('.back').click();
    if(location.pathname.startsWith('/app/') && q('#editionConfig')){
      if(!drawer.querySelector('a[href$="#suggest"]')) return;
    } else {
      click('Suggest an event');
      if(drawer.querySelectorAll('a[href$="#suggest"]').length!==4) return;
    }
    drawer.querySelector('.dismiss').click();
  }
  document.body.dataset.navigation='passed';
});
</script>"""
class Quiet(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.endswith('/'):
            html=(Path(self.translate_path(self.path))/'index.html').read_bytes()
            data=html.replace(b'</body>',probe+b'</body>')
            self.send_response(200)
            self.send_header('Content-Type','text/html')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()
    def log_message(self,*args): pass
dir=Path(sys.argv[1])
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(dir)))
threading.Thread(target=server.serve_forever,daemon=True).start()
chrome=shutil.which('google-chrome') or shutil.which('chromium')
routes = [('/', 'class="directory"'),('/app/', 'id="choose"'),('/app/wellington/', 'aria-current="page"')]
for city in ('auckland','christchurch','tauranga'):
    routes.extend([(f'/{city}/', 'data-event-id="'), (f'/app/{city}/', 'aria-current="page"')])
for route,marker in routes:
    with tempfile.TemporaryDirectory() as profile:
        result=subprocess.run([chrome,'--headless','--disable-gpu','--disable-background-networking','--window-size=390,850','--user-data-dir='+profile,'--virtual-time-budget=3500','--dump-dom',f'http://127.0.0.1:{server.server_port}'+route],capture_output=True,text=True,timeout=35)
        if 'data-navigation="passed"' not in result.stdout:
            raise RuntimeError('Menu interaction failed on '+route)
        if marker not in result.stdout and not (not route.startswith('/app/') and 'class="no-results"' in result.stdout):
            print(result.stderr[-1400:])
            raise RuntimeError('Missing rendered content on '+route)
        print(route,'loaded')
server.shutdown()
