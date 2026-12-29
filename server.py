from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
import json,mimetypes,urllib.parse,sys,webbrowser,threading,urllib.request
ROOT=Path(__file__).resolve().parent
HOST="127.0.0.1"
PORT=int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 43871
BASE=f'http://{HOST}:{PORT}/'
paths={'/'+rel: ROOT/rel for rel in json.loads((ROOT/'public-files.json').read_text())}
paths.update({'/':ROOT/'index.html','/local.js':ROOT/'local.js','/favicon.ico':ROOT/'img/kabutoshi.webp','/preview.png':ROOT/'preview.png'})
for name,file in list(paths.items()):
 if name.endswith('.html'):paths[name[:-5]]=file
 if name.startswith('/api/') and name.endswith('.json'):paths[name[:-5]]=file
class Local(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_HEAD(self): self.do_GET()
 def do_GET(self):
  if self.headers.get('Host','') not in [f'localhost:{PORT}',f'{HOST}:{PORT}']:return self.send_error(403)
  p=urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
  if p!='/' and p.endswith('/') and p.rstrip('/') in paths:
   self.send_response(302);self.send_header('Location',p.rstrip('/'));self.end_headers();return
  file=paths.get(p)
  if not file or not file.is_file():return self.send_error(404)
  mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.json':'application/json','.svg':'image/svg+xml','.bin':'application/octet-stream'}.get(file.suffix,mimetypes.guess_type(str(file))[0] or 'application/octet-stream')
  if p.startswith('/i/') and file.suffix=='':mime=file.with_suffix('.mime').read_text().strip()
  if mime.startswith('text/') or mime=='application/json':mime+='; charset=utf-8'
  data=file.read_bytes()
  self.send_response(200)
  self.send_header('Content-Type',mime)
  self.send_header('Content-Length',str(len(data)))
  self.send_header('X-Kabutoshi-Preview','1')
  self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; form-action 'none'; object-src 'none'; base-uri 'none'")
  self.send_header('Referrer-Policy','no-referrer')
  self.send_header('Cache-Control','no-cache')
  self.end_headers()
  if self.command!='HEAD':
   try:self.wfile.write(data)
   except (ConnectionError,OSError):pass
 def do_POST(self):self.send_error(405,'Read-only archive')
if __name__=='__main__':
 try:server=ThreadingHTTPServer((HOST,PORT), Local)
 except OSError:
  if urllib.request.urlopen(BASE,timeout=2).headers.get('X-Kabutoshi-Preview')=='1':
   webbrowser.open(BASE);sys.exit()
  raise
 if '--open' in sys.argv:threading.Timer(.6,webbrowser.open,[BASE]).start()
 print(BASE,flush=True)
 try:server.serve_forever()
 except KeyboardInterrupt:pass
 finally:server.server_close()
