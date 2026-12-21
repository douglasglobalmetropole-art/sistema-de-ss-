(()=>{'use strict';
const pathSlug=location.pathname.match(/^\/(odvv|odcv|odls|odvt|odln|odcn|odno)(?:\/|$)/i)?.[1]?.toLowerCase();
const querySlug=new URLSearchParams(location.search).get('divisao');
const slug=pathSlug||querySlug;
const cfg={odvv:270,odcv:271,odls:272,odvt:355,odln:356,odcn:357,odno:360};
if(!Object.hasOwn(cfg,slug))return;
const root=document.querySelector('main[data-api-source="cache-consolidado"]');
if(!root||document.getElementById('cgmIndicadoresV24'))return;
const s=document.createElement('section');s.id='cgmIndicadoresV24';
s.innerHTML=`<style>
#cgmIndicadoresV24{font:inherit;display:grid;gap:12px;color:inherit;min-width:0}
#cgmIndicadoresV24 .v24-box{border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#fff;min-width:0}
.dark #cgmIndicadoresV24 .v24-box{background:#182435;border-color:#35465a;color:#e4ebf3}
#cgmIndicadoresV24 h2{font-size:15px;font-weight:700;margin:0 0 8px}#cgmIndicadoresV24 h3{font-size:13px;font-weight:600;margin:0 0 6px}
#cgmIndicadoresV24 .v24-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}#cgmIndicadoresV24 .v24-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#cgmIndicadoresV24 strong{display:block;font-size:20px;font-weight:700;color:#193b60}.dark #cgmIndicadoresV24 strong{color:#b9d6ff}
#cgmIndicadoresV24 label{display:grid;gap:3px;font-size:12px}#cgmIndicadoresV24 input,#cgmIndicadoresV24 select,#cgmIndicadoresV24 button{font:inherit;border:1px solid #94a3b8;border-radius:5px;padding:5px 8px;background:transparent;color:inherit}
#cgmIndicadoresV24 button{background:#193b60;color:white;cursor:pointer}#cgmIndicadoresV24 button:disabled{opacity:.5}#cgmIndicadoresV24 .v24-filters{display:flex;flex-wrap:wrap;align-items:end;gap:8px}
#cgmIndicadoresV24 table{width:100%;border-collapse:collapse;font-size:12px}#cgmIndicadoresV24 td,#cgmIndicadoresV24 th{text-align:left;padding:6px;border-bottom:1px solid #94a3b844}#cgmIndicadoresV24 .v24-scroll{overflow:auto}#cgmIndicadoresV24 p{font-size:12px;line-height:1.5;margin:6px 0}
@media(max-width:1100px){#cgmIndicadoresV24 .v24-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:650px){#cgmIndicadoresV24 .v24-two{grid-template-columns:1fr}#cgmIndicadoresV24 .v24-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style><div class="v24-box"><h2>Indicadores de atendimento</h2><div class="v24-filters"><label>Período<select id="v24preset"><option value="30">Últimos 30 dias</option><option value="7">Últimos 7 dias</option><option value="1">Hoje</option><option value="month">Mês atual</option><option value="all">Histórico disponível</option><option value="custom">Personalizado</option></select></label><label>Início<input type="date" id="v24ini"></label><label>Fim<input type="date" id="v24fim"></label><label>Localidade<select id="v24loc"><option value="">Todas da divisão</option></select></label><button type="button" id="v24apply">Aplicar</button></div><p id="v24note" role="status">Aguardando dados locais.</p></div><div class="v24-grid">${['Cumprimento dos prazos','Dentro do prazo','Fora do prazo','Próximas do vencimento','Vencidas em aberto','Tempo médio de atendimento'].map((x,i)=>`<div class="v24-box"><h3>${x}</h3><strong id="v24k${i}">—</strong></div>`).join('')}</div><div class="v24-two"><div class="v24-box v24-scroll"><h2>Indicadores por tipo de serviço</h2><table><thead><tr><th>Serviço</th><th>Avaliadas</th><th>No prazo</th><th>Fora</th><th>TMA</th><th>%</th><th>Situação</th></tr></thead><tbody id="v24groups"></tbody></table></div><div class="v24-box v24-scroll"><h2>Desempenho por localidade</h2><table><thead><tr><th>Localidade</th><th>Avaliadas</th><th>No prazo</th><th>Fora</th><th>TMA</th><th>%</th><th>Situação</th></tr></thead><tbody id="v24cities"></tbody></table></div></div><div class="v24-box"><h2>Tempos médios operacionais</h2><div class="v24-grid" id="v24stages"></div></div>`;

const cards=document.getElementById('cgmCardsInformativos');
if(!cards)return;
cards.before(s);

const filters=s.querySelector('.v24-filters');
const filterBox=filters.parentElement;
const note=filterBox.querySelector('#v24note');

filterBox.classList.add('v24-filterbar');
filterBox.querySelector('h2').remove();

const heading=document.createElement('h2');
heading.className='v24-heading';
heading.textContent='INDICADORES OPERACIONAIS — TEMPO DE ATENDIMENTO';
filterBox.after(heading);

const style=document.createElement('style');
style.textContent=`
#cgmIndicadoresV24{gap:8px}
#cgmIndicadoresV24 .v24-box{padding:10px}
#cgmIndicadoresV24 .v24-filterbar{
  padding:5px 8px;
  background:transparent;
  border:0;
}
#cgmIndicadoresV24 .v24-filters{
  justify-content:flex-end;
  gap:6px;
}
#cgmIndicadoresV24 .v24-filters label{
  display:flex;
  align-items:center;
  font-size:11px;
}
#cgmIndicadoresV24 .v24-filters input,
#cgmIndicadoresV24 .v24-filters select{
  padding:3px 6px;
}
#cgmIndicadoresV24 #v24note{
  font-size:10px;
  margin:3px 0 0;
  text-align:right;
}
#cgmIndicadoresV24 .v24-heading{
  font-size:12px;
  margin:0;
  letter-spacing:.3px;
}
#cgmIndicadoresV24 .v24-grid h3{
  font-size:11px;
  min-height:16px;
}
#cgmIndicadoresV24 .v24-grid strong{
  font-size:21px;
}
#cgmIndicadoresV24 .v24-two{
  grid-template-columns:minmax(0,58fr) minmax(0,42fr);
}
#cgmIndicadoresV24 .v24-two td,
#cgmIndicadoresV24 .v24-two th{
  padding:5px;
  font-size:11px;
}
#cgmIndicadoresV24 #v24stages strong{
  font-size:14px;
}
#cgmIndicadoresV24 #v24stages>div{
  border-bottom:3px solid #94a3b8;
  padding-bottom:5px;
}
@media(max-width:750px){
  #cgmIndicadoresV24 .v24-two{
    grid-template-columns:1fr;
  }
}
`;

style.textContent+=`
main[data-api-source] > #cgmIndicadoresV24{
    display:grid!important;
    grid-template-columns:minmax(0,1fr)!important;
    width:100%;
    gap:8px;
}
#cgmIndicadoresV24 > div,
#cgmIndicadoresV24 > h2{
    grid-column:1/-1;
    min-width:0;
}
#cgmIndicadoresV24 .v24-grid{
    grid-template-columns:repeat(6,minmax(0,1fr));
}
#cgmIndicadoresV24 .v24-grid > .v24-box{
    min-height:76px;
}
#cgmIndicadoresV24 .v24-two{
    grid-template-columns:minmax(0,1fr) minmax(0,1fr);
}
#cgmIndicadoresV24 .v24-heading{
    padding:4px 0;
}
#cgmIndicadoresV24 .v24-filters{
    justify-content:flex-start;
}
#cgmIndicadoresV24 #v24note{
    text-align:left;
}
@media(max-width:1000px){
    #cgmIndicadoresV24 .v24-grid{
        grid-template-columns:repeat(3,minmax(0,1fr));
    }
}
@media(max-width:650px){
    #cgmIndicadoresV24 .v24-grid{
        grid-template-columns:repeat(2,minmax(0,1fr));
    }
    #cgmIndicadoresV24 .v24-two{
        grid-template-columns:1fr;
    }
}
`;
s.append(style);


const $=id=>document.getElementById(id), fmt=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('pt-BR'):'—', dur=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?`${Math.floor(Math.round(n)/60)}h ${String(Math.round(n)%60).padStart(2,'0')}min`:'—';
const names=['Abertura até recepção','Recepção até envio','Envio até início','Execução informada SISCOM','Conclusão até retorno','Retorno até baixa'];
const labels={'ELIMINACAO DE VAZAMENTOS':'Eliminação de vazamentos','FALTA DE AGUA':'Falta de água','PAVIMENTACAO PRIMARIA':'Pavimentação primária','PAVIMENTACAO ASFALTICA':'Pavimentação asfáltica'};
function table(id,rows){const el=$(id);el.replaceChildren();for(const r of rows){const tr=document.createElement('tr');for(const v of r){const td=document.createElement('td');td.textContent=v;tr.append(td)}el.append(tr)}}
function stages(rows=[]){$('v24stages').replaceChildren();names.forEach((x,i)=>{const el=document.createElement('div'),l=document.createElement('h3'),v=document.createElement('strong');l.textContent=x;v.textContent=dur(rows[i]?.media);el.append(l,v);$('v24stages').append(el)})}
function blank(){for(let i=0;i<6;i++)$('v24k'+i).textContent='—';table('v24groups',Object.values(labels).map(n=>[n,'—','—','—','—','—','—']));table('v24cities',[]);stages()}
function preset(){const p=$('v24preset').value;if(p==='custom')return;const t=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());$('v24fim').value=t;if(p==='all')$('v24ini').value='';else if(p==='month')$('v24ini').value=t.slice(0,7)+'-01';else {const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1-Number(p));$('v24ini').value=d.toISOString().slice(0,10)}}
let busy=false;async function load(){if(busy)return;const a=$('v24ini').value,b=$('v24fim').value;if(a&&b&&a>b){$('v24note').textContent='Período inválido.';return}busy=true;$('v24apply').disabled=true;blank();try{const q=new URLSearchParams({inicio:a,fim:b,municipio:$('v24loc').value});const r=await fetch('/'+slug+'/api/home-indicadores-v24?'+q,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(d.contrato!==cfg[slug]||String(d.divisao).replace(/-/g,'').toLowerCase()!==slug)throw Error('Divisão divergente');const old=$('v24loc').value;$('v24loc').replaceChildren(new Option('Todas da divisão',''),...(d.localidades||[]).map(x=>new Option(x,x)));if((d.localidades||[]).includes(old))$('v24loc').value=old;const m=d.metas||{};
const pct=n=>typeof n==='number'?n.toFixed(1).replace('.',',')+'%':'—';
const situ=x=>x?.percentual==null?'Sem dados':x.percentual>=90?'Meta atingida':'Abaixo da meta';
const linha=(n,x)=>[n,fmt(x?.avaliadas),fmt(x?.no_prazo),fmt(x?.fora_prazo),dur(x?.tma),pct(x?.percentual),situ(x)];
[pct(m.percentual),fmt(m.no_prazo),fmt(m.fora_prazo),fmt(m.proximas),fmt(m.vencidas),dur(d.tma)].forEach((v,i)=>$('v24k'+i).textContent=v);table('v24groups',Object.entries(labels).map(([k,l])=>{const x=d.groups.find(y=>y.nome===k);return linha(l,x)}));table('v24cities',(d.municipios||[]).map(x=>linha(x.nome,x)));stages(d.stages);$('v24note').textContent='Amostra de TMA: '+fmt(d.amostra)+' SS. Execução SISCOM: '+fmt(d.stages?.[3]?.n)+' SS com horário inicial e final. Snapshot histórico: '+String(d.snapshot_historico||'—').slice(0,16).replace('T',' ')+'. Metas operacionais: 6h vazamentos e pavimentação primária; 48h asfalto. Falta de água sem meta. Vencimentos sem cobertura confirmada. As filas originais acima mantêm o recorte de cada fonte.'}catch(e){$('v24note').textContent='Indicadores indisponíveis: '+e.message}finally{busy=false;$('v24apply').disabled=false}}
$('v24preset').onchange=preset;for(const id of ['v24ini','v24fim'])$(id).onchange=()=>$('v24preset').value='custom';$('v24apply').onclick=load;preset();blank();load();
})();
