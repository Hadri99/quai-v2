# Faux Telegram pour l'essai : le contenu de la liste est lu dans liste.txt
import json,http.server,urllib.parse
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        f=dict(urllib.parse.parse_qsl(s.rfile.read(int(s.headers.get('Content-Length') or 0)).decode()))
        if s.path.endswith('/editMessageText'): open('liste.txt','w',encoding='utf8').write(f['text'])
        t=open('liste.txt',encoding='utf8').read()
        b=json.dumps({'ok':True,'result':{'id':-1,'type':'supergroup','pinned_message':{'message_id':1,'from':{'id':42},'text':t}}}).encode()
        s.send_response(200);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
http.server.ThreadingHTTPServer(('0.0.0.0',8080),H).serve_forever()
