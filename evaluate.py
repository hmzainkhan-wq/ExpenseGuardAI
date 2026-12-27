"""Small labeled regression fixture. Labels are independent of engine outputs."""
from engine import Desk
import json
cases=[
# merchant, receipt, claimed, total, valid receipt, within policy, duplicate
('Cafe Indigo','INV-101',1800,1800,True,True,True),
('CAFE INDIGO','inv-101',3100,3100,True,False,True),
('City Cabs','T-208',6200,6100,False,False,True),
('Other','INV-101',3000,3000,True,True,False),
('Other','',1000,1000,False,True,False),
('Other','A-4',3001,3001,True,False,False),
('Other','A-5',800,900,False,True,False),
('Other','A-6',900,900,True,True,False)]
desk=Desk(':memory:')
hits=policy=tp=fp=fn=0
for vendor,r,a,t,valid,within,duplicate in cases:
    desk.submit(dict(employee='E-01',vendor=vendor,receipt=r,amount=a,total=t,category='Meals',purpose='Team lunch'))
    checks=desk.cases()[0]['checks']
    hits+=checks['verify']['ok']==valid
    policy+=checks['policy']['ok']==within
    flag=not checks['risk']['ok']
    tp+=flag and duplicate
    fp+=flag and not duplicate
    fn+=not flag and duplicate
print(json.dumps(dict(mode='rules only',n=len(cases),receipt_accuracy=hits/len(cases),
    policy_accuracy=policy/len(cases),duplicate_precision=tp/(tp+fp) if tp+fp else None,
    duplicate_recall=tp/(tp+fn),awaiting_review=sum(s['status']=='Awaiting review' for s in desk.cases()),
    preapproval_payments=desk.db.execute('select count(*) from ledger').fetchone()[0]),indent=2))
