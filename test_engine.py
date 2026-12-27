import pytest, engine
from engine import Desk, Claim
C=dict(employee='E-07',vendor='Cafe Indigo',receipt='INV-113',category='Meals',amount=2200,total=2200,purpose='Client lunch')
A=dict(action='approve',note='Reviewed')
@pytest.fixture
def desk(tmp_path):
    return Desk(tmp_path/'test.sqlite')

def test_restart(desk,tmp_path):
    u=desk.submit(C)
    assert desk.cases()[0]['status']=='Awaiting review'
    assert desk.db.execute('select count(*) from ledger').fetchone()==(0,)
    desk.db.close()
    reopened=Desk(tmp_path/'test.sqlite')
    assert reopened.decide(u,A)['status']=='Simulated paid'
    with pytest.raises(ValueError):
        reopened.decide(u,A)

@pytest.mark.parametrize('patch',[dict(receipt=' inv-101 '),dict(receipt=''),dict(total=1),dict(amount=4500,total=4500)])
def test_block(desk,patch):
    u=desk.submit(C|patch)
    with pytest.raises(ValueError):
        desk.decide(u,A)
    assert desk.decide(u,dict(action='reject',note='Failed review'))['status']=='Rejected'
    assert not desk.db.execute('select * from ledger').fetchall()

def test_reduce(desk):
    u=desk.submit(C|dict(amount=4000,total=4000))
    desk.decide(u,dict(action='edit',amount=3000,note='Capped at meal limit'))
    assert desk.db.execute('select amount from ledger').fetchall()==[(3000,)]

def test_concurrent_claims(desk):
    a,b=desk.submit(C),desk.submit(C)
    desk.decide(b,A)
    assert desk.decide(a,A)['status']=='Blocked duplicate'

def test_ai(desk,monkeypatch):
    def fake(task,data,schema):
        if schema==engine.Route:
            return schema(worker=data['pending'][-1])
        return schema(signal='none')
    monkeypatch.setattr(engine,'infer',fake)
    desk.submit(C,True)
    s=desk.cases()[0]
    assert list(s['checks'])[0]=='risk' and len(s['checks'])==3
    assert s['checks']['policy']['advice']['flag']==False

def test_fallback(desk,monkeypatch):
    def fail(*args):
        raise OSError()
    monkeypatch.setattr(engine,'infer',fail)
    desk.submit(C,True)
    assert not desk.cases()[0]['ai']

def test_schema(desk):
    with pytest.raises(ValueError):
        desk.submit(C|dict(amount=-1))
    assert not desk.cases()

from app import create_app

def test_dashboard(tmp_path):
    client=create_app(tmp_path/'new.sqlite').test_client()
    assert b'window.PYTHON=true' in client.get('/').data
    assert client.get('/desk.js').status_code==200
    states=client.get('/api/cases').json
    assert len(states)==10 and sum(s['status']=='Awaiting review' for s in states)==6
    r=client.post('/api/submit',json=dict(claim=C,ai=False)).json[0]
    assert r['status']=='Awaiting review'
    data=dict(uid=r['uid'],decision=A)
    assert client.post('/api/decide',json=data).json[0]['status']=='Simulated paid'
    assert client.post('/api/decide',json=data).status_code==400

def test_over_limit(tmp_path):
    client=create_app(tmp_path/'new.sqlite',False).test_client()
    r=client.post('/api/submit',json=dict(claim=C|dict(amount=4100,total=4100),ai=False)).json[0]
    assert client.post('/api/decide',json=dict(uid=r['uid'],decision=A)).status_code==400
    result=client.post('/api/decide',json=dict(uid=r['uid'],decision=A|dict(action='edit',amount=3000)))
    assert result.json[0]['approved']==3000
