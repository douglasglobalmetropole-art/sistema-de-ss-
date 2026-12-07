(() => {
'use strict';

if (!/^\/odln\/?$/i.test(location.pathname)) return;

const macro3990 = v => /^3990(?:\D|$)/.test(String(v).trim());
const abas = ['recepcao','campo','baixar','encerradas'];
const esperar = ms => new Promise(r => setTimeout(r,ms));
let ocupado = false;

function habilitado(){
  return abas.includes(currentScreen) &&
    macros.length === 1 && macro3990(macros[0]);
}

async function json(url,options){
  const r = await fetch(url,{
    credentials:'same-origin',
    cache:'no-store',
    ...options
  });
  const j = await r.json();
  if(!r.ok) throw Error(j.error || 'HTTP '+r.status);
  return j;
}

async function consultar(numero){
  const j = await json('/api/siscom-gateway/consultar-ss',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({numero_ss:numero})
  });

  if(!j.id) throw Error('Consulta sem ID');

  for(let n=0;n<90;n++){
    await esperar(1000);
    const d = await json(
      '/api/siscom-gateway/jobs/'+encodeURIComponent(j.id)
    );
    if(['concluido','concluida','sucesso','finalizado'].includes(d.status)){
      if(d.result?.numero_ss !== numero)
        throw Error('Identidade da SS nao confirmada');
      return d.result;
    }
    if(['erro','falha'].includes(d.status))
      throw Error(d.error_message || 'Falha SISCOM');
  }
  throw Error('Tempo de consulta excedido');
}

function medidas(texto,ss){
  const seq = Number(ss.slice(-2));
  const partes = String(texto||'').split(
    /(?=\(\d+\)\s*)/
  );
  const trecho = partes.find(p =>
    new RegExp('^\\('+seq+'\\)').test(p.trim())
  );

  if(!trecho) return ['',null];

  const t = trecho.replace(/^\(\d+\)\s*/,'').trim();

  if(/realizado|executado|concluido|concluído/i.test(t))
    return [t,null];

  const re = /(\d+(?:[.,]\d+)?)\s*(cm|m)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(cm|m)?/gi;
  const encontrados = [...t.matchAll(re)];

  if(!encontrados.length) return [t,null];

  let area = 0;
  const dimensoes = [];

  for(const m of encontrados){
    const a = Number(m[1].replace(',','.'));
    const b = Number(m[3].replace(',','.'));
    const ua = (m[2]||m[4]||'m').toLowerCase();
    const ub = (m[4]||m[2]||'m').toLowerCase();
    const x = ua==='cm'?a/100:a;
    const y = ub==='cm'?b/100:b;

    // Sem unidade explícita e dimensão elevada:
    // manter a instrução para conferência.
    if((!m[2]&&!m[4]) && (a>=20||b>=20))
      return [t,null];

    area += x*y;
    dimensoes.push(
      x.toLocaleString('pt-BR')+' x '+
      y.toLocaleString('pt-BR')+' m'
    );
  }

  return [dimensoes.join(' + '),Math.round(area*10000)/10000];
}

async function listar(btn){
  const tela = currentScreen;
  const equipe = tela==='recepcao'
    ?(document.querySelector('#receptionTeamFilterCell input')?.value||'')
    :tela==='campo'
    ?$('lastFilter').value
    :$('teamFilter').value;

  const filtros = [...document.querySelectorAll(
    '.filter input[data-col]'
  )].filter(x=>x.value.trim()&&x.offsetParent!==null);

  const p = new URLSearchParams({
    inicio:$('dateIni').value,
    fim:$('dateFim').value,
    limit:'100',
    offset:'0',
    tela,
    macro:macros.join('\u001f'),
    municipios:cities.join('\u001f'),
    equipe
  });

  filtros.forEach(x=>p.set(x.dataset.col,x.value.trim()));

  const somenteEquipe = filtros.length===1 &&
    filtros[0].dataset.col==='equipe_executou';

  const global = filtros.length>0 &&
    !(somenteEquipe&&tela!=='recepcao');

  const endpoint = global ||
    (tela==='baixar'&&!p.get('inicio')&&!p.get('fim'))
    ?'/api/pesquisa-global?':'/api/recepcao?';

  const mapa = new Map();
  const paginas = new Set();

  for(let offset=0;;){
    p.set('offset',String(offset));
    const j = await json(endpoint+p);
    if(!Array.isArray(j.rows))
      throw Error('Listagem invalida');

    const chave = j.rows.map(x=>x.ss).join('|');
    if(j.rows.length && paginas.has(chave))
      throw Error('Paginacao repetida. Exportacao cancelada.');

    paginas.add(chave);

    for(const x of j.rows){
      if(!macro3990(x.servico)) continue;
      if(!x.ss) continue;
      if(tela==='baixar'&&norm(x.status_integracao)!=='') continue;
      if(tela==='recepcao'&&
         cgmRejeitadasConfirmadas.has(String(x.ss).trim()))
        continue;

      mapa.set(String(x.ss).trim(),x);
    }

    btn.textContent='Localizando SS: '+mapa.size;

    if(!j.hasMore) break;
    if(!j.rows.length) throw Error('Paginacao incompleta');

    offset += j.rows.length;
  }

  return [...mapa.values()];
}

async function exportar(btn){
  if(ocupado||!habilitado())return;

  ocupado=true;
  btn.disabled=true;

  try{
    const itens = await listar(btn);
    if(!itens.length)throw Error('Nenhuma SS encontrada');

    if(!confirm('Exportar '+itens.length+
      ' SS da macro 3990, consultando medidas no SISCOM?'))
      return;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('ODLN - 3990');
    const pend = wb.addWorksheet('Conferir medidas');

    ws.columns=[
      {header:'SS',key:'ss',width:21},
      {header:'Endereço',key:'endereco',width:65},
      {header:'Rua',key:'rua',width:42},
      {header:'Bairro',key:'bairro',width:27},
      {header:'Número',key:'numero',width:14},
      {header:'Cidade',key:'cidade',width:23},
      {header:'Medidas solicitadas',key:'medidas',width:48},
      {header:'Data de abertura',key:'data',width:22},
      {header:'Área solicitada (m²)',key:'area',width:24}
    ];

    pend.columns=[
      {header:'SS',width:21},
      {header:'Motivo',width:65}
    ];

    let total=0;

    for(let i=0;i<itens.length;i++){
      const x=itens[i];
      let medida='',area=null,data='';

      btn.textContent='SISCOM: '+(i+1)+'/'+itens.length;

      try{
        const d=await consultar(x.ss);
        [medida,area]=medidas(d.instrucaoExecutar,x.ss);
        data=String(d.dataHoraRegistro||'')
          .slice(0,10).split('-').reverse().join('/');

        if(area===null)
          pend.addRow([x.ss,'Medida requer conferência']);

      }catch(e){
        pend.addRow([x.ss,e.message]);
      }

      if(area!==null)total+=area;

      ws.addRow({
        ss:x.ss,
        endereco:[x.logradouro,x.numero,x.bairro,x.cidade]
          .filter(Boolean).join(', '),
        rua:x.logradouro||'',
        bairro:x.bairro||'',
        numero:x.numero||'',
        cidade:x.cidade||'',
        medidas:medida,
        data,
        area
      });
    }

    ws.autoFilter='A1:I'+ws.rowCount;
    ws.addRow(['TOTAL','','','','','','','',total]);
    ws.lastRow.font={bold:true};
    ws.getColumn(9).numFmt='#,##0.00';

    for(const aba of [ws,pend]){
      aba.views=[{state:'frozen',ySplit:1}];
      aba.getRow(1).height=25;
      aba.getRow(1).eachCell(c=>{
        c.font={bold:true,color:{argb:'FFFFFFFF'}};
        c.fill={
          type:'pattern',pattern:'solid',
          fgColor:{argb:'FF173C61'}
        };
      });
    }

    const buffer=await wb.xlsx.writeBuffer();
    const url=URL.createObjectURL(new Blob([buffer],{
      type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }));

    const a=document.createElement('a');
    a.href=url;
    a.download='ODLN_MACRO_3990.xlsx';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);

  }catch(e){
    alert('Exportação: '+e.message);
  }finally{
    ocupado=false;
    btn.disabled=false;
    btn.textContent='Exportar Excel';
  }
}

function iniciar(){
  const ref=document.getElementById('refreshBtn');
  if(!ref)return;

  let btn=document.getElementById('cgmExcelODLN3990');

  if(!btn){
    btn=document.createElement('button');
    btn.id='cgmExcelODLN3990';
    btn.type='button';
    btn.className='btn';
    btn.style.cssText='background:#166534;color:white;font-weight:bold;white-space:nowrap';
    btn.textContent='Exportar Excel';
    btn.onclick=()=>exportar(btn);
    ref.after(btn);
  }

  btn.hidden=!habilitado();
  btn.style.display=habilitado()?'':'none';
}

setInterval(iniciar,1000);
iniciar();

})();
