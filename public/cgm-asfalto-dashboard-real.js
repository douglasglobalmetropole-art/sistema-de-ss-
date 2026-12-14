(()=>{'use strict';
const d=document, el=id=>d.getElementById(id), route=location.pathname.match(/^\/(odvv|odcv|odls)\/asfalto\/?$/i);
if(!route)return;
const div=route[1].toLowerCase(),codigo='O-'+div.slice(1).toUpperCase();
const fmt=n=>Number(n).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const val=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0;
const mon=x=>String(x.data_execucao??'').slice(0,7);
const monthLabel=s=>s.slice(5,7)+'/'+s.slice(0,4);
let data=null,loading=false,last=0,selected='',error='',observer=null;
const title=t=>[...el('cgmStDashboard').querySelectorAll('h2')].find(x=>x.textContent.trim()===t)?.parentElement;
const node=(tag,text)=>{const n=d.createElement(tag);if(text!=null)n.textContent=String(text);return n};
function set(id,text){const n=el(id);if(n&&n.textContent!==text)n.textContent=text;}
function desc(id,text){const n=el(id)?.parentElement?.querySelector('small');if(n)n.textContent=text;}
function table(panel,headers,rows){if(!panel)return;let t=panel.querySelector('table');if(!t){t=node('table');panel.append(t)};const head=node('thead'),hr=node('tr');headers.forEach(x=>hr.append(node('th',x)));head.append(hr);const body=node('tbody');for(const r of rows){const tr=node('tr');r.forEach(x=>tr.append(node('td',x)));body.append(tr)}if(!rows.length){const tr=node('tr'),td=node('td','Nenhum registro no recorte.');td.colSpan=headers.length;tr.append(td);body.append(tr)}t.replaceChildren(head,body);const p=panel.querySelector('p.cgmDashEmpty');if(p)p.remove();}
function summary(panel,text){if(!panel)return;let p=panel.querySelector(':scope > p');if(!p){p=node('p');panel.append(p)}p.textContent=text;}
function original(){try{return typeof state!=='undefined'&&state?state:null}catch(_){return null}}
function group(rows,key){const out=new Map();for(const x of rows){const k=key(x)||'Não informado';if(!out.has(k))out.set(k,{ss:new Set(),area:0});const g=out.get(k);g.ss.add(x.ss);g.area+=Number(x.area_executada)}return out;}
// CGM_ASFALTO_RESUMO_V6
const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const area=n=>fmt(n)+' m²';
const validMonth=x=>/^\d{4}-\d{2}$/.test(x||'')?x:'';
const measured=new Set(['aprovada','com_analista','com_contratada','com_controlador','com_supervisor']);
function classification(m,ok){if(!ok||!m)return 'unknown';const k=String(m.status_resumido||'').toLowerCase();if(k==='cancelada')return 'cancel';if(k==='sem_medicao'&&Number(m.tem_medicao)===0)return 'unmeasured';if(measured.has(k)&&Number(m.tem_medicao)===1)return 'measured';return 'unknown';}
function model(data){
 const notes=new Map(),meds=new Map(),teams=new Map();
 for(const n of data.notas||[]){if(notes.has(n.ss))throw Error('SS duplicada Asfalto');notes.set(n.ss,n);}
 for(const m of data.medicao||[]){if(Number(m.cd_servico_solicitado)!==3990)continue;if(meds.has(m.ss))throw Error('SS duplicada medicao');meds.set(m.ss,m);}
 for(const r of data.registros||[]){if(!['AUTOMATICA','CONFERIR'].includes(r.status_conferencia)||!String(r.equipe||'').trim())continue;if(!teams.has(r.ss))teams.set(r.ss,{confirmed:new Map(),review:new Map()});const t=teams.get(r.ss);const label=String(r.equipe).trim();(r.status_conferencia==='AUTOMATICA'?t.confirmed:t.review).set(norm(label).replace(/\s*-\s*/g,' - '),label);}
 const closed=[];
 for(const n of notes.values()){
  if(norm(n.status_ss)!=='ENCERRADA')continue;
  const m=meds.get(n.ss),t=teams.get(n.ss),all=new Map([...(t?.review||[]),...(t?.confirmed||[])]);
  let team='Equipe não localizada',source='Sem vínculo uMov';
  if(all.size>1){team='Múltiplas equipes';source='Conferir autoria';}
  else if(all.size===1){team=[...all.values()][0];source=t.confirmed.size?'Memorial automático':'uMov — a conferir';}
  const mod=norm(n.equipe);const modalidade=mod==='HH'?'HH':mod==='PRODUCAO'?'Produção':mod==='SEM EQUIPE'?'Sem equipe':'Não informada';
  closed.push({...n,area_executada:val(n.area_m2)?Number(n.area_m2):null,month:validMonth(mon(m||{})),classification:classification(m,data.avaliacao_ok),team,source,modalidade});
 }
 return {closed,notes,meds};
}
function stats(rows){const o={count:rows.length,total:0,measured:0,unmeasured:0,unknown:0,cancel:0,missing:0,zero:0,macroBad:0,counts:{measured:0,unmeasured:0,unknown:0,cancel:0}};for(const r of rows){o.counts[r.classification]++;if(String(r.macro||'')!=='3990')o.macroBad++;if(!val(r.area_executada)){o.missing++;continue;}const a=Number(r.area_executada);if(a===0)o.zero++;o.total+=a;o[r.classification]+=a;}return o;}
function finances(m,ok,selected){
 const out={count:0,valor:0,aprovado:0,linkedCount:0,linkedValue:0,outsideCount:0,outsideValue:0,otherCount:0,otherValue:0,semCount:0,semLinked:0,semValor:0,semValorCount:0,unknown:0,missingValue:0,statuses:new Map()};if(!ok)return out;
 for(const x of m.meds.values()){
  if(selected&&validMonth(mon(x))!==selected)continue;
  const cl=classification(x,ok),label=x.status_resumido_nome||x.status_resumido||'Não informado',n=m.notes.get(x.ss),linked=!!n&&norm(n.status_ss)==='ENCERRADA',scope=linked?'linked':n?'other':'outside';
  if(!out.statuses.has(label))out.statuses.set(label,{n:0,v:0,linked:0,linkedValue:0,outside:0,other:0});const g=out.statuses.get(label);g.n++;g[scope]++;
  if(cl==='measured'){
   out.count++;out[scope+'Count']++;
   if(val(x.valor_total)){const v=Number(x.valor_total);out.valor+=v;out[scope+'Value']+=v;g.v+=v;if(linked)g.linkedValue+=v;if(x.status_resumido==='aprovada')out.aprovado+=v;}else out.missingValue++;
  }else if(cl==='unmeasured'){
   out.semCount++;if(linked){out.semLinked++;if(val(n.totalAsfalto)&&Number(n.totalAsfalto)>0){out.semValorCount++;out.semValor+=Number(n.totalAsfalto);}}
  }else if(cl==='unknown')out.unknown++;
 }return out;
}
function render(){
 const dash=el('cgmStDashboard');if(!dash)return;const medpanel=title('Medição e avaliação');if(!data){if(error)summary(medpanel,error);return;}
 const m=model(data), months=[...new Set([...m.closed.map(r=>r.month),...[...m.meds.values()].map(x=>validMonth(mon(x)))].filter(Boolean))].sort().reverse();
 const sel=dash.querySelector('.cgm-st-intro select');if(sel){if(!sel.dataset.cgmReal){sel.dataset.cgmReal='1';sel.disabled=false;sel.addEventListener('change',()=>{selected=sel.value;render()});}const keys=['',...months,'undated'];if([...sel.options].map(x=>x.value).join('|')!==keys.join('|')){sel.replaceChildren(...keys.map(k=>{const o=node('option',k==='undated'?'Sem data de execução':k?monthLabel(k):'Todo o histórico disponível');o.value=k;return o}));}if(!keys.includes(selected))selected='';sel.value=selected;}
 const scoped=m.closed.filter(x=>!selected||(selected==='undated'?!x.month:x.month===selected)), f=stats(scoped), fin=finances(m,data.avaliacao_ok,selected==='undated'?'__sem_data__':selected);
 // Para sem data, a parte financeira usa apenas registros sem data oficial.
 const financial=selected==='undated'?finances({...m,meds:new Map([...m.meds].filter(([_,x])=>!validMonth(mon(x))))},data.avaliacao_ok,''):fin;
 function label(id,s){const n=el(id)?.parentElement?.querySelector('span');if(n)n.textContent=s;}
 label('cgmStK0','SS pendentes de programação');label('cgmStK1','SS encerradas');label('cgmStK3','Área executada (ref. Asfalto)');label('cgmStK4','Área com medição');label('cgmStK5','Área sem medição confirmada');
 set('cgmStK1',String(f.count));desc('cgmStK1','SS únicas encerradas na base de Asfalto');set('cgmStK3',area(f.total));desc('cgmStK3','Área cadastrada nas SS encerradas');
 set('cgmStK4',data.avaliacao_ok?area(f.measured):'—');desc('cgmStK4','Área cadastrada nas encerradas com medição válida');set('cgmStK5',data.avaliacao_ok?area(f.unmeasured):'—');desc('cgmStK5','Área cadastrada nas encerradas sem medição confirmada');
 label('cgmStK6','Valor medido • macro 3990');label('cgmStK7','Valor não medido (parcial)');set('cgmStK6',data.avaliacao_ok?money(financial.valor):'—');desc('cgmStK6',data.avaliacao_ok?financial.count+' SS • Aprovado: '+money(financial.aprovado)+' • Em tramitação: '+money(financial.valor-financial.aprovado):'Consulta SISCOM indisponível');set('cgmStK7',data.avaliacao_ok&&(financial.semValorCount||!financial.semCount)?money(financial.semValor):'—');desc('cgmStK7',data.avaliacao_ok?'Estimativa parcial • '+financial.semValorCount+' de '+financial.semCount+' SS sem medição com valor cadastrado':'Consulta SISCOM indisponível');
 const st=original(), pending=Array.isArray(st?.pendentes)?st.pendentes:null, pg=new Map();for(const x of pending||[]){const k=x.setor||'Não informado';if(!pg.has(k))pg.set(k,new Set());pg.get(k).add(x.ss);}
 const groups=(rows,key)=>{const o=new Map();for(const x of rows){const k=key(x)||'Não informado';if(!o.has(k))o.set(k,[]);o.get(k).push(x);}return o;};const sg=groups(scoped,x=>x.setor), eg=groups(scoped,x=>JSON.stringify([x.team,x.source])), keys=[...new Set([...pg.keys(),...sg.keys()])].sort((a,b)=>(pg.get(b)?.size||0)-(pg.get(a)?.size||0)||a.localeCompare(b));
 table(title('Consolidado por setor'),['Setor','SS pendentes (atual)','SS encerradas','Área cadastrada','Com medição','Sem medição'],keys.map(k=>{const s=stats(sg.get(k)||[]);return [k,pending?(pg.get(k)?.size||0):'—',s.count,area(s.total),data.avaliacao_ok?area(s.measured):'—',data.avaliacao_ok?area(s.unmeasured):'—'];}));
 table(title('Acompanhamento das equipes'),['Equipe uMov','Origem / conferência','SS encerradas','Área cadastrada'],[...eg].map(([k,r])=>[k,stats(r)]).sort((a,b)=>b[1].total-a[1].total).map(([k,s])=>[...JSON.parse(k),s.count,area(s.total)]));
 table(title('Status de avaliação das medições'),['Status SISCOM • macro 3990','SS','Valor medido'],data.avaliacao_ok?[...financial.statuses].sort((a,b)=>b[1].n-a[1].n).map(([k,g])=>[k,g.n,money(g.v)]):[]);
 const mg=groups(scoped,x=>x.month||'Sem data');table(title('Evolução da área executada e medida'),['Mês de execução SISCOM','SS encerradas','Área cadastrada','Área com medição'],[...mg].sort((a,b)=>a[0]==='Sem data'?1:b[0]==='Sem data'?-1:b[0].localeCompare(a[0])).map(([k,r])=>{const s=stats(r);return [k==='Sem data'?k:monthLabel(k),s.count,area(s.total),data.avaliacao_ok?area(s.measured):'—'];}));
 const modStats=[...groups(scoped,x=>x.modalidade)].map(([k,r])=>[k,r.length,area(stats(r).total)]);
 let extra=el('cgmAsfaltoConciliacaoV6');if(!extra&&medpanel){extra=node('details');extra.id='cgmAsfaltoConciliacaoV6';const heading=node('summary','Conferência dos dados');extra.append(heading);medpanel.append(extra);}
 if(extra){const headers=['Conciliação — mesmo recorte','SS','Área cadastrada','Valor SISCOM'];const blank='—';const rows=[['Encerradas com medição',f.counts.measured,area(f.measured),money(financial.linkedValue)],['Encerradas sem medição',f.counts.unmeasured,area(f.unmeasured),blank],['Encerradas sem vínculo / inconclusivas',f.counts.unknown,area(f.unknown),blank],['Encerradas canceladas',f.counts.cancel,area(f.cancel),blank],['Com medição fora da base Asfalto',financial.outsideCount,blank,money(financial.outsideValue)],['Com medição em outras situações da base',financial.otherCount,blank,money(financial.otherValue)],['Total medido macro 3990',financial.count,blank,money(financial.valor)]];table(extra,headers,data.avaliacao_ok?rows:[]);}
 const teamPanel=title('Acompanhamento das equipes');if(teamPanel){let mod=el('cgmAsfaltoModalidadesV6');if(!mod){mod=node('p');mod.id='cgmAsfaltoModalidadesV6';teamPanel.append(mod);}mod.textContent='Modalidades cadastradas (não são equipes): '+modStats.map(x=>x[0]+': '+x[1]+' SS / '+x[2]).join(' | ');}
 const review=(data.registros||[]).filter(x=>x.status_conferencia==='CONFERIR').length;
 summary(medpanel,data.avaliacao_ok?'Valores integrais da macro 3990. Aprovado: '+money(financial.aprovado)+' | Em tramitação: '+money(financial.valor-financial.aprovado)+'. Áreas de referência do Asfalto; valor não medido parcial.':'Consulta SISCOM indisponível; valores não apurados.');
 if(extra){let p=el('cgmAsfaltoAuditoriaV6');if(!p){p=node('p');p.id='cgmAsfaltoAuditoriaV6';extra.append(p);}p.textContent='Área de referência: pavimentacao_ss.area_m2 nas SS encerradas, uma vez por SS. Não é quantidade faturada nem comprovação física. '+(data.avaliacao_ok?'Área sem vínculo de medição localizado ou status inconclusivo: '+area(f.unknown)+'; cancelada: '+area(f.cancel)+'. Macro 3990: aprovado '+money(financial.aprovado)+'; '+financial.missingValue+' medições sem valor registrado.':'Consulta SISCOM indisponível; áreas de medição não apuradas.')+' Valor não medido é estimativa parcial das encerradas, sem substituir valores ausentes. '+f.macroBad+' encerradas com código macro divergente/ausente na base; filtro financeiro usa exclusivamente o SISCOM. '+(f.missing+f.zero)+' encerradas sem área positiva. '+(data.memorial_ok?review+' tarefas aguardam conferência no memorial (histórico).':'Memorial indisponível para atribuir equipes.')+' Filtro por mês de execução SISCOM; pendências atuais não mudam.';}
}
async function load(){if(loading||Date.now()-last<300000)return;loading=true;last=Date.now();try{const r=await fetch('/'+div+'/api/asfalto/dashboard-real',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(55000)});const j=await r.json();if(!r.ok||!j.ok||j.divisao!==codigo||!Array.isArray(j.registros)||!Array.isArray(j.notas))throw Error('Consulta indisponível');data=j;error='';}catch(e){error='Base de Asfalto indisponível. Utilize o botão Início após recuperar a conexão.';}finally{loading=false;render();}}
function init(){const dash=el('cgmStDashboard');if(!dash)return;el('cgmStHome')?.addEventListener('click',()=>{render();load()});for(const id of ['cgmStK0','cgmStK2','cgmStSectors']){const n=el(id);if(n){observer??=new MutationObserver(()=>render());observer.observe(n,{childList:true,characterData:true,subtree:true});}}render();load();}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>setTimeout(init,0),{once:true});else setTimeout(init,0);
})();
