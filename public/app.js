{
const OFFICES = [
  [1,'Kvalita'],[2,'M. Tomschitz'],[3,'Nákup'],[4,'Melichar'],[5,'Halo'],
  [6,'Selucký'],[7,'Personálne'],[8,'Fakturácia'],[9,'Šimko'],[10,'Laser']];
const MES = ['január','február','marec','apríl','máj','jún','júl','august','september','október','november','december'];
const MKR = ['jan','feb','mar','apr','máj','jún','júl','aug','sep','okt','nov','dec'];
const API = '/api/zaznamy';
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2,'0');
const today = () => { const d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()) };
const fmt = s => { const [y,m,d]=s.split('-'); return (+d)+'. '+(+m)+'. '+y };
const ym = s => s.slice(0,7);
const name = n => (OFFICES.find(o=>o[0]==n)||[n,'?'])[1];
const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

let records = [], loaded = false, busy = false;
let pin = ''; try{ pin = sessionStorage.getItem('kava-pin') || '' }catch(e){}
let cur = today().slice(0,7), filt = 'all';

function inMonth(off, m){ return records.filter(r=>r.o==off && ym(r.d)===m).sort((a,b)=>a.d<b.d?-1:1) }

function render(){
  const can = !!pin;
  const [y,m] = cur.split('-').map(Number);
  $('mlabel').textContent = MES[m-1]+' '+y;
  $('ylabel').textContent = y;
  let taken=0, over=0;
  $('grid').innerHTML = OFFICES.map(([n,nm])=>{
    const rs = inMonth(n,cur);
    if(rs.length) taken++; if(rs.length>1) over++;
    const cls = rs.length>1?'over':rs.length?'done':'';
    const st = !loaded ? 'Načítavam…' : rs.length===0 ? 'Tento mesiac ešte nebrala'
      : rs.length===1 ? '✓ Brala '+fmt(rs[0].d)
      : '⚠ Brala '+rs.length+'× ('+rs.map(r=>fmt(r.d)).join(', ')+')';
    const def = cur===today().slice(0,7) ? today() : cur+'-01';
    return `<div class="off ${cls}"><h3><span class="num">${n}</span>${nm}</h3>
      <div class="st">${st}</div>
      ${can?`<div class="row"><input type="date" id="d${n}" value="${def}" aria-label="Dátum odberu – ${nm}">
      <button class="go" data-add="${n}">Zapísať</button></div>`:''}</div>`;
  }).join('');
  $('sum').innerHTML = `<span><strong>${taken}</strong> z ${OFFICES.length} kancelárií už brali</span>
    <span><strong>${OFFICES.length-taken}</strong> ešte nebrali</span>
    ${over?`<span style="color:var(--warn)"><strong style="color:var(--warn)">${over}</strong> brali viac ako 1 kg</span>`:''}`;

  $('year').innerHTML = '<thead><tr><th>Kancelária</th>'+MKR.map(k=>`<th class="c">${k}</th>`).join('')+'</tr></thead><tbody>'+
    OFFICES.map(([n,nm])=>'<tr><td>'+n+' – '+nm+'</td>'+MKR.map((k,i)=>{
      const rs = inMonth(n, y+'-'+pad(i+1));
      if(!rs.length) return '<td class="c" style="color:var(--line)">–</td>';
      return `<td class="c"><span class="pill${rs.length>1?' w':''}">${rs.map(r=>(+r.d.slice(8))+'.').join(' ')}</span></td>`;
    }).join('')+'</tr>').join('')+'</tbody>';

  $('filt').innerHTML = '<option value="all">Všetky kancelárie</option>'+OFFICES.map(([n,nm])=>`<option value="${n}"${filt==n?' selected':''}>${n} – ${nm}</option>`).join('');
  const list = records.filter(r=>filt==='all'||r.o==filt).sort((a,b)=>a.d<b.d?1:-1);
  $('hist').innerHTML = list.length
    ? '<thead><tr><th>Dátum</th><th>Kancelária</th><th>Množstvo</th>'+(can?'<th></th>':'')+'</tr></thead><tbody>'+
      list.map(r=>`<tr><td>${fmt(r.d)}</td><td>${r.o} – ${name(r.o)}</td><td>1 kg</td>${can?`<td><button class="x" data-del="${esc(r.id)}">Zmazať</button></td>`:''}</tr>`).join('')+'</tbody>'
    : `<tbody><tr><td style="color:var(--mut)">${loaded?'Zatiaľ žiadne záznamy.':'Načítavam…'}</td></tr></tbody>`;

  $('savenote').textContent = can ? 'Režim zápisu – zmeny vidia všetci, ktorí majú odkaz.' : 'Režim prezerania. Na zapisovanie zadajte PIN.';
  $('authrow').innerHTML = can
    ? '<button id="logout">Odhlásiť zápis</button>'
    : '<input type="password" id="pin" inputmode="numeric" placeholder="PIN" aria-label="PIN" style="max-width:160px"><button id="login" class="go">Zapisovať</button>';
}

