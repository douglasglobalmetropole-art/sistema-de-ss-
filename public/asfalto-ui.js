'use strict';
const $=id=>document.getElementById(id);
const div=location.pathname.match(/^\/(odvv|odcv|odls)\/asfalto\/?$/i)?.[1].toLowerCase();
const nome=div?'O-'+div.slice(1).toUpperCase():'';
const hoje=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v===null||v===undefined||v===''?'—':Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const dia=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
const team=v=>CGMCronogramaAsfalto.rotuloEquipe(v);
let a=0,rows=[],state=null,q={},offset=0,shown=[],cronView='prev',selection=new Set(),busy=false;
const colsBase=[['ss','SS'],['tipo','TIPO DE EQUIPE'],['div','DIVISÃO'],['rua','RUA'],['bairro','BAIRRO'],['city','CIDADE'],['setor','SETOR'],['macro','MACRO'],['medida','MEDIDAS SOLICITADAS'],['area','ÁREA SOLICITADA (m²)'],['data','DATA ABERTURA']];
const bySS=()=>new Map((state?.notas||[]).map(n=>[n.ss,n]));
const adapt=(n,p)=>({key:p?.id||n.ss,ss:n.ss,tipo:team(p?.equipe||n.equipe),div:nome,rua:n.endereco,bairro:n.bairro,city:n.cidade,setor:n.setor,macro:[n.macro,n.macro_descricao].filter(Boolean).join(' - '),medida:n.medida||'—',area:p?.area_m2??n.area_m2,area_num:Number(p?.area_m2??n.area_m2)||0,data:p?(p.executada?p.data_execucao:p.data_programada):String(n.data_registro||'').slice(0,10),status:n.status_ss,equipe:p?.equipe||n.equipe,nota:n,programa:p,situacao_umov:situacaoProgramada(n.ss),observacoes:observacaoProgramada(p)});
function filter(r){return (!$('tipo').value||$('tipo').value===r.tipo)&&(!$('city').value||$('city').value===r.city)&&(!$('di').value||r.data&&r.data>=$('di').value)&&(!$('df').value||r.data&&r.data<=$('df').value);}
function tab(n){
 a=n;q={};offset=0;selection.clear();
 if(a===1)carregarProgramacaoLocal();
 render();
}
function clearFilters(){$('tipo').value=$('city').value=$('di').value=$('df').value='';q={};offset=0;render()}
function setFilter(k,v){q[k]=v;offset=0;render()}
function paginate(n){offset=Math.max(0,offset+n*Number($('limit').value));render()}
function showError(msg){cgmCronLayoutLimpar();$('grid').innerHTML='<tbody><tr><td>'+esc(msg)+'</td></tr></tbody>';$('summary').textContent='';$('count').textContent='';$('notice').textContent=msg;}
async function refresh(){
 if(a===1)carregarProgramacaoLocal();
if(a===2){memoriaLocal=null;memorial();return}if(busy)return;busy=true;atualizarAcoesAsfalto();$('notice').textContent='Consultando Supabase…';try{if(!div)throw Error('Acesse a pagina de asfalto da sua divisao.');const r=await fetch('/'+div+'/api/asfalto/dados',{credentials:'same-origin',cache:'no-store'});const data=await r.json();if(!r.ok||!data.ok)throw Error(data.error||'Falha na consulta');state=data;const old=$('city').value;$('city').replaceChildren(new Option('Todas',''),...data.cidades.map(c=>new Option(c,c)));if(data.cidades.includes(old))$('city').value=old;$('notice').textContent='Asfalto • consulta real ao Supabase';$('conn').textContent='Supabase conectado';offset=0;render();}catch(e){state=null;shown=[];selection.clear();$('conn').textContent='Sem conexão';showError(e.message);}finally{busy=false;atualizarAcoesAsfalto()}}

// CGM_PROGRAMACAO_DIARIA_V3

const colsProgramacao=[
 ['ss','SS'],
 ['tipo','TIPO DE EQUIPE'],
 ['rua','RUA'],
 ['bairro','BAIRRO'],
 ['city','CIDADE'],
 ['setor','SETOR'],
 ['area','ÁREA PROGRAMADA (m²)'],
 ['data','DATA PROGRAMAÇÃO'],
 ['situacao_umov','SITUAÇÃO UMOV'],
 ['observacoes','OBSERVAÇÕES']
];


