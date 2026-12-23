"""Exercise the static public guides in Chromium before uploading to Pages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import subprocess, threading, tempfile, sys, shutil
from pathlib import Path
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
dir=Path(sys.argv[1])
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(dir)))
threading.Thread(target=server.serve_forever,daemon=True).start()
chrome=shutil.which('google-chrome') or shutil.which('chromium')
for city in ('auckland','christchurch','tauranga'):
    for prefix,marker in [('', 'data-event-id="'),('app/','aria-current="page"')]:
        route=f'/{prefix}{city}/'
        with tempfile.TemporaryDirectory() as profile:
            result=subprocess.run([chrome,'--headless','--disable-gpu','--disable-background-networking','--window-size=390,850','--user-data-dir='+profile,'--virtual-time-budget=3500','--dump-dom',f'http://127.0.0.1:{server.server_port}'+route],capture_output=True,text=True,timeout=35)
            if marker not in result.stdout and not (not prefix and 'class="no-results"' in result.stdout):
                print(result.stderr[-1400:])
                raise RuntimeError('Missing rendered content on '+route)
            print(route,'loaded')
server.shutdown()
