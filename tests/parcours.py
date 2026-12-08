#!/usr/bin/env python3
"""Vérification de bout en bout sur trois processus et trois bases temporaires."""
import contextlib
import datetime as dt
import http.cookiejar
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[1]

class Session:
    def __init__(self, base):
        self.base = base
        self.http = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def api(self, path, body=None, expected=200, method=None):
        req = urllib.request.Request(self.base + '/api' + path,
            data=None if body is None else json.dumps(body).encode(),
            headers={'Content-Type': 'application/json'}, method=method)
        try:
            response = self.http.open(req, timeout=20)
        except urllib.error.HTTPError as ex:
            response = ex
        with response:
            result = json.loads(response.read())
            assert response.status == expected, (path, response.status, result, expected)
            return result

    def login(self, role_number):
        return self.api('/auth/login', {'phone': f'+21260000000{role_number}', 'password': 'Helios-Demo-2026'})

@contextlib.contextmanager
def services(data, config=None):
    procs, logs = [], []
    with contextlib.ExitStack() as stack:
        ports = {}
        for service in ('identity','inventory','projects'):
            s = stack.enter_context(socket.socket())
            s.bind(('127.0.0.1',0))
            ports[service] = s.getsockname()[1]
    env = {**os.environ, 'HELIOS_DEMO':'true', 'HELIOS_DATA':str(data),
           'HELIOS_WEB':str(ROOT/'frontend/dist'), 'BIND_ADDRESS':'127.0.0.1',
           'TZ':'Africa/Casablanca', 'SMS_WEBHOOK_URL':'', 'DELIVERY_SECRET':'', 'COOKIE_SECURE':'false'}
    env.update(config or {})
    for name,port in ports.items():
        env[name.upper()+'_PORT'] = str(port)
        env[name.upper()+'_URL'] = f'http://127.0.0.1:{port}'
    base = env['PROJECTS_URL']
    try:
        for name in ports:
            log = (data/(name+'.log')).open('a')
            logs.append(log)
            procs.append(subprocess.Popen(['java','-Xms32m','-Xmx160m','-jar',str(ROOT/'lib'/(name+'.jar'))],env=env,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT))
        limit = time.monotonic()+90
        while time.monotonic()<limit:
            if any(p.poll() is not None for p in procs):
                raise RuntimeError('Un microservice a quitté le test.')
            try:
                admin = Session(base)
                if env['HELIOS_DEMO']=='true':
                    admin.login(1)
                else:
                    admin.api('/auth/login',{'phone':env['ADMIN_PHONE'],'password':env['ADMIN_PASSWORD']})
                admin.api('/stock')
                admin.api('/projects')
                break
            except (OSError, AssertionError, ValueError):
                time.sleep(.5)
        else:
            raise RuntimeError('Démarrage des services expiré.')
        yield base
    except Exception:
        for log in logs:
            log.flush()
            print(Path(log.name).read_text()[-2200:])
        raise
    finally:
        for p in procs:
            p.terminate()
        for p in procs:
            try:
                p.wait(timeout=12)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait()
        for log in logs:
            log.close()

