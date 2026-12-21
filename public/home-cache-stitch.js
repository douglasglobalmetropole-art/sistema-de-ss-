(function(){
'use strict';

 const slug=new URLSearchParams(location.search)
   .get('divisao')||'odvv';

 const divisoes={
   odvv:'O-DVV',
   odcv:'O-DCV',
   odls:'O-DLS', odln:'O-DLN', odvt:'O-DVT',
   odno:'O-DNO', odcn:'O-DCN'
 };

 if(!Object.hasOwn(divisoes,slug))return;

 const divisao=divisoes[slug];

 document.title='Global SS — Home ('+divisao+')';

 document.querySelectorAll('header h1,header span')
   .forEach(el=>{
     if(el.children.length===0)
       el.textContent=el.textContent
         .replaceAll('O-DVV',divisao);
   });

 const painel=document.querySelector(
   'main[data-api-source="cache-consolidado"]'
 );

 if(painel)painel.dataset.division=divisao;



const fmt=v=>v===null||v===undefined
  ? '—'
  : Number(v).toLocaleString('pt-BR');

const sections=[
 document.getElementById('cgmCardsInformativos'),
 document.querySelector('section[aria-label="Acompanhamento operacional"]'),
 document.querySelector('section[aria-label="Acompanhamento da medição"]')
];

const cards=sections[0].querySelectorAll('.tabular-nums');
const tables=sections[1].querySelectorAll('tbody');
const numeros=sections[2].querySelectorAll('.tabular-nums');
const barras=sections[2].querySelectorAll('.grid-cols-12');
const circulo=sections[2].querySelector(
  'circle[stroke-dasharray]'
);

const time=document.getElementById('last-update-time');
const btn=document.getElementById('refresh-indicators-btn');
const periodo=document.getElementById('equipe-periodo');

const modelos=Array.from(tables).map(
  t=>t.rows[0].cloneNode(true)
);

function tabela(i,linhas){
  const t=tables[i];
  t.replaceChildren();

  if(!linhas||!linhas.length){
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.colSpan=i===0?3:4;
    td.className='py-md text-body-sm';
    td.textContent=i===0
      ? 'Consulta de setores indisponível'
      : 'Aguardando dados das equipes';
    tr.append(td);
    t.append(tr);
    return;
  }

  linhas.forEach(valores=>{
    const tr=modelos[i].cloneNode(true);
    Array.from(tr.cells).forEach((td,j)=>{
      td.textContent=j===0
        ? String(valores[j]??'—')
        : fmt(valores[j]);
    });
    t.append(tr);
  });
}

function limpar(){
  cards.forEach(x=>x.textContent='—');
  numeros.forEach(x=>x.textContent='—');

  barras.forEach(x=>{
    const b=x.querySelector('[style]');
    if(b)b.style.width='0%';
  });

  if(circulo)
    circulo.setAttribute('stroke-dashoffset','289.03');

  tabela(0,null);
  tabela(1,null);
}

function render(d){
        // CGM_HOME_HISTORICO_V1
        try{
          window.cgmHistoricoRender?.(d);
        }catch(e){
          console.warn('Historico:',e.message);
        }

  const u=d.umov?.totais||{};
  const b=d.baixas||{};
  const m=d.medicao||{};
  const s=m.status||{};

  const valores=[
    u.pendentes,u.em_campo,
    b.baixadas,b.rejeitadas,b.duplicadas,
    m.pendentes_tramitar,m.tramitadas
  ];

  cards.forEach((x,i)=>{
    x.textContent=fmt(valores[i]);
  });

  tabela(0,d.setores?.linhas?.map(x=>[
    x.setor,x.pendentes,x.em_campo
  ]));

  tabela(1,d.equipes?.linhas?.map(x=>[
    x.equipe,x.enviadas,
    x.retornadas_por_execucao,x.em_campo
  ]));

  const total=Number(m.tramitadas||0)+
              Number(m.pendentes_tramitar||0);

  const pct=total
    ? 100*Number(m.tramitadas||0)/total
    : null;

  const percentual=pct===null?'—':
    pct.toLocaleString('pt-BR',{
      minimumFractionDigits:1,
      maximumFractionDigits:1
    })+'%';

  const med=[
    percentual,
    fmt(m.pendentes_tramitar),
    fmt(m.tramitadas),
    fmt(s.sem_medicao),
    percentual,
    fmt(s.com_contratada),
    fmt(s.com_supervisor),
    fmt(s.com_analista),
    fmt(s.com_controlador),
    fmt(s.aprovada),
    fmt(s.cancelada)
  ];

  numeros.forEach((x,i)=>{
    x.textContent=med[i]??'—';
  });

  if(circulo){
    circulo.setAttribute(
      'stroke-dashoffset',
      String(289.03*(1-(pct||0)/100))
    );

    circulo.closest('svg').setAttribute(
      'aria-label',percentual+' de notas tramitadas'
    );
  }

  const status=[
    s.com_contratada,s.com_supervisor,
    s.com_analista,s.com_controlador,
    s.aprovada,s.cancelada
  ];

  const max=Math.max(1,...status.map(v=>Number(v||0)));

  barras.forEach((x,i)=>{
    const bar=x.querySelector('[style]');
    if(bar)
      bar.style.width=
        (100*Number(status[i]||0)/max)+'%';
  });

  const datas=[
    d.umov?.atualizado_em,
    d.baixas?.atualizado_em,
    d.medicao?.atualizado_em,
    d.equipes?.atualizado_em
  ].filter(Boolean).sort();

  time.textContent=datas.length
    ? 'Última atualização: '+new Date(datas[0])
        .toLocaleString('pt-BR',{
          timeZone:'America/Sao_Paulo'
        })
    : 'Aguardando atualização';
}

let running=false;

async function atualizar(){
  if(running)return;
  running=true;
  btn.disabled=true;

  try{
    const r=await fetch(
      '/api/home-cache-odvv?divisao='+slug,
      {credentials:'same-origin',cache:'no-store'}
    );

    if(!r.ok)
      throw new Error('HTTP '+r.status);

    const dados=await r.json();

     if(dados.divisao!==divisao)
       throw new Error('Divisao divergente');

     render(dados);

  }catch(e){
    time.textContent='Cache indisponível: '+e.message;
  }finally{
    btn.disabled=false;
    running=false;
  }
}

limpar();

if(periodo){
  periodo.value='hoje';
  Array.from(periodo.options).forEach(o=>{
    if(o.value!=='hoje')o.disabled=true;
  });
}

btn.addEventListener('click',atualizar);
atualizar();
// V26: abertura e atualizacao manual, sem polling adicional.

})();
