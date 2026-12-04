/* MiSueldo · Análisis de liquidación (Colombia).
   Se carga DESPUÉS de los scripts de MiSueldo (usa K, cty, lang, money). Calcula cesantías, intereses,
   prima, vacaciones e indemnización a partir de tus desprendibles y compara con lo que te pagaron.
   Reglas aproximadas: verifica tu caso con un abogado laboralista o con el Ministerio del Trabajo. */
(()=>{
const LK='liquidaciones-v1',HK=['calcHistory','nominas-v1'];
const L=(a,b)=>lang==='en'?b:a;
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const num=v=>+v||0;
const readJ=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
// días comerciales de 360 entre dos fechas AAAA-MM-DD, ambas incluidas
function dias360(a,b){
  const[y1,m1,d1]=a.split('-').map(Number),[y2,m2,d2]=b.split('-').map(Number);
  const D1=Math.min(d1,30),D2=Math.min(d2,30);
  return Math.max(0,(y2-y1)*360+(m2-m1)*30+(D2-D1)+1)}
const monthsOf=(s,e)=>{const[y1,m1]=s.split('-').map(Number),[y2,m2]=e.split('-').map(Number);return(y2-y1)*12+(m2-m1)+1};

let rows=[],st={start:'',end:'',ind:0,ctr:'ind'},paid={};

// Filas de desprendibles: periodo AAAA-MM, básico, auxilio de transporte, variable salarial
function blankRows(){rows=[];for(let i=0;i<12;i++)rows.push({p:'',b:'',a:'',v:''})}
function fromHistory(){
  const src=HK.map(k=>readJ(k,[])).find(a=>a.length)||[];
  const byP={};
  src.forEach(h=>{if(!h.period)return;
    const bon=(h.bon||[]).filter(x=>x.sal).reduce((s,x)=>s+num(x.amount),0);
    const aux=num(h.base)<=2*K[h.cty||'CO'].min?K[h.cty||'CO'].aux[0]/30*num(h.dias||30):0;
    byP[h.period]={p:h.period,b:num(h.base),a:Math.round(aux),v:bon}});
  const list=Object.values(byP).sort((x,y)=>x.p<y.p?1:-1).slice(0,12);
  blankRows();list.reverse().forEach((r,i)=>rows[i]=Object.assign({},r,{b:r.b||'',a:r.a||'',v:r.v||''}));
  return list.length}

// Cálculo de prestaciones
function calc(){
  const k=K.CO,filled=rows.filter(r=>num(r.b)>0);
  const n=filled.length;
  const tot=r=>num(r.b)+num(r.a)+num(r.v);
  const avgAll=n?filled.reduce((s,r)=>s+tot(r),0)/n:0;
  const last6=filled.slice(-6),avg6=last6.length?last6.reduce((s,r)=>s+tot(r),0)/last6.length:0;
  const avgBase=n?filled.reduce((s,r)=>s+num(r.b)+num(r.v),0)/n:0;
  const days=st.start&&st.end?dias360(st.start,st.end):0;
  const semDays=Math.min(days,180);
  const ces=avgAll*days/360;
  const inte=ces*days*.12/360;
  const pri=avg6*semDays/360;
  const vac=(n?filled.reduce((s,r)=>s+num(r.b),0)/n:0)*days/720;
  // indemnización (Art. 64 CST): solo contrato indefinido, despido sin justa causa
  const sal=avgBase,smmlv=k.min,indDays=!st.ind?0:sal<=10*smmlv
    ?(days<=360?30:30+20*(days-360)/360)
    :(days<=360?20:20+15*(days-360)/360);
  const ind=st.ind?(sal/30)*indDays:0;
  const items=[
    {id:'ces',n:L('Cesantías','Severance'),f:L(`promedio mensual (${fmtM(avgAll)}) × días / 360`,`monthly average (${fmtM(avgAll)}) × days / 360`),v:ces},
    {id:'int',n:L('Intereses a cesantías','Severance interest'),f:L('cesantías × días × 12% / 360','severance × days × 12% / 360'),v:inte},
    {id:'pri',n:L('Prima de servicios','Service bonus'),f:L(`promedio últimos 6 meses (${fmtM(avg6)}) × días del semestre / 360`,`last 6 months average (${fmtM(avg6)}) × semester days / 360`),v:pri},
    {id:'vac',n:L('Vacaciones','Vacation'),f:L('salario básico promedio × días / 720 (sin auxilio ni extras)','average base salary × days / 720 (no allowance or extras)'),v:vac},
  ];
  if(st.ind)items.push({id:'ind',n:L('Indemnización por despido','Dismissal compensation'),f:L(`${indDays.toFixed(1)} días de salario${sal>10*smmlv?' (salario alto)':''}`,`${indDays.toFixed(1)} days of salary${sal>10*smmlv?' (high salary)':''}`),v:ind});
  return{items,days,n,avgAll,avg6,ces,inte,pri,vac,ind,sal,indDays}}
const fmtM=n=>money(Math.round(n));

// ---- Interfaz ----
const css=document.createElement('style');css.textContent=`
#lqB{position:fixed;left:16px;bottom:16px;z-index:35;border:1px solid var(--acc);background:#fff;color:var(--acc);border-radius:999px;padding:11px 16px;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 8px 20px -10px rgba(25,28,63,.5)}
#lqO{position:fixed;inset:0;z-index:60;background:var(--bg);overflow:auto;display:none}
#lqO.on{display:block}
#lqO .in{max-width:820px;margin:auto;padding:18px}
#lqO table{width:100%;border-collapse:collapse;font-size:.85rem}
#lqO td,#lqO th{padding:4px;border-bottom:1px solid var(--line);text-align:left}
#lqO input{padding:7px 8px;font-size:.88rem}
#lqO .num{text-align:right}
#lqO .fx{font-size:.75rem;color:var(--mut)}
#lqO .ok{color:var(--ok)}#lqO .bad{color:var(--bad);font-weight:700}
@media print{#lqB,#lqO{display:none!important}}`;document.head.append(css);

const btn=document.createElement('button');btn.id='lqB';btn.type='button';
const ov=document.createElement('div');ov.id='lqO';ov.setAttribute('role','dialog');document.body.append(ov,btn);
const setLabel=()=>{btn.textContent=L('Análisis de liquidación','Settlement analysis')};
const toStr=v=>v===''||v==null?'':String(v);

function paintForm(){
  const r=calc();
  ov.innerHTML=`<div class="in">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0">${L('Análisis de liquidación','Settlement analysis')}</h2><button class="btn" data-l="x">×</button></div>
  <p class="note">${L('Calcula lo que te corresponde al terminar tu contrato a partir de tus desprendibles, y compáralo con lo que te pagaron. Solo Colombia.','Calculates what you are owed when your contract ends, based on your pay stubs, and compares it with what you were paid. Colombia only.')}</p>
  ${cty!=='CO'?`<div class="priv">${L('Esta función usa reglas colombianas. Cambia el país a Colombia para usarla.','This feature uses Colombian rules. Switch the country to Colombia to use it.')}</div>`:''}
  <div class="card" style="padding:14px;margin:12px 0">
    <div class="g2"><div><label>${L('Fecha de inicio','Start date')}</label><input type="date" data-k="start" value="${st.start}"></div>
    <div><label>${L('Fecha de terminación','End date')}</label><input type="date" data-k="end" value="${st.end}"></div></div>
    <label class="chk"><input type="checkbox" data-k="ind"${st.ind?' checked':''}><span>${L('Contrato a término indefinido y despido sin justa causa (incluye indemnización)','Open-ended contract and dismissal without just cause (includes compensation)')}</span></label>
    <p class="note" id="lqD">${r.days?L(`Días trabajados: ${r.days} (base 360).`,`Days worked: ${r.days} (360-day basis).`):L('Pon las dos fechas para calcular.','Enter both dates to calculate.')}</p>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
    <button class="btn" data-l="hist">${L('Cargar mis desprendibles guardados','Load my saved pay stubs')}</button>
    <button class="btn" data-l="clr">${L('Limpiar tabla','Clear table')}</button></div>
  <div style="overflow:auto"><table><thead><tr><th>${L('Mes (AAAA-MM)','Month (YYYY-MM)')}</th><th class="num">${L('Básico','Base')}</th><th class="num">${L('Auxilio','Allowance')}</th><th class="num">${L('Variable salarial','Variable pay')}</th></tr></thead><tbody>
  ${rows.map((x,i)=>`<tr><td><input data-r="${i}" data-f="p" value="${esc(toStr(x.p))}" placeholder="2026-01" size="8"></td><td><input data-r="${i}" data-f="b" type="number" value="${toStr(x.b)}"></td><td><input data-r="${i}" data-f="a" type="number" value="${toStr(x.a)}"></td><td><input data-r="${i}" data-f="v" type="number" value="${toStr(x.v)}"></td></tr>`).join('')}
  </tbody></table></div>
  <p class="note">${L('Auxilio: si ganas hasta 2 SMMLV, el auxilio de transporte es parte de la base de cesantías y prima, pero no de vacaciones.','Allowance: if you earn up to 2 minimum wages, transport allowance is part of the severance and bonus base, but not of vacation.')}</p>
  <h3 style="margin:18px 0 6px">${L('Resultado','Result')}</h3>
  <div id="lqR">${resultHTML(r)}</div>
  <div id="lqX" hidden></div>
  <p class="note">${L('Esto es una estimación con reglas generales. Las cesantías se consignan al fondo antes del 14 de febrero y se pagan con intereses; la prima se paga en junio y diciembre. Antes de firmar una liquidación, revísala con un abogado laboralista o con el Ministerio del Trabajo.','This is an estimate using general rules. Severance is deposited to the fund by February 14 and pays interest; the bonus is paid in June and December. Before signing a settlement, review it with a labor lawyer or the Ministry of Labor.')}</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 40px"><button class="btn solid" data-l="save">${L('Guardar análisis','Save analysis')}</button><button class="btn" data-l="print">${L('Imprimir','Print')}</button></div>
  <div id="lqS"></div></div>`;
  paintSaved()}
function resultHTML(r){
  return `<div style="overflow:auto"><table><thead><tr><th>${L('Concepto','Item')}</th><th class="num">${L('Te corresponde','Owed')}</th><th class="num">${L('Te pagaron','Paid')}</th><th class="num">${L('Diferencia','Difference')}</th></tr></thead><tbody>
  ${r.items.map(it=>{const pv=paid[it.id]===undefined||paid[it.id]===''?null:num(paid[it.id]),d=pv===null?null:Math.round(it.v-pv);
    return `<tr><td>${it.n}<div class="fx">${it.f}</div></td><td class="num">${fmtM(it.v)}</td><td class="num"><input data-p="${it.id}" type="number" value="${toStr(paid[it.id])}" style="width:110px;text-align:right"></td><td class="num ${cls(d)}">${diffTxt(d)}</td></tr>`}).join('')}
  <tr><td><b>${L('Total','Total')}</b></td><td class="num"><b>${fmtM(r.items.reduce((s,i)=>s+i.v,0))}</b></td><td></td><td></td></tr>
  </tbody></table></div>`}
const cls=d=>d===null?'':Math.abs(d)<1000?'ok':d>0?'bad':'';
const diffTxt=d=>d===null?'—':Math.abs(d)<1000?L('Correcto','Correct'):d>0?L('Te deben ','Owed ')+fmtM(d):L('Pagado de más ','Overpaid ')+fmtM(-d);
function paintResult(){const b=ov.querySelector('#lqR');if(b)b.innerHTML=resultHTML(calc());const dn=ov.querySelector('#lqD');if(dn){const r=calc();dn.textContent=r.days?L(`Días trabajados: ${r.days} (base 360).`,`Days worked: ${r.days} (360-day basis).`):L('Pon las dos fechas para calcular.','Enter both dates to calculate.')}}
function paintSaved(){
  const a=readJ(LK,[]),box=ov.querySelector('#lqS');if(!box)return;
  box.innerHTML=a.length?`<h3>${L('Análisis guardados','Saved analyses')}</h3>`+a.map((s,i)=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(s.start)} → ${esc(s.end)}<br><small class="note">${new Date(s.id).toLocaleDateString(lang==='en'?'en':'es')} · ${fmtM(s.total)}</small></span><span><button class="btn" data-l="open" data-i="${i}">${L('Abrir','Open')}</button> <button class="btn" data-l="del" data-i="${i}">${L('Borrar','Delete')}</button></span></div>`).join(''):''}

ov.addEventListener('input',e=>{const t=e.target;
  if(t.dataset.r!==undefined)rows[+t.dataset.r][t.dataset.f]=t.value;
  else if(t.dataset.k)st[t.dataset.k]=t.value;
  else if(t.dataset.p)paid[t.dataset.p]=t.value;
  else return;
  paintResult();
});
ov.addEventListener('change',e=>{if(e.target.dataset.k==='ind'){st.ind=e.target.checked?1:0;paintResult()}});
ov.addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b)return;const a=b.dataset.l;
  if(a==='x')ov.classList.remove('on');
  if(a==='hist'){if(!fromHistory())alert(L('No hay desprendibles guardados todavía.','No saved pay stubs yet.'));paintForm()}
  if(a==='clr'){blankRows();paid={};paintForm()}
  if(a==='print')window.print();
  if(a==='save'){const r=calc();const list=readJ(LK,[]);list.unshift({id:Date.now(),start:st.start,end:st.end,ind:st.ind,rows,paid,total:r.items.reduce((s,i)=>s+i.v,0)});try{localStorage.setItem(LK,JSON.stringify(list.slice(0,20)))}catch(err){}paintSaved()}
  if(a==='open'){const s=readJ(LK,[])[+b.dataset.i];if(s){st={start:s.start,end:s.end,ind:s.ind||0};rows=s.rows;paid=s.paid||{};paintForm()}}
  if(a==='del'){const list=readJ(LK,[]);list.splice(+b.dataset.i,1);try{localStorage.setItem(LK,JSON.stringify(list))}catch(err){}paintSaved()}
});
btn.onclick=()=>{setLabel();if(!rows.length)blankRows();paintForm();ov.classList.add('on');ov.scrollTop=0};
document.addEventListener('keydown',e=>{if(e.key==='Escape')ov.classList.remove('on')});
// cambia de idioma junto con MiSueldo
document.querySelectorAll('.lang button').forEach(b=>b.addEventListener('click',()=>{setTimeout(()=>{setLabel();if(ov.classList.contains('on'))paintForm()},0)}));
setLabel();
})();
