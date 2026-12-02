from fastapi.testclient import TestClient
from main import app
client=TestClient(app)
def test_health(): assert client.get('/health').json()['status']=='ok'
def test_fee_decimal(): assert client.post('/api/fees?amount=10.00&rate=0.025').json()['fee']=='0.25'
def test_risk_high_value():
    r=client.post('/api/risk/analyze',json={'transactions':[{'transaction_id':'t1','customer_id':'c1','amount':'60000','timestamp':'2026-12-01T10:00:00Z'}]})
    assert r.status_code==200 and r.json()['results'][0]['risk_score']==50
