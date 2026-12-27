from engine import Desk
import json
d=Desk(':memory:')
d.submit(dict(employee='Sara Ahmed',vendor='Airblue',category='Travel',amount=18500,total=18500,purpose='Client meeting in Karachi',receipt='AB-2048'),True)
s=d.cases()[0]
print(json.dumps(s,indent=2))
assert s['ai'] and len(s['checks'])==3 and all('advice' in x for x in s['checks'].values())
assert s['status']=='Awaiting review'