// CGM_PROGRAMACAO_UMOV_V4

let dadosProgramacaoLocal=null;
let consultandoProgramacao=false;
let erroProgramacao=false;

async function carregarProgramacaoLocal(){
 if(consultandoProgramacao)return;

 consultandoProgramacao=true;
 erroProgramacao=false;

 try{
  const r=await fetch(
   '/'+div+'/api/asfalto/memorial',
   {credentials:'same-origin',cache:'no-store'}
  );

  const d=await r.json();

  if(!r.ok||!d.ok||d.divisao!==nome)
   throw Error('Falha na consulta local');

  if(!Array.isArray(d.situacoes_umov)||
     !Array.isArray(d.observacoes_programacao))
   throw Error('Dados locais indisponiveis');

  dadosProgramacaoLocal=d;

 }catch(e){
  erroProgramacao=true;
  dadosProgramacaoLocal=null;
 }finally{
  consultandoProgramacao=false;
  if(a===1)render();
 }
}

function situacaoProgramada(ss){

 if(erroProgramacao)return 'Consulta indisponível';

 if(!dadosProgramacaoLocal)
  return 'Consultando...';

 const tarefas=dadosProgramacaoLocal.situacoes_umov
  .filter(r=>r.ss===ss&&r.divisao===nome);

 if(!tarefas.length)return 'Não sincronizada';

 const situacoes=[...new Set(
  tarefas.map(r=>r.situacao_umov||'Não informada')
 )];

 return situacoes.length===1
  ?situacoes[0]
  :'Conferir tarefas: '+situacoes.join(' / ');
}

function observacaoProgramada(p){

 if(!p||!dadosProgramacaoLocal)return '';

 const r=dadosProgramacaoLocal.observacoes_programacao
  .find(o=>String(o.programacao_id)===String(p.id)
   &&o.ss===p.ss&&o.divisao===nome);

 return r?.observacoes||'';
}

function visibleCols(){if(a===1)return colsProgramacao;if(a===0)return colsBase;const c=colsBase.map(x=>[...x]);c[c.length-1][1]=a===2?'DATA EXECUÇÃO':'DATA PROGRAMAÇÃO';c.find(x=>x[0]==='area')[1]='ÁREA PROGRAMADA (m²)';c.push(['status','STATUS SISCOM']);return c;}
function table(data,cols,detail=true,selectable=false){shown=data.filter(r=>Object.entries(q).every(([k,v])=>String(r[k]??'').toLowerCase().includes(v.toLowerCase())));const limit=Number($('limit').value);offset=Math.min(offset,Math.max(0,Math.floor((shown.length-1)/limit)*limit));const visible=shown.slice(offset,offset+limit);const lead=selectable?'<th><input type="checkbox" id="all"></th>':'';
 $('grid').innerHTML='<thead><tr>'+lead+cols.map(c=>'<th>'+esc(c[1])+'</th>').join('')+(detail?'<th>AÇÕES</th>':'')+'</tr><tr class="filters">'+(selectable?'<td></td>':'')+cols.map(c=>'<td><input data-col="'+esc(c[0])+'" value="'+esc(q[c[0]]||'')+'" placeholder="Filtrar..."></td>').join('')+(detail?'<td></td>':'')+'</tr></thead><tbody>'+visible.map((r,i)=>'<tr>'+(selectable?'<td><input type="checkbox" data-sel="'+i+'" '+(selection.has(r.key)?'checked':'')+'></td>':'')+cols.map(c=>'<td>'+esc(c[0]==='area'?fmt(r.area):c[0]==='data'?dia(r.data):r[c[0]])+'</td>').join('')+(detail?'<td><button data-detail="'+i+'">Consultar</button></td>':'')+'</tr>').join('')+(visible.length?'':'<tr><td colspan="20">Nenhuma SS encontrada.</td></tr>')+'</tbody>';
 $('grid').querySelectorAll('[data-col]').forEach(e=>e.onchange=()=>setFilter(e.dataset.col,e.value));$('grid').querySelectorAll('[data-detail]').forEach(e=>e.onclick=()=>details(visible[Number(e.dataset.detail)]));$('grid').querySelectorAll('[data-sel]').forEach(e=>e.onchange=()=>{const k=visible[Number(e.dataset.sel)].key;e.checked?selection.add(k):selection.delete(k);updateCount()});if($('all')){$('all').checked=visible.length>0&&visible.every(r=>selection.has(r.key));$('all').onchange=e=>{visible.forEach(r=>e.target.checked?selection.add(r.key):selection.delete(r.key));render()}}if(a===0&&state?.pode_editar){$('grid').querySelectorAll('[data-detail]').forEach(e=>{const b=document.createElement('button');b.type='button';b.textContent='Editar';b.onclick=()=>abrirEdicaoAsfalto(visible[Number(e.dataset.detail)]);e.parentElement.append(' ',b);});}editarObservacoesTabela(visible);updateCount();$('prev').disabled=offset===0;$('next').disabled=offset+limit>=shown.length;
}

