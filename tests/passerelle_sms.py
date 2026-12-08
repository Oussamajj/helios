#!/usr/bin/env python3
"""Vérifie le contrat SMS du mode opérationnel via un récepteur HTTP local."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from queue import Queue
import json
import re
import secrets
import tempfile
import threading
from parcours import Session, services

def run():
    messages = Queue()
    token = secrets.token_urlsafe(30)
    class Receiver(BaseHTTPRequestHandler):
        def do_POST(self):
            if self.headers.get('Authorization') != 'Bearer '+token:
                self.send_error(403)
                return
            event = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            messages.put((event, self.headers.get('Idempotency-Key')))
            self.send_response(204)
            self.end_headers()

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(('127.0.0.1',0),Receiver) as server:
        worker=threading.Thread(target=server.serve_forever,daemon=True)
        worker.start()
        try:
            config={'HELIOS_DEMO':'false','ADMIN_PHONE':'+212600000099',
                    'ADMIN_PASSWORD':secrets.token_urlsafe(22), 'WEBHOOK_TOKEN':token,
                    'DELIVERY_SECRET':secrets.token_urlsafe(32),
                    'SMS_WEBHOOK_URL':f'http://127.0.0.1:{server.server_port}/messages'}
            with tempfile.TemporaryDirectory(prefix='helios-sms-') as tmp, services(Path(tmp),config) as base:
                client=Session(base)
                assert client.api('/auth/config')=={'demo':False}
                phone='+212600000098'
                challenge=client.api('/auth/register',{'name':'Test SMS','phone':phone,'password':secrets.token_urlsafe(15)})
                assert 'demoCode' not in challenge
                otp,_=messages.get(timeout=10)
                assert otp['to']==phone
                code=re.search(r'\b\d{6}\b',otp['message']).group()
                client.api('/auth/verify',{'challenge':challenge['challenge'],'code':code})
                client.api('/projects',{'title':'Banc de validation','kind':'MAINTENANCE','city':'Rabat','address':'Site test','description':'Essai du relais'})
                notification,key=messages.get(timeout=55)
                assert notification['to']==config['ADMIN_PHONE'] and 'Demande enregistrée' in notification['message']
                assert key.startswith('notice-')
                print('OK · mode opérationnel, OTP transmis au récepteur local et notification SMS adressée à l’administration')
        finally:
            server.shutdown()
            worker.join()

if __name__=='__main__':
    run()

