"""Local classroom dashboard. One Flask process with a shared SQLite desk."""
import json
from flask import Flask, request, jsonify
from engine import Desk, ROOT, LOCK, Strict, Claim, Decision

WEB = ROOT/'preview'/'dist'

class Submission(Strict):
    claim: Claim
    ai: bool = True

class Review(Strict):
    uid: str
    decision: Decision

def create_app(path='desk.sqlite', seed=True):
    app=Flask(__name__,static_folder=str(WEB),static_url_path='')
    app.config.update(MAX_CONTENT_LENGTH=32000, TRUSTED_HOSTS=['localhost','127.0.0.1'])
    app.json.sort_keys=False
    desk=Desk(path)
    if seed and not desk.cases():
        samples=json.loads((WEB/'demo.json').read_text())
        for i in reversed(range(len(samples))):
            vendor,cat,purpose,employee,receipt,amount=samples[i]
            uid=desk.submit(dict(vendor=vendor,category=cat,purpose=purpose,
                employee=employee,receipt=receipt,amount=amount,total=amount))
            if i>=6:
                desk.decide(uid,dict(action='reject' if i==9 else 'approve',note='Sample review'))

    @app.get('/')
    def index():
        return (WEB/'index.html').read_text(encoding='utf-8').replace('<head>','<head><script>window.PYTHON=true</script>')

    @app.get('/api/cases')
    def cases():
        return jsonify(desk.cases())

    @app.errorhandler(ValueError)
    def invalid(e):
        return jsonify(error=str(e)),400

    @app.post('/api/submit')
    def submit():
        entry=Submission.model_validate(request.get_json())
        with LOCK:
            desk.submit(entry.claim.model_dump(),entry.ai)
            return cases()

    @app.post('/api/decide')
    def decide():
        entry=Review.model_validate(request.get_json())
        with LOCK:
            desk.decide(entry.uid,entry.decision.model_dump())
            return cases()

    return app

if __name__=='__main__':
    create_app().run(host='127.0.0.1',port=5050,debug=False)