// CGM_EDICAO_OBSERVACOES_V1

async function salvarObservacaoTabela(r,input,botao){

 const anterior=r.observacoes||'';
 const novo=input.value;

 if(novo===anterior)return;

 input.disabled=true;
 botao.disabled=true;
 botao.textContent='Salvando...';

 try{

  const resposta=await fetch(
   '/'+div+'/api/asfalto/observacoes',
   {
    method:'POST',
    credentials:'same-origin',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
     programacao_id:String(r.programa.id),
     ss:r.ss,
     observacoes:novo
    })
   }
  );

  const dados=await resposta.json();

  if(!resposta.ok||!dados.ok||!dados.registro)
   throw Error(dados.error||'Falha ao salvar');

  if(dadosProgramacaoLocal){
   dadosProgramacaoLocal.observacoes_programacao=
    dadosProgramacaoLocal.observacoes_programacao.filter(
     o=>String(o.programacao_id)!==String(r.programa.id)
    );

   dadosProgramacaoLocal.observacoes_programacao.push(
    dados.registro
   );
  }

  r.observacoes=dados.registro.observacoes;

  botao.textContent='Salvo';

  $('notice').textContent=
   'Observação salva por '+dados.registro.atualizado_por;

 }catch(e){
  $('notice').textContent=e.message;
  botao.textContent='Tentar novamente';
 }finally{
  input.disabled=false;
  botao.disabled=false;
 }
}

function editarObservacoesTabela(visible){

 if(a!==1)return;

 const indice=colsProgramacao.findIndex(
  c=>c[0]==='observacoes'
 );

 $('grid').querySelectorAll('tbody tr').forEach((tr,i)=>{

  const r=visible[i];
  if(!r||!r.programa)return;

  const td=tr.cells[indice];
  if(!td)return;

  const input=document.createElement('textarea');

  input.value=r.observacoes||'';
  input.maxLength=2000;
  input.rows=2;
  input.placeholder='Observações...';
  input.style.width='100%';
  input.style.minWidth='160px';
  input.style.resize='vertical';

  const botao=document.createElement('button');

  botao.type='button';
  botao.textContent='Salvar';
  botao.onclick=()=>salvarObservacaoTabela(r,input,botao);

  td.replaceChildren(input,botao);

 });
}

