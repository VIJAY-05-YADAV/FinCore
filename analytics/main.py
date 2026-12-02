from decimal import Decimal, ROUND_HALF_UP
from collections import Counter
from datetime import datetime, timezone
from fastapi import FastAPI, Query
from pydantic import BaseModel, Field
from typing import List
app = FastAPI(title="FinCore Risk Analytics", version="1.0.0", description="Synthetic-data risk scoring; decision support only, not proof of fraud.")
class Transaction(BaseModel):
    transaction_id: str
    customer_id: str
    amount: Decimal = Field(gt=0, le=Decimal('10000000'))
    timestamp: datetime
class Batch(BaseModel): transactions: List[Transaction]
@app.get('/health')
def health(): return {"status":"ok","service":"fincore-analytics"}
@app.post('/api/fees')
def fee(amount: Decimal = Query(gt=0), rate: Decimal = Query(ge=0, le=Decimal('1'))):
    return {"amount":str(amount),"fee":str((amount*rate).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP))}
@app.post('/api/risk/analyze')
def analyze(batch: Batch):
    counts=Counter(t.customer_id for t in batch.transactions); results=[]
    for t in batch.transactions:
        score=0; reasons=[]
        if t.amount >= Decimal('50000'): score+=50; reasons.append('high_value_transaction')
        if counts[t.customer_id] >= 5: score+=30; reasons.append('high_velocity_in_batch')
        if t.timestamp.tzinfo is None: score+=5; reasons.append('timezone_missing')
        results.append({"transaction_id":t.transaction_id,"customer_id":t.customer_id,"risk_score":min(score,100),"flags":reasons,"decision_support_only":True})
    return {"generated_at":datetime.now(timezone.utc).isoformat(),"results":results}