def exercise(base):
    admin, manager, tech, client, outsider = [Session(base) for _ in range(5)]
    for actor,n in [(admin,1),(manager,2),(tech,3),(outsider,6)]:
        actor.login(n)
    challenge=client.api('/auth/register',{'name':'Client essais','phone':'+212677110022','password':'MotDePasse-Test10'})
    wrong='000000' if challenge['demoCode']!='000000' else '000001'
    client.api('/auth/verify',{'challenge':challenge['challenge'],'code':wrong},400)
    client.api('/auth/verify',{'challenge':challenge['challenge'],'code':challenge['demoCode']})
    assert client.api('/projects')==[]
    client.api('/team',expected=403)
    client.api('/stock',expected=403)
    print('OK · inscription, OTP et cloisonnement des rôles', flush=True)

    def create(kind):
        return client.api('/projects',{'kind':kind,'title':'Mission de recette','address':'8, rue du Soleil','city':'Rabat','description':'Parcours de vérification','power':'10'})['id']
    def act(actor,pid,verb,expected=200,**extra):
        path='/projects/'+pid
        rev=admin.api(path)['revision']
        return actor.api(path+'/actions/'+verb,{'revision':rev,**extra},expected)
    install=create('INSTALLATION')
    outsider.api('/projects/'+install,expected=404)
    tech.api('/projects/'+install,expected=404)
    act(admin,install,'assign',manager_id='manager')
    act(manager,install,'quote',study='Étude validée',total='12345.67')
    act(client,install,'accept')
    act(client,install,'pay',reference='VIR-01')
    act(admin,install,'rejectPayment',note='Référence à rectifier')
    act(client,install,'pay',reference='VIR-02')
    act(admin,install,'confirm')
    act(admin,install,'confirm',409)
    assert admin.api('/projects/'+install)['paid']==2469.13
    slot=(dt.date.today()+dt.timedelta(days=14)).isoformat()+'T11:00'
    act(manager,install,'plan',scheduled_at=slot,crew=['tech','tech2'])
    maintenance=create('MAINTENANCE')
    act(admin,maintenance,'assign',manager_id='manager')
    plan={'study':'Mesure de rendement','total':'800','scheduled_at':slot,'crew':['tech']}
    act(manager,maintenance,'plan',409,**plan)
    assert not admin.api('/projects/'+maintenance)['crew']
    act(tech,install,'start')
    parts=tech.api('/stock')['parts']
    part=next(p for p in parts if p['id']=='module')
    b={'project_id':install,'part_id':part['id'],'qty':2,'request_key':str(uuid.uuid4())}
    order=tech.api('/stock/orders',b)['id']
    assert tech.api('/stock/orders',b)['id']==order
    for _ in range(2):
        admin.api('/stock/orders/'+order+'/approve',{})
    assert next(x for x in admin.api('/stock')['parts'] if x['id']==part['id'])['on_hand']==part['on_hand']-2
    act(tech,install,'finish',note='Pose et essais terminés')
    act(manager,install,'correct',note='Corriger le repérage')
    act(tech,install,'finish',note='Repérage corrigé')
    act(manager,install,'validate')
    act(client,install,'receive')
    act(client,install,'pay',reference='VIR-03')
    act(admin,install,'confirm')
    p=client.api('/projects/'+install)
    assert p['state']=='CLOSED' and p['paid']==p['total'] and len(p['events'])>=15
    print('OK · installation, devis, acompte arrondi, rejets, contrôles, solde et stock',flush=True)
    act(manager,maintenance,'plan',**plan)
    act(tech,maintenance,'start')
    act(tech,maintenance,'finish',note='Contrôle terminé')
    act(client,maintenance,'revisit',note='Rendement encore insuffisant')
    plan['scheduled_at']=slot.replace('11:00','14:00')
    act(manager,maintenance,'plan',**plan)
    act(tech,maintenance,'start')
    act(tech,maintenance,'finish',note='Retour en service')
    act(client,maintenance,'satisfied')
    act(client,maintenance,'pay',reference='MAINT-1')
    act(admin,maintenance,'confirm')
    assert client.api('/projects/'+maintenance)['paid']==800
    print('OK · maintenance, conflit de planning, reprise et clôture',flush=True)
    refused=create('INSTALLATION')
    act(admin,refused,'assign',manager_id='manager')
    act(manager,refused,'quote',study='Proposition',total=10000)
    act(client,refused,'decline')
    assert client.api('/projects/'+refused)['state']=='DECLINED'
    notice=client.api('/notifications')[0]
    client.api('/notifications/'+str(notice['id'])+'/read',{})
    assert next(n for n in client.api('/notifications') if n['id']==notice['id'])['seen']
    staff=admin.api('/team',{'name':'Équipier test','phone':'+212677220033','role':'TECH','password':'MotDePasse-Test10'})['id']
    admin.api('/team/'+staff,{'enabled':False,'name':'Équipier test'},method='PATCH')
    Session(base).api('/auth/login',{'phone':'+212677220033','password':'MotDePasse-Test10'},401)
    client.api('/auth/logout',{})
    client.api('/auth/me',expected=401)
    print('OK · refus du devis, notifications, gestion des comptes et déconnexion',flush=True)
    return install

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='helios-recette-') as tmp:
        with services(Path(tmp)) as base:
            closed=exercise(base)
        with services(Path(tmp)) as base:
            admin=Session(base)
            admin.login(1)
            assert admin.api('/projects/'+closed)['state']=='CLOSED'
            print('OK · persistance après redémarrage des trois services',flush=True)