function updateCount(){atualizarAcoesAsfalto();$('count').textContent=`Exibindo ${shown.length?offset+1:0}–${Math.min(shown.length,offset+Number($('limit').value))} de ${shown.length} registros${a===0?' • Selecionadas: '+selection.size:''}`;}
function details(r){$('mt').textContent='SS — '+r.ss;$('mb').innerHTML='<table>'+[['Município',r.city],['Bairro',r.bairro],['Endereço',r.rua],['Setor',r.setor],['Tipo de equipe',r.tipo],['Medidas solicitadas',r.medida],['Área solicitada (m²)',fmt(r.nota?.area_m2??r.area)],...(a===1?[['Situação uMov',r.situacao_umov],['Observações',r.observacoes||'—']]:[['Status SISCOM',r.status]]),['Data',dia(r.data)],['Área da programação (m²)',r.programa?fmt(r.programa.area_m2):'—'],['SS cobrada',r.programa?.ss_cobrada||'—']].map(x=>'<tr><th>'+esc(x[0])+'</th><td>'+esc(x[1])+'</td></tr>').join('')+'</table><p>Consulta dos campos existentes na base; não são inventadas dimensões ausentes.</p>';$('modal').showModal()}
function render(){cgmCronLayoutLimpar();for(let i=0;i<4;i++)$('t'+i).classList.toggle('active',a===i);$('cronControls').style.display=a===3?'':'none';$('action').style.display=a===0?'':'none';$('summary').textContent='';atualizarAcoesAsfalto();if(!state)return;$('notice').textContent='Asfalto • consulta real ao Supabase';if(a===3){cronograma();return}if(a===2){memorial();return}const map=bySS();const src=a===0?state.pendentes.map(n=>adapt(n)):((a===1?state.ativos:state.executados).filter(p=>map.has(p.ss)).map(p=>adapt(map.get(p.ss),p)));const data=src.filter(filter);table(data,visibleCols(),true,a===0);if(a!==0)$('summary').textContent=`${new Set(shown.map(r=>r.ss)).size} SS • ${shown.length} registros`+(a===1?' • Área programada: '+fmt(shown.reduce((s,r)=>s+r.area_num,0))+' m²':'');}
function cronograma(){if(cronView==='active'){const map=bySS();const data=state.ativos.filter(p=>map.has(p.ss)).map(p=>adapt(map.get(p.ss),p)).filter(filter).sort((x,y)=>String(x.data).localeCompare(String(y.data))||x.ss.localeCompare(y.ss));table(data,visibleCols().map(c=>c[0]==='data'?['data','DATA PROGRAMADA']:c));$('summary').textContent=new Set(shown.map(r=>r.ss)).size+' SS programadas';return}try{const eligible=state.pendentes.map(n=>adapt(n)).filter(filter);const result=CGMCronogramaAsfalto.gerar(eligible.map(r=>({...r,cidade:r.city,endereco:r.rua,equipe:r.tipo,area:r.area_num,status_ss:r.status})),{modo:$('cm').value,inicio:$('cs').value,limiteM2:$('cl').value,somenteDiasUteis:$('cu').checked,ssProgramadas:state.ativos.map(p=>p.ss)});const data=result.rows.map(r=>({...r,data:r.dataProgramada,area:r._area,day:r.cronDay,dayTotal:fmt(r.dayTotal),alerta:r.overLimit?'Acima do limite':''}));table(data,[['day','DIA'],['data','DATA PREVISTA'],['tipo','TIPO DE EQUIPE'],['ss','SS'],['div','DIVISÃO'],['city','MUNICÍPIO'],['setor','SETOR'],['bairro','BAIRRO'],['rua','RUA'],['area','ÁREA (m²)'],['dayTotal','TOTAL DO DIA'],['alerta','OBSERVAÇÃO']],true);cgmCronLayoutExibir(result,data);$('summary').textContent=`${result.rows.length} SS • ${fmt(result.totalArea)} m² • ${result.days} dias`; $('notice').textContent=`Previsão • ${result.noArea} sem área • ${result.withoutTeam} sem equipe nesta visão • não grava no banco`; }catch(e){showError(e.message)}}
function exportar(){if(!state||a===2)return;const keys=a===1?colsProgramacao.map(c=>c[0]):a===3&&cronView==='prev'?['day','data','tipo','ss','div','city','setor','bairro','rua','area','dayTotal','alerta']:['ss','tipo','div','city','rua','bairro','setor','macro','medida','area','data','status'];const safe=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const csv=[keys.join(';'),...shown.map(r=>keys.map(k=>safe(k==='area'?fmt(r[k]):r[k])).join(';'))].join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=nome+'-asfalto-'+hoje()+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

// CGM_MEMORIAL_UI_V1

let memoriaLocal=null;
let carregandoMemorial=false;

const colsMemorial=[
 ['ss','SS'],
 ['div','DIVISÃO'],
 ['city','MUNICÍPIO'],
 ['bairro','BAIRRO'],
 ['rua','RUA'],
 ['equipe','EQUIPE EXECUTORA'],
 ['data','DATA EXECUÇÃO'],
 ['medida','MEDIDAS EXECUTADAS'],
 ['area','ÁREA EXECUTADA (m²)'],
 ['status','STATUS SISCOM'],
 ['conferencia','CONFERÊNCIA']
];

async function carregarMemorial(){
 if(carregandoMemorial)return;
 carregandoMemorial=true;

 try{
  const r=await fetch(
   '/'+div+'/api/asfalto/memorial',
   {credentials:'same-origin',cache:'no-store'}
  );

  const data=await r.json();

  if(!r.ok||!data.ok)
   throw Error(data.error||'Falha no memorial');

  memoriaLocal=data;

  if(a===2)memorial();

 }catch(e){
  if(a===2)showError(e.message);
 }finally{
  carregandoMemorial=false;
 }
}

function memorial(){

 if(!memoriaLocal){
  $('notice').textContent='Consultando banco local Linux…';
  $('grid').innerHTML='<tbody><tr><td>Carregando memorial...</td></tr></tbody>';
  carregarMemorial();
  return;
 }

 const data=memoriaLocal.registros.map(r=>({
  key:r.tarefa_id,
  ss:r.ss,
  div:r.divisao,
  city:r.cidade,
  bairro:r.bairro,
  rua:r.rua,
  equipe:r.equipe,
  tipo:'',
  data:String(r.data_execucao||'').slice(0,10),
  medida:r.servico_executado||'—',
  area:r.status_conferencia==='AUTOMATICA'
   ?r.area_executada:null,
  status:r.situacao_siscom||'—',
  conferencia:r.status_conferencia
 }));

 const filtrados=data.filter(r=>
  (!$('city').value||$('city').value===r.city)&&
  (!$('di').value||r.data>=$('di').value)&&
  (!$('df').value||r.data<=$('df').value)
 );

 table(filtrados,colsMemorial,false,false);

 const area=shown.reduce(
  (total,r)=>total+(Number(r.area)||0),0
 );

 $('summary').textContent=
  new Set(shown.map(r=>r.ss)).size+
  ' SS • '+shown.length+' tarefas • '+
  fmt(area)+' m² executados';

 $('notice').textContent=
  'Memorial uMov • PostgreSQL local • '+
  'Atualização automática a cada 5 minutos';
}


// CGM_ASFALTO_GRAVACAO_V1
let gravandoAsfalto=false;
function atualizarAcoesAsfalto(){
 const b=$('action');
 b.disabled=!(a===0&&state?.pode_editar===true&&selection.size&&!gravandoAsfalto&&!busy);
 b.title=state?.pode_editar===true?'Programar SS selecionadas':'Login sem permissão de edição';
 b.textContent='Programar selecionadas'+(selection.size?' ('+selection.size+')':'');
}
async function gravarAsfalto(acao,payload){
 const r=await fetch('/'+div+'/api/asfalto/'+acao,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const d=await r.json();
 if(!r.ok||d.ok!==true)throw Error(d.error||'Gravação não confirmada');
 return d;
}
function abrirEdicaoAsfalto(r){
 if(!state?.pode_editar||a!==0||busy||gravandoAsfalto)return;
 $('mt').textContent='Editar tipo de equipe — '+r.ss;
 $('mb').replaceChildren();
 const label=document.createElement('label');label.textContent='Tipo de equipe';
 const select=document.createElement('select');select.replaceChildren(new Option('Selecione',''),new Option('HH','HH'),new Option('Produção','PRODUÇÃO'));
 select.value=['HH','PRODUÇÃO'].includes(r.tipo)?r.tipo:'';
 label.append(select);$('mb').append(label);
 const b=document.createElement('button');b.type='button';b.className='blue';b.textContent='Salvar';$('mb').append(b);
 b.onclick=async()=>{
  if(gravandoAsfalto||!select.value)return;
  gravandoAsfalto=true;b.disabled=true;select.disabled=true;atualizarAcoesAsfalto();
  try{await gravarAsfalto('equipe',{itens:[{ss:r.ss,equipe:select.value}]});$('modal').close();await refresh();if(state)$('notice').textContent='Tipo de equipe atualizado.';}
  catch(e){alert(e.message);}finally{gravandoAsfalto=false;b.disabled=false;select.disabled=false;atualizarAcoesAsfalto();}
 };
 $('modal').showModal();
}
function abrirProgramacaoAsfalto(){
 if(!state?.pode_editar||a!==0||gravandoAsfalto||busy)return;
 const notas=state.pendentes.filter(n=>selection.has(n.ss));
 if(notas.length!==selection.size||!notas.length)return alert('Atualize a seleção.');
 if(notas.length>15)return alert('O limite é 15 SS por dia. Selecione até 15 SS para esta data.');
 const semEquipe=notas.filter(n=>!['HH','PRODUÇÃO'].includes(team(n.equipe)));
 if(semEquipe.length)return alert('Classifique HH ou Produção antes de programar: '+semEquipe.map(n=>n.ss).join(', '));
 const semArea=notas.filter(n=>!(Number(n.area_m2)>0));
 if(semArea.length)return alert('Notas sem área válida: '+semArea.map(n=>n.ss).join(', '));
 const area=notas.reduce((s,n)=>s+Number(n.area_m2),0);
 $('mt').textContent='Programar '+notas.length+' SS';$('mb').replaceChildren();
 const info=document.createElement('p');info.textContent=notas.length+' SS • '+fmt(area)+' m²';$('mb').append(info);
 const lista=document.createElement('p');lista.textContent=notas.map(n=>n.ss).join(' • ');$('mb').append(lista);
 const ld=document.createElement('label');ld.textContent='Data prevista';const data=document.createElement('input');data.type='date';data.min=hoje();data.value=$('cs').value>=hoje()?$('cs').value:hoje();ld.append(data);$('mb').append(ld);
 const ll=document.createElement('label');ll.textContent='Limite diário (m²)';const limite=document.createElement('input');limite.type='number';limite.min='0.01';limite.step='0.01';limite.value=$('cl').value||40;ll.append(limite);$('mb').append(ll);
 const b=document.createElement('button');b.type='button';b.className='blue';b.textContent='Confirmar programação';$('mb').append(b);
 b.onclick=async()=>{
  if(gravandoAsfalto)return;
  const cap=Number(limite.value);if(!data.value||data.value<hoje()||!Number.isFinite(cap)||cap<=0||area>cap+0.000001)return alert('Confira a data e o limite de área.');
  if($('cu').checked&&[0,6].includes(new Date(data.value+'T12:00:00').getDay()))return alert('Selecione um dia útil.');
  gravandoAsfalto=true;b.disabled=true;data.disabled=true;limite.disabled=true;atualizarAcoesAsfalto();
  try{const d=await gravarAsfalto('programar',{itens:notas.map(n=>({ss:n.ss})),data:data.value,limite:cap});selection.clear();$('modal').close();a=1;q={};await refresh();if(state)$('notice').textContent=d.gravadas+' SS programadas com sucesso.';}
  catch(e){alert(e.message);}finally{gravandoAsfalto=false;b.disabled=false;data.disabled=false;limite.disabled=false;atualizarAcoesAsfalto();}
 };
 $('modal').showModal();
}
$('action').onclick=abrirProgramacaoAsfalto;
if(!Array.from($('tipo').options).some(o=>o.value==='SEM EQUIPE'))$('tipo').add(new Option('Sem equipe','SEM EQUIPE'));

$('cs').value=hoje();$('div').replaceChildren(new Option(nome,nome));$('div').disabled=true;$('back').href=div?'/'+div:'/';$('limit').onchange=()=>{offset=0;render()};refresh();

// CGM_CRONOGRAMA_LAYOUT_V2 — apresentação apenas; sem chamadas de rede.
function cgmCronLayoutLimpar(){
 for(const id of ['cgmCronTituloV2','cgmCronResumoV2'])document.getElementById(id)?.remove();
 $('grid')?.classList.remove('cgm-cron-v2');
}
function cgmCronLayoutExibir(result,data){
 const grid=$('grid'), wrap=grid?.closest('.wrap'), main=wrap?.parentElement;
 const barra=main?.querySelector(':scope > .bar');
 if(!grid||!wrap||!barra||!grid.tHead||!grid.tBodies.length)return;
 const rows=Array.from(grid.tBodies[0].rows);
 const visible=shown.slice(offset,offset+Number($('limit').value));
 // Nunca alterar a tabela caso a estrutura operacional seja diferente.
 if(grid.tHead.rows[0]?.cells.length!==13||grid.tHead.rows[1]?.cells.length!==13||
    (visible.length&&(rows.length!==visible.length||rows.some(tr=>tr.cells.length!==13))))return;
 const create=(tag,cl,txt)=>{const e=document.createElement(tag);if(cl)e.className=cl;if(txt!==undefined)e.textContent=txt;return e;};
 const title=create('section','cgm-cron-title');title.id='cgmCronTituloV2';
 const h=create('h1','', 'ASFALTO — Cronograma');h.append(create('span','cgm-cron-div',nome));title.append(h,create('p','','Roteirização por setor, rua e limite diário de execução'));
 const panel=create('section','cgm-cron-summary');panel.id='cgmCronResumoV2';
 const cards=create('div','cgm-cron-cards');
 const cap=Number($('cl').value), total=Number(result.totalArea), days=Number(result.days);
 const vals=[['SS roteirizadas',result.rows.length.toLocaleString('pt-BR')],['Área total prevista',fmt(total)+' m²'],['Horizonte planejado',days+' '+($('cu').checked?'dias úteis':'dias')],['Média diária / Limite',(days>0?fmt(total/days):'0,00')+' / '+fmt(cap)+' m²']];
 for(const [label,value] of vals){const card=create('div','cgm-cron-card');card.append(create('span','',label),create('strong','',value));cards.append(card);}
 cards.title='Totais da previsão gerada, antes dos filtros de coluna.';panel.append(cards);
 // Mantém os três filtros originais (mesmos elementos e eventos), sem repetir as colunas por SS.
 if(!['day','data','dayTotal'].every(k=>grid.querySelector('thead input[data-col="'+k+'"]')))return;
 const extra=create('details','cgm-cron-extra');extra.open=Boolean(q.day||q.data||q.dayTotal);
 extra.append(create('summary','','Filtros de dia, data prevista e total diário'));
 const fields=create('div','cgm-cron-extra-fields');
 for(const [key,label] of [['day','Dia'],['data','Data prevista'],['dayTotal','Total do dia']]){
  const input=grid.querySelector('thead input[data-col="'+key+'"]');
  if(!input)return;
  const l=create('label','',label);l.append(input);fields.append(l);
 }
 extra.append(fields);panel.append(extra);
 barra.before(title);wrap.before(panel);
 if(visible.length)rows.forEach(tr=>tr.classList.add('cgm-cron-entry'));
 const groups=new Map();
 const key=r=>String(r.day)+'|'+String(r.data);
 for(const r of data){const k=key(r);if(!groups.has(k))groups.set(k,{n:0,area:0,bairros:new Set()});const g=groups.get(k);g.n++;g.area+=Number(r.area)||0;if(r.bairro)g.bairros.add(r.bairro);}
 const counts=new Map();for(const r of shown)counts.set(key(r),(counts.get(key(r))||0)+1);
 let previous=null;
 for(let i=0;i<visible.length;i++){
  const r=visible[i],k=key(r);if(k===previous)continue;previous=k;
  const g=groups.get(k);if(!g)continue;
  const tr=create('tr','cgm-cron-day');const td=create('td');td.colSpan=10;
  const line=create('div','cgm-cron-dayline');
  const left=create('div','cgm-cron-dayleft');
  left.append(create('b','cgm-cron-badge','DIA '+r.day),create('b','cgm-cron-date',dia(r.data)),create('span','cgm-cron-bairros',(counts.get(k)===g.n?g.n+' SS':counts.get(k)+' de '+g.n+' SS')+' · '+Array.from(g.bairros).join(', ')));
  if(i===0&&offset>0&&shown[offset-1]&&key(shown[offset-1])===k)left.append(create('small','cgm-cron-cont','continuação'));
  const right=create('div','cgm-cron-dayright');
  const meter=create('div','cgm-cron-meter');const fill=create('span',g.area>cap?'cgm-cron-over':'');fill.style.width=(cap>0?Math.min(100,Math.max(0,100*g.area/cap)):0)+'%';meter.append(fill);
  meter.setAttribute('aria-hidden','true');
  right.append(meter,create('span','','Total do dia: '+fmt(g.area)+' m² / '+fmt(cap)+' m²'));
  line.append(left,right);td.append(line);tr.append(td);rows[i].before(tr);
 }
 grid.classList.add('cgm-cron-v2');
}
