const $=id=>document.getElementById(id),local=!!window.PYTHON,dbKey='expenseguard-demo-v3',pending='Awaiting review',paid='Simulated paid'
const icon=n=>'<i data-lucide="'+n+'"></i>',icons=()=>lucide.createIcons(),money=n=>'PKR '+n.toLocaleString('en-US'),esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
let rows=[],limits,historyData,tab=0,filter=0,query='',chosen,model=true,timer
const notify=s=>{clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3500)}
const risk=s=>Object.values(s.checks).some(x=>!x.ok||x.advice?.flag)||s.claim.amount>=.9*limits[s.claim.category]
const same=(a,b)=>['vendor','receipt'].every(k=>a[k].trim().toLowerCase().replace(/\s+/g,' ')===b[k].trim().toLowerCase().replace(/\s+/g,' '))
const dup=c=>historyData.some(h=>same(c,h))||rows.some(s=>s.status===paid&&same(c,s.claim))
function simulate(c){
 const cap=limits[c.category],ok=c.total===c.amount&&!!c.receipt,d=dup(c)
 return {uid:crypto.randomUUID(),claim:c,status:pending,events:['Rules → verify','Rules → policy','Rules → risk','Rules → review'],checks:{
 verify:{ok,detail:ok?'Receipt ID present and totals match':'Missing ID or mismatched receipt total'},
 policy:{ok:c.amount<=cap,detail:c.category+' limit '+money(cap)+(c.amount<=cap?' • within limit':' • over limit')},
 risk:{ok:!d,detail:(d?'Duplicate receipt':'No matching paid receipt')+(c.amount>=.9*cap?' • at least 90% of limit':'')}}}
}
async function api(path,data){
 const res=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const x=await res.json();if(!res.ok)throw Error(x.error||'Request failed');rows=x
}
async function init(){
 const get=f=>fetch(f+'.json').then(r=>r.json())
 ;[limits,historyData]=await Promise.all([get('policy'),get('history')])
 if(local)await api('cases')
 else if(localStorage.getItem(dbKey))rows=JSON.parse(localStorage.getItem(dbKey))
 else{
 rows=(await get('demo')).map(([vendor,category,purpose,employee,receipt,amount],i)=>{
 const s=simulate({vendor,category,purpose,employee,receipt,amount,total:amount})
 if(i>=6){s.status=i===9?'Rejected':paid;s.approved=i===9?0:amount;s.decision={note:'Sample review',action:i===9?'reject':'approve'};s.events.push(s.status)}
 return s})
 save()}
 render()
}
function save(){if(!local)localStorage.setItem(dbKey,JSON.stringify(rows))}
function mesh(){
 let paths=''
 for(let i=0;i<49;i++)paths+='<path d="M-5 '+(95+i*1.8)+' C95 '+(10+i*3.4)+' 85 '+(212-i*2.5)+' 174 '+(81+i*.97)+' S255 '+(22+i*2.3)+' 320 '+(63+i*2)+'"/>'
 return '<svg aria-hidden="true" class="mesh" viewBox="0 0 300 150" preserveAspectRatio="none" fill="none" stroke="#69ec90" stroke-opacity=".56" stroke-width=".72">'+paths+'</svg>'
}
function ring(a,b,color){
 return '<svg class="art" width="74" height="74" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="32" fill="none" stroke="#27302a" stroke-width="7"/><circle cx="40" cy="40" r="32" fill="none" stroke="'+color+'" stroke-width="7" stroke-linecap="round" transform="rotate(-90 40 40)" pathLength="100" stroke-dasharray="'+(b?100*a/b:0)+' 100"/><text x="40" y="45" text-anchor="middle" fill="#e3ebe6" font-size="14">'+(b?Math.round(100*a/b):0)+'%</text></svg>'
}
function render(){
 const open=rows.filter(s=>s.status===pending),flag=open.filter(risk).length,done=rows.filter(s=>s.status===paid)
 $('nav').innerHTML=['Review desk','History','Policies'].map((x,i)=>'<button data-tab="'+i+'" class="'+(tab===i?'active':'')+'">'+icon(['layout-dashboard','history','book-open'][i])+x+'</button>').join('')
 $('heading').textContent=['Review desk','Decision history','Expense policies'][tab]
 $('subtitle').textContent=['Review flagged expenses and authorize reimbursements.','Inspect completed reviews and simulated payouts.','Limits apply to each individual reimbursement.'][tab]
 $('mode').innerHTML=(local?(model?'Ollama + rules':'Rules only'):'Demo mode')+icon('chevron-down')
 $('foot').textContent=local?'LangGraph • SQLite checkpoints':'Browser demo • Synthetic data'
 $('metrics').innerHTML=[['wallet','Pending value',money(open.reduce((t,s)=>t+s.claim.amount,0)),open.length+' awaiting review',mesh()],['flag','Flagged expenses',flag,'Of '+open.length+' pending',ring(flag,open.length,'#efba66')],['circle-check','Approved',money(done.reduce((t,s)=>t+s.approved,0)),done.length+' of '+rows.length+' claims',ring(done.length,rows.length,'#85ed9a')]].map(([i,k,v,d,art])=>'<div class="metric">'+art+'<div class="row">'+icon(i)+k+'</div><strong>'+v+'</strong><small>'+d+'</small></div>').join('')
 if(tab===2){$('workspace').innerHTML='<div class="policy">'+Object.entries(limits).map(([k,v])=>'<div class="panel pad"><h2>'+k+'</h2><p>Maximum payout</p><h1>'+money(v)+'</h1></div>').join('')+'</div><div class="panel pad" style="margin-top:20px"><h2>Approval rules</h2><p style="margin-top:12px">A receipt ID and matching total are required. A paid merchant and receipt pair cannot be reimbursed twice. Claims at 90% of the limit trigger a review flag. Reduce over-limit payouts before approving. Every payment requires a reviewer decision and note.</p></div>';icons();return}
 $('workspace').innerHTML='<div class="split"><div class="panel"><div class="pad"><div class="spread"><h2>'+(tab?'Reviewed expenses':'Expense queue')+'</h2><small id="count"></small></div><div class="tools"><div class="filters" id="filters"></div><label class="search">'+icon('search')+'<input id="q" aria-label="Search claims" placeholder="Search expenses" value="'+esc(query)+'"></label></div></div><div class="grid labels"><div>Merchant</div><div>Amount</div><div>'+(tab?'Decision':'Risk status')+'</div><div></div></div><div id="list"></div></div><div class="panel pad detail" id="detail"></div></div>'
 $('q').oninput=e=>{query=e.target.value;list()};list()
}
function merchant(c){
 const [ic,bg,fg]=({Airblue:['plane','#15283e','#78b6ff'],'Cafe Indigo':['coffee','#392619','#ffb775'],'Paper House':['files','#2c2240','#c79bff'],'City Cabs':['car-front','#35321a','#f0d571'],'Brew Lab':['cup-soda','#3b2028','#ffa1bc'],'Pixel Store':['monitor','#173333','#69e6db']})[c.vendor] instanceof Array?({Airblue:['plane','#15283e','#78b6ff'],'Cafe Indigo':['coffee','#392619','#ffb775'],'Paper House':['files','#2c2240','#c79bff'],'City Cabs':['car-front','#35321a','#f0d571'],'Brew Lab':['cup-soda','#3b2028','#ffa1bc'],'Pixel Store':['monitor','#173333','#69e6db']})[c.vendor]:['store','#23302b','#91efb0']
 return '<span class="merchant"><span class="logo" style="background:'+bg+';color:'+fg+'">'+icon(ic)+'</span><span><strong>'+esc(c.vendor)+'</strong><small>'+esc(c.category)+'</small></span></span>'
}
const badge=s=>'<span class="badge '+(tab?s.status===paid?'':'bad':risk(s)?'warn':'')+'">'+(tab?s.status===paid?'Approved':s.status==='Rejected'?'Rejected':'Blocked':risk(s)?'Flagged':'Clear')+'</span>'
function list(){
 const group=rows.filter(s=>tab?s.status!==pending:s.status===pending),matches=group.filter(s=>(!filter||(filter===1)===(tab?s.status===paid:risk(s)))&&Object.values(s.claim).join(' ').toLowerCase().includes(query.toLowerCase()))
 $('count').textContent=matches.length+' of '+group.length
 $('filters').innerHTML=(tab?['All','Approved','Unpaid']:['All','Flagged','Clear']).map((x,i)=>'<button data-filter="'+i+'" class="'+(filter===i?'chosen':'')+'">'+x+'</button>').join('')
 if(!matches.some(s=>s.uid===chosen))chosen=matches[0]?.uid
 $('list').innerHTML=matches.map(s=>'<button class="grid item '+(s.uid===chosen?'selected':'')+'" data-id="'+s.uid+'">'+merchant(s.claim)+'<span class="amt">'+money(s.claim.amount)+'</span>'+badge(s)+icon('chevron-right')+'</button>').join('')||'<div class="empty">No matching expenses</div>'
 const s=matches.find(x=>x.uid===chosen)
 if(!s){$('detail').innerHTML='<div class="empty">Select an expense to inspect its checks.</div>';icons();return}
 const c=s.claim,can=s.checks.verify.ok&&s.checks.risk.ok
 $('detail').innerHTML='<div class="spread"><h2>Expense details</h2>'+badge(s)+'</div><div class="spread">'+merchant(c)+'<span class="amt">'+money(c.amount)+'</span></div><div class="info">'+[['Employee',c.employee],['Receipt ID',c.receipt||'Missing'],['Purpose',c.purpose],['Receipt total',money(c.total)]].map(([k,v])=>'<div><small>'+k+'</small>'+esc(v)+'</div>').join('')+'</div><div class="line spread"><h3>Agent checks</h3><button class="link" id="trace">View workflow '+icon('arrow-up-right')+'</button></div>'+Object.entries(s.checks).map(([k,r])=>{
 const warn=!r.ok||r.advice?.flag||(k==='risk'&&c.amount>=.9*limits[c.category])
 return '<div class="step"><span class="circle '+(warn?'warn':'')+'">'+icon({verify:'receipt-text',policy:'file-check',risk:'shield-check'}[k])+'</span><div><strong>'+({verify:'Receipt verification',policy:'Policy compliance',risk:'Risk assessment'})[k]+'</strong><p>'+esc(r.detail)+'</p>'+(r.advice?'<p>Model · '+esc(r.advice.observation)+'</p>':'')+'</div>'+icon(warn?'triangle-alert':'circle-check')+'</div>'}).join('')+(tab?'<div class="trail line">'+esc(s.status)+' · '+money(s.status===paid?s.approved:0)+'<p>'+esc(s.decision?.note)+'</p></div>':(!can?'<p class="trail error">Payment blocked. Reject and resubmit with a valid receipt.</p>':!s.checks.policy.ok?'<p class="trail">Reduce the payout to the policy limit to approve.</p>':'')+'<div class="actions"><button class="outline reject" data-action="reject">'+icon('x')+'Reject</button><button class="outline" data-action="edit" '+(!can?'disabled':'')+'>'+icon('pencil')+'Edit</button><button class="primary" data-action="approve" '+(!can||!s.checks.policy.ok?'disabled':'')+'>'+icon('check')+'Approve</button></div>')
 $('trace').onclick=()=>modal('Workflow trace','<p>'+esc(s.events.join(' / '))+'</p><p>'+esc(s.status)+'</p><small>'+esc(s.uid)+'</small>')
 icons()
}
const dlg=$('dialog')
function modal(title,html,submit){
 dlg.innerHTML='<div class="spread"><h2>'+title+'</h2><button aria-label="Close" id="close">'+icon('x')+'</button></div><form>'+html+'<p class="error" role="alert"></p></form>'
 $('close').onclick=()=>dlg.close();icons();dlg.showModal()
 dlg.querySelector('form').onsubmit=async e=>{
 e.preventDefault();const f=e.target,b=f.querySelector('.primary'),label=b.textContent
 b.disabled=true;b.textContent='Processing…';$('close').disabled=true;dlg.oncancel=ev=>ev.preventDefault()
 try{await submit(Object.fromEntries(new FormData(f)));save();dlg.close();filter=0;query='';render()}
 catch(err){f.querySelector('.error').textContent=err.message}
 finally{b.disabled=false;b.textContent=label;$('close').disabled=false;dlg.oncancel=null}
 }
}
const input=(k,n,type='text',max=60,value='')=>'<label>'+n+'<input name="'+k+'" type="'+type+'" required '+(type==='number'?'min="1" max="'+max+'"':'maxlength="'+max+'"')+' value="'+esc(value)+'"></label>'
$('add').onclick=()=>modal('New expense',input('vendor','Merchant','text',80)+input('employee','Employee')+'<label>Category<select name="category"><option>Meals</option><option>Travel</option><option>Supplies</option></select></label>'+input('purpose','Business purpose','text',300)+input('receipt','Receipt ID')+'<div class="row">'+input('amount','Claim (PKR)','number',10000000)+input('total','Receipt total (PKR)','number',10000000)+'</div><button class="primary">Run review</button>',async c=>{
 for(const k in c)c[k]=c[k].trim()
 if(Object.values(c).some(v=>!v)||c.purpose.length<3)throw Error('Complete all fields and enter a purpose of at least 3 characters.')
 c.amount=+c.amount;c.total=+c.total
 if(local)await api('submit',{claim:c,ai:model});else rows.unshift(simulate(c))
 chosen=rows[0].uid;tab=0;notify('Checks complete • Awaiting your decision')
})
$('mode').onclick=()=>modal('Review mode',local?'<p>Ollama uses llama3.2:1b. If a request fails, the workflow records a switch to rules.</p><label>New claims<select name="mode"><option '+(model?'selected':'')+'>Ollama</option><option '+(!model?'selected':'')+'>Rules</option></select></label><button class="primary">Save mode</button>':'<p>This demo runs policy checks in your browser. Use fictional data only. The Python edition runs LangGraph, SQLite and optional local Ollama.</p><button class="primary">Reset demo data</button>',async d=>{if(local)model=d.mode==='Ollama';else{localStorage.removeItem(dbKey);location.reload();await new Promise(()=>{})}})
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset
 if(d.tab){tab=+d.tab;chosen=null;query='';filter=0;render()}
 if(d.filter){filter=+d.filter;list()}
 if(d.id){chosen=d.id;list();if(innerWidth<=940)$('detail').scrollIntoView({behavior:'smooth'})}
 if(d.action){
 const s=rows.find(x=>x.uid===chosen),c=s.claim,action=d.action,cap=Math.min(c.amount,limits[c.category])
 modal(({approve:'Approve expense',reject:'Reject expense',edit:'Adjust and approve'})[action],'<p>'+esc(c.vendor)+' · '+money(c.amount)+'<br>Simulated reimbursement only</p>'+(action==='edit'?input('amount','Authorized payout (PKR)','number',cap,cap):'')+'<label>Reviewer note<textarea name="note" required minlength="2" maxlength="300"></textarea></label><button class="primary">'+(action==='reject'?'Confirm rejection':'Confirm approval')+'</button>',async f=>{
 const decision={action,note:f.note.trim(),amount:+f.amount||0}
 if(decision.note.length<2)throw Error('Add a reviewer note.')
 if(local)await api('decide',{uid:s.uid,decision})
 else{s.decision=decision;s.status=action==='reject'?'Rejected':dup(c)?'Blocked duplicate':paid;s.approved=s.status===paid?(decision.amount||c.amount):0;s.events.push('Reviewer → '+action,s.status)}
 notify(rows.find(x=>x.uid===s.uid).status)
 })
 }
})
init().catch(e=>{$('workspace').textContent='Cannot load expenses. '+e.message})