function toast(t){ const e=$('toast'); e.textContent=t; e.style.display='block'; clearTimeout(toast.t); toast.t=setTimeout(()=>e.style.display='none',2800) }

async function load(){
  if(busy) return;
  try{
    const r = await fetch(API,{cache:'no-store'});
    if(!r.ok) throw 0;
    records = (await r.json()).records || [];
    loaded = true; render();
  }catch(e){ if(!loaded) toast('Nepodarilo sa načítať záznamy.') }
}

async function send(body){
  busy = true;
  try{
    const r = await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,pin})});
    const j = await r.json().catch(()=>({}));
    if(r.status===401){ pin=''; try{sessionStorage.removeItem('kava-pin')}catch(e){} render(); toast('Nesprávny PIN.'); return false }
    if(!r.ok) throw 0;
    records = j.records || records; render(); return true;
  }catch(e){ toast('Uloženie zlyhalo, skúste znova.'); return false }
  finally{ busy = false }
}

let pending=null;
function ask(text, fn){ $('dlgt').textContent=text; pending=fn; $('dlg').classList.add('on'); $('dyes').focus() }
$('dno').onclick=()=>{ $('dlg').classList.remove('on'); pending=null };
$('dyes').onclick=()=>{ $('dlg').classList.remove('on'); const f=pending; pending=null; f&&f() };

async function login(){
  const v = $('pin').value.trim(); if(!v) return;
  const r = await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'check',pin:v})}).catch(()=>null);
  if(r && r.ok){ pin=v; try{sessionStorage.setItem('kava-pin',v)}catch(e){} render(); toast('Môžete zapisovať.') }
  else toast('Nesprávny PIN.');
}

document.addEventListener('click', e=>{
  if(e.target.id==='login') return login();
  if(e.target.id==='logout'){ pin=''; try{sessionStorage.removeItem('kava-pin')}catch(x){} render(); return }
  const a = e.target.closest('[data-add]');
  if(a){
    const n = +a.dataset.add, d = $('d'+n).value;
    if(!d){ toast('Vyberte dátum.'); return }
    const add = async()=>{ if(await send({action:'add',o:n,d})){ cur=ym(d); render(); toast('Zapísané: '+name(n)+', '+fmt(d)) } };
    const ex = inMonth(n, ym(d));
    if(ex.length){ const [y,m]=d.split('-'); ask(`Kancelária ${n} – ${name(n)} už v mesiaci ${MES[+m-1]} ${y} kávu brala (${ex.map(r=>fmt(r.d)).join(', ')}). Nárok je len 1 kg mesačne. Zapísať aj tak?`, add) }
    else add();
  }
  const dl = e.target.closest('[data-del]');
  if(dl){
    const r = records.find(x=>x.id===dl.dataset.del);
    if(r) ask(`Zmazať záznam ${fmt(r.d)} – ${name(r.o)}?`, ()=>send({action:'del',id:r.id}));
  }
});
document.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.id==='pin') login() });
$('prev').onclick=()=>{ let [y,m]=cur.split('-').map(Number); m--; if(!m){m=12;y--} cur=y+'-'+pad(m); render() };
$('next').onclick=()=>{ let [y,m]=cur.split('-').map(Number); m++; if(m>12){m=1;y++} cur=y+'-'+pad(m); render() };
$('filt').onchange=e=>{ filt=e.target.value; render() };
$('copy').onclick=async()=>{
  const rows = [['Dátum','Číslo','Kancelária','Množstvo']].concat(
    records.slice().sort((a,b)=>a.d<b.d?-1:1).map(r=>[fmt(r.d),r.o,name(r.o),'1 kg']));
  try{ await navigator.clipboard.writeText(rows.map(r=>r.join('\t')).join('\n')); toast('Skopírované – vložte do Excelu (Ctrl+V).') }
  catch(e){ toast('Kopírovanie sa nepodarilo.') }
};

render(); load();
setInterval(load, 30000);
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) load() });
}
