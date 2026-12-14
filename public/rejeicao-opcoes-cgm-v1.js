/* CGM_REJEICAO_UMOV_LOTE_V1: integra uMov separado da rejeicao oficial SISCOM. */
(() => {
  'use strict';
  if (window.__cgmRejOpcoesV1) return;
  window.__cgmRejOpcoesV1 = true;

  const $ = id => document.getElementById(id);
  const formato = /^\d{2}\/\d{2}-\d{6}-\d{2}$/;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lerItens = () => {
    try { return Object.values(selected || {}).filter(x => x && x.ss); }
    catch { return []; }
  };
  const telaValida = () => {
    try { return ['recepcao', 'baixar'].includes(currentScreen); }
    catch { return false; }
  };
  const erroOficial = x => {
    if (typeof x === 'string') return x;
    if (!x || typeof x !== 'object') return 'Resposta sem mensagem do SISCOM';
    const s = [x.error_message, x.mensagem, x.message, x.error, x.detail, x.detalhe]
      .filter(v => typeof v === 'string' && v.trim());
    if (Array.isArray(x.errors)) s.push(...x.errors.filter(v => typeof v === 'string'));
    return [...new Set(s)].join(' | ').slice(0, 1500) || 'Resposta sem mensagem do SISCOM';
  };

  const css = document.createElement('style');
  css.id = 'cgmRejeicaoOpcoesStyle';
  css.textContent = `
    #rejeitarUmovBtn.action { background:#fff8f8; border-color:#e3b7b7; color:#a72525 }
    #rejeitarUmovBtn.action b { color:#b42323 }
    #cgmRejLoteModal { position:fixed;inset:3%;z-index:1000002;background:#f6f9fd;
      border:1px solid #b9ccdf;box-shadow:0 15px 50px #0006;border-radius:9px;
      display:flex;flex-direction:column;font:12px Arial;color:#173c61;overflow:hidden }
    #cgmRejLoteModal header { background:#07599a;color:white;padding:12px 16px;
      display:flex;justify-content:space-between;align-items:center;gap:12px }
    #cgmRejLoteModal .cgm-body { padding:14px;overflow:auto;flex:1;min-height:0 }
    #cgmRejLoteModal .cgm-banner { background:#fff9e7;border:1px solid #e7d79c;
      border-radius:6px;padding:10px;margin-bottom:12px;line-height:1.5 }
    #cgmRejLoteModal .cgm-table { width:100%;border-collapse:collapse;background:white;table-layout:fixed }
    #cgmRejLoteModal th,#cgmRejLoteModal td { border-bottom:1px solid #dce6f0;padding:9px;
      text-align:left;overflow-wrap:anywhere;vertical-align:middle }
    #cgmRejLoteModal th { background:#e8f2fc;color:#07599a }
    #cgmRejLoteModal input { width:100%;box-sizing:border-box;padding:7px;border:1px solid #c5d6e9;border-radius:5px }
    #cgmRejLoteModal button { padding:8px 12px;border-radius:5px;border:1px solid #bdd1e5;
      background:white;color:#07599a;cursor:pointer }
    #cgmRejLoteModal footer { display:flex;gap:8px;flex-wrap:wrap;padding:12px 14px;
      background:#eef5fb;border-top:1px solid #d5e3f1 }
    #cgmRejLoteModal button:disabled { opacity:.5;cursor:not-allowed }
    #cgmRejLoteModal .cgm-msg { min-width:210px;white-space:pre-wrap }
  `;
  document.head.appendChild(css);

  function adicionarBotao() {
    const original = $('rejectBtn');
    const botao = $('rejeitarUmovBtn');
    if (!original || !botao) return;
    botao.onclick = marcarRejeitadaNoUmov;
    botao.hidden = !telaValida();
  }

  async function marcarRejeitadaNoUmov() {
    if (!telaValida()) return alert('Disponivel somente em Recepcao e Notas para Baixar.');
    const itens = lerItens();
    if (!itens.length) return alert('Marque uma ou mais SS para atualizar no uMov.');
    if (itens.length > 25) return alert('Limite de 25 tarefas por operacao.');
    const tarefas = [...new Set(itens.map(x => Number(x.tarefa)))];
    if (tarefas.some(n => !Number.isSafeInteger(n) || n <= 0))
      return alert('Selecao possui tarefa uMov invalida. Nenhuma mudanca efetuada.');
    const confirmou = prompt('ATENCAO: essa operacao altera APENAS a situacao de integracao no uMov, nao rejeita oficialmente no SISCOM.\n\n'+
      'Serao alteradas '+tarefas.length+' tarefas. Digite REJEITAR UMOV para confirmar:');
    if (confirmou !== 'REJEITAR UMOV') return;
    const btn = $('rejeitarUmovBtn');
    btn.disabled = true;
    try {
      const r = await fetch('/api/status-umov-rejeitar', {
        method:'POST', credentials:'same-origin', cache:'no-store',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({tarefas,confirmacao:'REJEITAR UMOV'})
      });
      const d = await r.json().catch(() => ({}));
      const ok = (d.resultados || []).filter(x => x.ok);
      const fail = (d.resultados || []).filter(x => !x.ok);
      let confirmadas=[],pendentes=[],erroConsulta='';
      if(ok.length){
        const aceitas=ok.map(x=>Number(x.tarefa));
        btn.textContent='Conferindo situacao no uMov...';
        try {
          for(let tentativa=0;tentativa<9;tentativa++){
            if(tentativa)await delay(1500);
            const resp=await fetch('/api/status-umov-rejeitar/conferir',{
              method:'POST',credentials:'same-origin',cache:'no-store',
              headers:{'Content-Type':'application/json'},body:JSON.stringify({tarefas:aceitas})
            });
            const ver=await resp.json().catch(()=>({}));
            if(!resp.ok||!ver.ok)throw Error(erroOficial(ver)+' [HTTP '+resp.status+']');
            const novas=(ver.resultados||[]).filter(x=>x.confirmado);
            const anteriores=new Map(
              confirmadas.map(x=>[String(x.tarefa),x])
            );
            const recentes=novas.filter(
              x=>!anteriores.has(String(x.tarefa))
            );
            novas.forEach(x=>anteriores.set(String(x.tarefa),x));
            confirmadas=[...anteriores.values()];
            window.cgmStatusConfirmado?.(recentes,'Rejeitada');
            const ids=new Set(confirmadas.map(x=>String(x.tarefa)));
            pendentes=aceitas.filter(id=>!ids.has(String(id)));
            if(!pendentes.length)break;
          }
        }catch(e){erroConsulta=e.message;pendentes=aceitas.filter(id=>!confirmadas.some(x=>String(x.tarefa)===String(id)));}
        if(confirmadas.length){
          const porId=new Map(confirmadas.map(x=>[String(x.tarefa),x]));
          try{
            raw.forEach(x=>{const c=porId.get(String(x.tarefa));if(c)x.status_integracao=c.status_integracao||'Rejeitada';});
            for(const id of porId.keys())delete selected[id];
            if(window.__detailSS&&porId.has(String(window.__detailSS.tarefa)))
              window.__detailSS.status_integracao=porId.get(String(window.__detailSS.tarefa)).status_integracao;
            apply();
            if(typeof load==='function'&&!window.__buscaSSAtiva)Promise.resolve().then(()=>load(true)).catch(e=>console.warn('Atualizar lista uMov:',e));
          }catch(e){console.warn('Recarregar lista:',e.message)}
        }
      }
      alert('Solicitacoes aceitas pelo uMov: '+ok.length+'.\n'+
        'Status REJEITADA confirmado no banco: '+confirmadas.length+'.\n'+
        'Ainda pendentes de confirmacao: '+pendentes.length+'.'+
        (fail.length?'\nFalhas:\n'+fail.map(x=>'Tarefa '+x.tarefa+': '+erroOficial(x)).join('\n'):'')+
        (erroConsulta?'\nErro na consulta: '+erroConsulta:'')+
        (!r.ok?'\n'+erroOficial(d):'')+
        '\n\nAs SS confirmadas saem de Notas para Baixar e entram em Notas Baixadas.'+
        '\nNao reenvie as pendentes sem conferir o status real no uMov.'+
        '\nIsto nao equivale a rejeicao oficial no SISCOM.');
    } catch (e) { alert('Nao foi possivel confirmar o status do uMov: '+e.message+'\nVerifique antes de reenviar.'); }
    finally { btn.disabled = false; btn.innerHTML='<b>Ã—</b>Rejeitar uMov'; }
  }

  async function pedidoJson(url, options) {
    const resposta = await fetch(url, {credentials:'same-origin',cache:'no-store',...options});
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw Error(erroOficial(dados) + ' [HTTP ' + resposta.status + ']');
    return dados;
  }
  async function acompanhar(id,maxConsultas=65) {
    if (!id) throw Error('SISCOM nao retornou identificacao da consulta.');
    for (let i=0; i<maxConsultas; i++) {
      await delay(1100);
      const dados = await pedidoJson('/api/siscom-gateway/jobs/'+encodeURIComponent(id));
      if (['erro','falha'].includes(dados.status)) throw Error(erroOficial(dados));
      if (['concluido','sucesso','finalizado'].includes(dados.status)) return dados.result || {};
    }
    throw Error('Consulta expirou. Confira o historico SISCOM; nao reenvie operacoes de escrita.');
  }
  async function validarNumero(numero,anterior) {
    const req = await pedidoJson('/api/siscom-gateway/rejeicao-validar', {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        numero_ss:numero,
        ss_anterior:anterior
      })
    });
    const j = await acompanhar(req.id);
    if (!j.validada || j.numero_ss !== numero) throw Error(erroOficial(j));
    return {...j,validacao_job_id:req.id};
  }

  let trabalhando = false;
  function abrirLote(itens) {
    if (!telaValida()) return;
    const todos = [...new Map(itens.map(x => [String(x.ss).trim(),x])).values()];
    // Conferencia sequencial sem limite fixo de selecao.

    if(trabalhando)return;

    $('cgmRejLoteModal')?.remove();

    const modal=document.createElement('section');
    modal.id='cgmRejLoteModal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');

    modal.innerHTML=`
      <header>
        <strong>Rejeicao por duplicidade - ${todos.length} SS</strong>
        <button id="cgmRejLoteFechar">Fechar</button>
      </header>
      <div class="cgm-body">
        <div class="cgm-banner">
          Informe a SS original que deve permanecer.
          Confira cada duplicidade antes de confirmar.
          Somente as SS selecionadas serao rejeitadas.
        </div>
        <table class="cgm-table">
          <thead><tr>
            <th>SS duplicada</th>
            <th>Rua / Bairro / Cidade</th>
            <th>Macro / Situacao uMov</th>
            <th>SS original</th>
            <th>Observacao</th>
            <th>Situacao SISCOM</th>
          </tr></thead>
          <tbody>${todos.map((x,i)=>`
            <tr>
              <td><strong>${esc(x.ss)}</strong></td>
              <td>${esc(x.logradouro||x.rua||'')}
                <br>${esc(x.bairro||'')}
                <br>${esc(x.cidade||'')}</td>
              <td>${esc(x.servico||'')}
                <br>${esc(x.situacao_campo||'')}</td>
              <td><input data-original="${i}"
                maxlength="15"
                placeholder="00/00-000000-00"></td>
              <td><input data-obs="${i}" maxlength="1000"
                placeholder="Motivo da duplicidade"></td>
              <td data-msg="${i}" class="cgm-msg">
                Aguardando validacao
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <footer>
        <button id="cgmRejLoteValidar">Validar todas</button>
        <button id="cgmRejLoteEnviar" disabled>
          Confirmar rejeicao
        </button>
        <button id="cgmRejLoteCopiar">Copiar resultado</button>
        <span id="cgmRejLoteStatus"></span>
      </footer>`;

    document.body.appendChild(modal);

    const msg=i=>modal.querySelector(`[data-msg="${i}"]`);
    const original=i=>modal.querySelector(`[data-original="${i}"]`);
    const obs=i=>modal.querySelector(`[data-obs="${i}"]`);
    const status=t=>$('cgmRejLoteStatus').textContent=t;
    const enviar=$('cgmRejLoteEnviar');
    const validar=$('cgmRejLoteValidar');

    let aprovadas=[];
    let envioIniciado=false;

    const bloquear=ativo=>{
      modal.querySelectorAll('input').forEach(
        el=>el.disabled=ativo
      );
      validar.disabled=ativo;
      $('cgmRejLoteFechar').disabled=ativo;
    };

    modal.addEventListener('input',()=>{
      aprovadas=[];
      enviar.disabled=true;
      status('Dados alterados. Valide novamente.');
    });

    $('cgmRejLoteFechar').onclick=()=>{
      if(!trabalhando)modal.remove();
    };

    validar.onclick=async()=>{
      if(trabalhando||envioIniciado)return;

      aprovadas=[];
      enviar.disabled=true;

      const selecionadas=new Set(
        todos.map(x=>String(x.ss).trim())
      );

      const pares=todos.map((x,i)=>({
        i,
        numero_ss:String(x.ss).trim(),
        ss_anterior:original(i).value.trim(),
        observacao:obs(i).value.trim()
      }));


      let invalidas=0;

      for(const p of pares){
        msg(p.i).style.color='';

        const normalizada=normalizarLote(p.ss_anterior);

        if(normalizada){
          p.ss_anterior=normalizada;
          original(p.i).value=normalizada;
        }

        let erro='';

        if(!formato.test(p.numero_ss))
          erro='Numero da SS duplicada invalido';
        else if(!formato.test(p.ss_anterior))
          erro='Informe uma SS original valida';
        else if(selecionadas.has(p.ss_anterior))
          erro='A original nao pode estar na lista de rejeicao';

        if(erro){
          invalidas++;
          msg(p.i).textContent=erro;
          msg(p.i).style.color='#c9212b';
          original(p.i).style.borderColor='#c9212b';
        }else{
          original(p.i).style.borderColor='';
          msg(p.i).textContent='Aguardando validacao SISCOM';
        }
      }

      if(invalidas){
        status(invalidas+' SS com preenchimento invalido.');
        return;
      }

      trabalhando=true;
      bloquear(true);

      try{
        for(const p of pares){
          status(`Validando ${p.i+1} de ${pares.length}`);

          if(!p.observacao){
            p.observacao='Duplicata da SS '+p.ss_anterior;
            obs(p.i).value=p.observacao;
          }

          try{
            const r=await validarNumero(
              p.numero_ss,p.ss_anterior
            );

            if(r.original_validada!==true||
               r.ss_anterior!==p.ss_anterior)
              throw Error('SS original nao confirmada');

            aprovadas.push(p);
            msg(p.i).textContent=
              'Validada - '+(r.unidade||'SISCOM');
          }catch(e){
            msg(p.i).textContent='Bloqueada: '+e.message;
            msg(p.i).style.color='#c9212b';
          }
        }
      }finally{
        trabalhando=false;
        bloquear(false);
        enviar.disabled=aprovadas.length!==pares.length;
        status(aprovadas.length+' de '+pares.length+' validadas');
      }
    };

    enviar.onclick=async()=>{
      if(trabalhando||envioIniciado||
         aprovadas.length!==todos.length)return;

      const frase='REJEITAR '+aprovadas.length+' SS';

      if(prompt(
        'Confirme a rejeicao oficial das SS selecionadas.\n'+
        'As originais permanecerao intactas.\n\nDigite '+frase
      )!==frase)return;

      trabalhando=true;
      envioIniciado=true;
      bloquear(true);
      enviar.disabled=true;

      let confirmadas=0;
      let sincronizadas=0;

      try{
        for(const p of aprovadas){
          status(`Processando ${p.i+1} de ${todos.length}`);

          let job;

          try{
            job=await pedidoJson(
              '/api/siscom-gateway/rejeicao-confirmar',{
                method:'POST',
                headers:{'Content-Type':'application/json'},
                body:JSON.stringify({
                  numero_ss:p.numero_ss,
                  ss_anterior:p.ss_anterior,
                  observacao:p.observacao,
                  motivo:'DUPLICIDADE',
                  confirmacao:'REJEITAR '+p.numero_ss
                })
              }
            );

            const r=await acompanhar(job.id);

            if(r.status_rejeicao!=='CONFIRMADA'||
               r.numero_ss!==p.numero_ss)
              throw Error(erroOficial(r));

            confirmadas++;
            msg(p.i).textContent='SISCOM confirmado';

          }catch(e){
            msg(p.i).textContent=
              'Interrompido: '+e.message+
              ' | Nao reenviar sem conferir.';

            break;
          }

          try{
            const u=await pedidoJson(
              '/api/siscom-gateway/sincronizar-rejeicao',{
                method:'POST',
                headers:{'Content-Type':'application/json'},
                body:JSON.stringify({
                  numero_ss:p.numero_ss,
                  job_id:job.id
                })
              }
            );

            if(!u.ok)throw Error(erroOficial(u));

            sincronizadas++;
            msg(p.i).textContent=
              'SISCOM confirmado | uMov aceitou sincronizacao';

          }catch(e){
            msg(p.i).textContent=
              'SISCOM confirmado | uMov pendente: '+e.message;
            break;
          }
        }
      }finally{
        trabalhando=false;
        $('cgmRejLoteFechar').disabled=false;

        status(
          'SISCOM: '+confirmadas+'/'+todos.length+
          ' | uMov: '+sincronizadas+'/'+todos.length
        );
      }
    };

    $('cgmRejLoteCopiar').onclick=()=>{
      const texto=todos.map((x,i)=>
        x.ss+' | '+original(i).value+
        ' | '+msg(i).textContent
      ).join('\n');

      if(navigator.clipboard?.writeText)
        navigator.clipboard.writeText(texto)
          .catch(()=>prompt('Copie:',texto));
      else prompt('Copie:',texto);
    };
  }


  // CGM_CENTRAL_SELECAO_MULTIPLA_V1
  const listaLote=new Map();
  const rejeitadasNestaSessao=new Set();

  function removerRejeitadaDaSelecao(numero){
    rejeitadasNestaSessao.add(numero);
    listaLote.delete(numero);

    if(typeof selected!=='undefined' && selected){
      for(const chave of Object.keys(selected)){
        const item=selected[chave];
        if(item && normalizarLote(item.ss)===numero){
          delete selected[chave];
        }
      }
    }

    atualizarLote();
  }
  let abaLote='digitar';
  let painelAberto=false;

  const estiloLote=document.createElement('style');
  estiloLote.textContent=`
    #cgmCentralV6Btn{
      background:#0866b5;color:white;
      border:1px solid #07599a;
      border-radius:6px;padding:8px 12px;
      font-weight:700;cursor:pointer;
      white-space:nowrap
    }
    #cgmCentralLote{
      position:fixed;right:8px;top:68px;bottom:8px;
      width:min(410px,calc(100vw - 16px));
      z-index:900;
      background:#fff;color:#18334e;
      border:1px solid #c5d5e5;border-radius:8px;
      box-shadow:0 6px 30px #0003;
      display:flex;flex-direction:column;
      font:13px Arial,sans-serif;
      overflow:hidden
    }
    #cgmCentralLote[hidden],#cgmCentralLote [hidden]{display:none!important}
    #cgmCentralLote header{
      display:flex;align-items:center;
      justify-content:space-between;
      padding:13px;background:#07518c;color:white
    }
    #cgmCentralLote header strong{font-size:17px}
    #cgmCentralLote button{
      cursor:pointer;font:inherit;
      border-radius:5px;padding:9px;
      border:1px solid #c6d5e3;
      background:transparent;color:inherit
    }
    #cgmCentralLote button:disabled{
      opacity:.45;cursor:not-allowed
    }
    #cgmCentralLote .cgmTabs{
      display:flex;padding:0 12px;
      border-bottom:1px solid #dce5ee
    }
    #cgmCentralLote .cgmTabs button{
      flex:1;border:0;border-radius:0;
      font-weight:700
    }
    #cgmCentralLote .cgmTabs button.ativo{
      color:#0866b5;
      border-bottom:3px solid #0866b5
    }
    #cgmCentralLote .cgmEntrada{
      padding:12px;display:grid;gap:9px
    }
    #cgmCentralLote textarea{
      width:100%;box-sizing:border-box;
      padding:10px;border:1px solid #bfcddd;
      border-radius:5px;resize:vertical;
      background:transparent;color:inherit;
      font:13px Arial;min-height:100px
    }
    #cgmCentralLote .cgmListaCab{
      display:flex;align-items:center;
      justify-content:space-between;
      padding:8px 12px
    }
    #cgmCentralLote .cgmLista{
      flex:1 1 0;min-height:0;overflow:auto;
      margin:0 12px;border:1px solid #dce5ee;
      border-radius:5px
    }
    #cgmCentralLote .cgmLinha{
      display:flex;align-items:center;
      gap:9px;padding:5px 9px;
      border-bottom:1px solid #e4eaf0
    }
    #cgmCentralLote .cgmLinha button{
      margin-left:auto;border:0;color:#c51c29
    }
    #cgmCentralLote .cgmCheck{color:#159447}
    #cgmCentralLote footer{
      display:grid;gap:8px;padding:12px;
      flex:0 0 auto;
      position:static;
      height:auto;
      min-height:104px;
      box-sizing:border-box
    }
    #cgmCentralLote footer button{
      display:block;
      width:100%;
      min-height:40px;
      height:auto;
      line-height:20px;
      white-space:normal;
      box-sizing:border-box
    }
    #cgmCentralLote .cgmEntrada,
    #cgmCentralLote .cgmListaCab,
    #cgmCentralLote .cgmTabs,
    #cgmCentralLote header,
    #cgmCentralLote .cgmStatus{
      flex-shrink:0
    }
    #cgmCentralLote .cgmAzul{
      background:#0866b5;color:white;
      border:0;font-weight:700
    }
    #cgmCentralLote .cgmVermelho{
      background:#c9212b;color:white;
      border:0;font-weight:700
    }
    #cgmCentralLote .cgmStatus{
      padding:6px 12px;font-size:12px;
      overflow-wrap:anywhere
    }
    #cgmCentralLote.cgmDark{
      background:#182330;color:#e2eaf3;
      border-color:#405266
    }
    #cgmCentralLote.cgmDark .cgmLinha,
    #cgmCentralLote.cgmDark .cgmLista,
    #cgmCentralLote.cgmDark .cgmTabs{
      border-color:#405266
    }
  `;
  document.head.appendChild(estiloLote);

  function normalizarLote(valor){
    const texto=String(valor||'').trim();
    if(formato.test(texto))return texto;
    if(/^\d{12}$/.test(texto))
      return texto.replace(
        /^(\d{2})(\d{2})(\d{6})(\d{2})$/,
        '$1/$2-$3-$4'
      );
    return '';
  }


  // CGM_CENTRAL_CONSULTA_UMOV_V3
  let consultandoLote=false;

  async function localizarLote(ss,tela){
    const params=new URLSearchParams({
      ss,tela,limit:'30'
    });

    const j=await pedidoJson(
      '/api/pesquisa-global?'+params
    );

    if(!j.ok||!Array.isArray(j.rows))
      throw Error(j.error||'Resposta de consulta invalida');

    const exatas=j.rows.filter(
      x=>String(x.ss||'').trim()===ss
    );

    if(exatas.length>1)
      throw Error('Mais de uma tarefa encontrada para esta SS');

    if(!exatas.length){
      if(j.encontrados_fora_da_aba)
        return {
          ss,consulta:'fora',
          mensagem:'SS localizada fora da aba atual'
        };

      return {
        ss,consulta:'nao_localizada',
        mensagem:'SS nao localizada na consulta uMov'
      };
    }

    const x=exatas[0];

    if(!Number.isSafeInteger(Number(x.tarefa))||
       Number(x.tarefa)<=0)
      throw Error('Identificador uMov invalido');

    return {
      ...x,ss,consulta:'ok',telaConsulta:tela,
      mensagem:'Localizada no uMov'
    };
  }

  async function incluirLote(itens){
    if(consultandoLote||trabalhando)return;

    consultandoLote=true;

    const tela=currentScreen;
    let novas=0;
    let localizadas=0;
    let problemas=0;

    try{
      for(const item of itens){
        const ss=normalizarLote(item.ss);

        if(!ss||rejeitadasNestaSessao.has(ss))continue;

        if(!listaLote.has(ss))novas++;

        listaLote.set(ss,{
          ss,consulta:'pendente',
          mensagem:'Consultando uMov...'
        });
      }

      atualizarLote();

      const pendentes=[...listaLote.values()].filter(
        x=>x.consulta==='pendente'||
           x.consulta!=='ok'||
           x.telaConsulta!==tela
      );

      for(let i=0;i<pendentes.length;i++){
        const ss=pendentes[i].ss;

        mensagemLote(
          'Consultando '+(i+1)+'/'+pendentes.length+
          ': '+ss
        );

        try{
          if(currentScreen!==tela)
            throw Error('A aba foi alterada durante a consulta');

          const dados=await localizarLote(ss,tela);

          listaLote.set(ss,dados);

          if(dados.consulta==='ok')localizadas++;
          else problemas++;

        }catch(e){
          problemas++;

          listaLote.set(ss,{
            ss,consulta:'erro',
            mensagem:'Falha na consulta: '+e.message
          });
        }

        atualizarLote();
      }

      mensagemLote(
        novas+' adicionadas | '+
        localizadas+' localizadas | '+
        problemas+' com pendencias.'
      );

    }finally{
      consultandoLote=false;
      atualizarLote();
    }
  }

  function mensagemLote(texto){
    const el=$('cgmCentralV6Status');
    if(el)el.textContent=texto;
  }

  function atualizarLote(){
    const n=listaLote.size;
    const botao=$('cgmCentralV6Btn');
    if(botao)
      botao.textContent='☷ Selecionar SS (lote)'+
        (n?' ('+n+')':'');

    if(!$('cgmCentralLote'))return;

    $('cgmCentralV6Count').textContent=
      'SS selecionadas ('+n+')';

    $('cgmCentralV6Lista').innerHTML=
      [...listaLote.values()].map(x=>`
        <div class="cgmLinha">
          <span style="color:${
            x.consulta==='ok'?'#159447':
            x.consulta==='pendente'?'#b77900':'#c9212b'
          }">${x.consulta==='ok'?'✓':
            x.consulta==='pendente'?'…':'!'}</span>
          <div style="flex:1;min-width:0">
            <strong>${esc(x.ss)}</strong>
            <div style="font-size:11px;overflow-wrap:anywhere">
              ${esc(x.logradouro||x.rua||'')}
              ${esc(x.bairro||'')}
              ${esc(x.cidade||'')}
            </div>
            <div style="font-size:11px">
              ${esc(x.servico||'')}
            </div>
            <div style="font-size:11px">
              ${esc(x.situacao_campo||'')}
            </div>
            <div style="font-size:11px;color:${
              x.consulta==='ok'?'#159447':
              x.consulta==='pendente'?'#b77900':'#c9212b'
            }">${esc(x.mensagem||'Aguardando consulta')}</div>
          </div>
          <button type="button"
            data-remover="${esc(x.ss)}"
            aria-label="Remover ${esc(x.ss)}">×</button>
        </div>
      `).join('')||
      '<p style="padding:12px">Nenhuma SS adicionada.</p>';

    $('cgmCentralV6Lista').querySelectorAll(
      '[data-remover]'
    ).forEach(el=>el.onclick=()=>{
      listaLote.delete(el.dataset.remover);
      atualizarLote();
    });

    const prontas=[...listaLote.values()].every(
      x=>x.consulta==='ok'&&
         x.telaConsulta===currentScreen
    );

    const bloqueado=!n||!prontas||
      consultandoLote||trabalhando;

    $('cgmCentralV6Rejeitar').disabled=bloqueado;
    $('cgmCentralV6Tag').disabled=bloqueado;
    $('cgmCentralV6NaoExecucao').disabled=bloqueado;
    $('cgmCentralV6NaoExecucao').textContent=
      'Rejeitar por nao execucao ('+n+')';


    ['cgmCentralV6Adicionar','cgmCentralV6Importar',
     'cgmCentralV6Limpar','cgmCentralV6Texto'].forEach(id=>{
      $(id).disabled=consultandoLote||trabalhando;
    });

    $('cgmCentralV6Lista').querySelectorAll(
      '[data-remover]'
    ).forEach(el=>{
      el.disabled=consultandoLote||trabalhando;
    });
    $('cgmCentralV6Rejeitar').textContent=
      '⊘ Rejeitar como duplicata ('+n+')';
    $('cgmCentralV6Tag').textContent=
      '◆ Aplicar TAG ('+n+')';

    $('cgmCentralV6Importar').textContent=
      '+ Adicionar selecionadas na tabela ('+
      lerItens().length+')';
  }

  function mostrarAbaLote(aba){
    abaLote=aba;
    $('cgmCentralV6Digitar').hidden=aba!=='digitar';
    $('cgmCentralV6Tabela').hidden=aba!=='tabela';
    $('cgmCentralV6TabDigitar').classList.toggle(
      'ativo',aba==='digitar'
    );
    $('cgmCentralV6TabTabela').classList.toggle(
      'ativo',aba==='tabela'
    );
    atualizarLote();
  }

  function abrirCentralLote(){
    if(!telaValida())return;
    if(!$('cgmCentralLote')){
      const painel=document.createElement('aside');
      painel.id='cgmCentralLote';
      painel.setAttribute(
        'aria-label','Selecao de SS em lote'
      );

      painel.innerHTML=`
        <header>
          <strong>☷ Seleção de SS (lote)</strong>
          <button id="cgmCentralV6Fechar" type="button"
            style="color:white;border:0">×</button>
        </header>
        <div class="cgmTabs">
          <button id="cgmCentralV6TabDigitar" type="button">
            Digitar / Colar
          </button>
          <button id="cgmCentralV6TabTabela" type="button">
            Selecionadas na tabela
          </button>
        </div>
        <div class="cgmEntrada" id="cgmCentralV6Digitar">
          <strong>Digite ou cole as SS</strong>
          <small>Uma por linha, espaço, vírgula
            ou ponto e vírgula.</small>
          <textarea id="cgmCentralV6Texto"
            placeholder="12/26-015147-01"></textarea>
          <button class="cgmAzul" id="cgmCentralV6Adicionar">
            + Adicionar à lista
          </button>
        </div>
        <div class="cgmEntrada" id="cgmCentralV6Tabela" hidden>
          <p>Marque as SS na tabela e adicione.
          A lista será mantida nas próximas pesquisas.</p>
          <button class="cgmAzul" id="cgmCentralV6Importar">
            + Adicionar selecionadas
          </button>
        </div>
        <div class="cgmListaCab">
          <strong id="cgmCentralV6Count"></strong>
          <button id="cgmCentralV6Reconsultar"
            type="button">Reconsultar</button>
          <button id="cgmCentralV6Limpar"
            style="border:0">Limpar lista</button>
        </div>
        <div class="cgmLista" id="cgmCentralV6Lista"></div>
        <div class="cgmStatus" id="cgmCentralV6Status"
          aria-live="polite"></div>
        <footer>
          <button class="cgmAzul" id="cgmCentralV6Tag" type="button" disabled>Aplicar TAG (0)</button>
          <button class="cgmVermelho"
            id="cgmCentralV6Rejeitar" type="button" disabled>Rejeitar como duplicata (0)</button>
          <button class="cgmVermelho"
            id="cgmCentralV6NaoExecucao"
            type="button" disabled>
            Rejeitar por nao execucao (0)
          </button>

        </footer>
      `;

      document.body.appendChild(painel);

      $('cgmCentralV6Fechar').onclick=()=>{
        painelAberto=false;
        painel.hidden=true;
      };

      $('cgmCentralV6TabDigitar').onclick=
        ()=>mostrarAbaLote('digitar');

      $('cgmCentralV6TabTabela').onclick=
        ()=>mostrarAbaLote('tabela');

      $('cgmCentralV6Adicionar').onclick=async()=>{
        const tokens=$('cgmCentralV6Texto').value
          .split(/[\s,;]+/).filter(Boolean);

        const validos=tokens.map(normalizarLote)
          .filter(Boolean);

        const invalidos=tokens.filter(
          x=>!normalizarLote(x)
        );


        if(consultandoLote||trabalhando)return;

        try{
          await incluirLote(
            validos.map(ss=>({ss}))
          );

          $('cgmCentralV6Texto').value=invalidos.join('\n');

        }catch(e){
          mensagemLote('Falha ao adicionar SS: '+e.message);
          console.error('[CGM CENTRAL V4]',e);
          return;
        }

        if(invalidos.length){
          alert(
            'Numeros de SS invalidos:\n\n'+
            invalidos.join('\n')+
            '\n\nCorrija os numeros destacados no campo.'
          );
        }

      };

      $('cgmCentralV6Importar').onclick=async()=>{
        if(consultandoLote||trabalhando||!telaValida())return;

        const tela=currentScreen;
        const itens=lerItens();
        const pendentes=[];
        let adicionadas=0;

        for(const item of itens){
          const ss=normalizarLote(item.ss);
          if(!ss||rejeitadasNestaSessao.has(ss))continue;

          const tarefa=Number(item.tarefa);

          if(!Number.isSafeInteger(tarefa)||tarefa<1){
            pendentes.push({ss});
            continue;
          }

          if(!listaLote.has(ss))adicionadas++;

          listaLote.set(ss,{
            ...item,
            ss,
            tarefa,
            consulta:'ok',
            telaConsulta:tela,
            mensagem:'Localizada no uMov'
          });
        }

        atualizarLote();

        mensagemLote(
          adicionadas+' SS adicionadas diretamente da tabela.'
        );

        if(pendentes.length)
          await incluirLote(pendentes);
      };

      $('cgmCentralV6Reconsultar').onclick=async()=>{
        await incluirLote([...listaLote.values()]);
      };

      $('cgmCentralV6Limpar').onclick=()=>{
        if(listaLote.size&&confirm('Limpar toda a lista?')){
          listaLote.clear();
          atualizarLote();
          mensagemLote('Lista limpa.');
        }
      };

      $('cgmCentralV6Rejeitar').onclick=async()=>{
        if(!telaValida()||trabalhando||
           consultandoLote||!listaLote.size)return;

        const tela=currentScreen;

        await incluirLote(
          [...listaLote.values()]
        );

        if(currentScreen!==tela||
           [...listaLote.values()].some(
             x=>x.consulta!=='ok'||
                x.telaConsulta!==tela
           )){
          return mensagemLote(
            'Resolva as pendencias antes de rejeitar.'
          );
        }

        if(!$('cgmRejLoteModal'))
          abrirLote([...listaLote.values()]);
      };


      $('cgmCentralV6NaoExecucao').onclick=async()=>{
        if(trabalhando||consultandoLote||!telaValida())return;
        const itens=[...listaLote.values()];

        if(itens.length<2){
          mensagemLote('Selecione pelo menos duas SS.');
          return;
        }

        const tela=currentScreen;
        if(itens.some(x=>x.consulta!=='ok'||
                         x.telaConsulta!==tela))return;

        trabalhando=true;
        atualizarLote();

        try{
          mensagemLote('Consultando motivos oficiais...');

          const r=await fetch(
            '/api/siscom-gateway/motivos-nao-execucao',
            {cache:'no-store'}
          );

          const j=await r.json();

          if(!r.ok||!j.id)
            throw Error(j.error||'Motivos indisponiveis');

          const dados=await acompanhar(j.id);

          if(!Array.isArray(dados.motivos)||
             !dados.motivos.length)
            throw Error('Lista oficial indisponivel');

          mensagemLote(
            dados.motivos.length+
            ' motivos oficiais carregados.'
          );

          abrirNaoExecucaoLote(itens,dados.motivos,tela);

        }catch(e){
          mensagemLote(e.message);
        }finally{
          trabalhando=false;
          atualizarLote();
        }
      };

      $('cgmCentralV6Tag').onclick=async()=>{
        if(!telaValida()||!listaLote.size||trabalhando)return;

        const itens=[...listaLote.values()];
        const tela=currentScreen;

        const tag=prompt(
          'Informe a TAG interna para '+itens.length+' SS:'
        );

        if(tag===null)return;

        const texto=tag.trim().replace(/\s+/g,' ');

        if(!texto||texto.length>120){
          return mensagemLote(
            'Informe uma TAG de 1 a 120 caracteres.'
          );
        }

        trabalhando=true;

        const painel=$('cgmCentralLote');
        const controles=[...painel.querySelectorAll(
          'button,textarea'
        )];

        controles.forEach(x=>x.disabled=true);

        let sucesso=0;
        let falhas=0;
        let envioIniciado=false;

        try{
          const tarefas=new Map();

          for(let i=0;i<itens.length;i++){
            const item=itens[i];

            if(currentScreen!==tela)
              throw Error('A aba foi alterada.');

            mensagemLote(
              'Conferindo '+(i+1)+'/'+itens.length+
              ': '+item.ss
            );

            const params=new URLSearchParams({
              ss:item.ss,
              tela,
              limit:'30'
            });

            const r=await fetch(
              '/api/pesquisa-global?'+params,
              {cache:'no-store'}
            );

            const j=await r.json();

            if(!r.ok||!j.ok)
              throw Error(j.error||'Erro na consulta');

            const encontrados=(j.rows||[]).filter(
              x=>String(x.ss||'').trim()===item.ss
            );

            const ids=[...new Set(
              encontrados.map(x=>Number(x.tarefa))
                .filter(x=>Number.isSafeInteger(x)&&x>0)
            )];

            if(ids.length!==1)
              throw Error(
                item.ss+
                ': tarefa inexistente ou ambigua na aba atual.'
              );

            if(tarefas.has(ids[0]))
              throw Error('Identificador de tarefa repetido.');

            tarefas.set(ids[0],item.ss);
          }

          if(!confirm(
            'Aplicar a TAG "'+texto+'" em '+
            tarefas.size+' SS?\n\n'+
            'A TAG atual sera substituida.'
          )){
            mensagemLote('Operacao cancelada.');
            return;
          }

          const ids=[...tarefas.keys()];

          for(let i=0;i<ids.length;i+=25){

            if(currentScreen!==tela)
              throw Error('A aba foi alterada.');

            const lote=ids.slice(i,i+25);

            mensagemLote(
              'Aplicando TAG: '+sucesso+'/'+ids.length
            );

            envioIniciado=true;

            const r=await fetch('/api/tags',{
              method:'POST',
              headers:{'Content-Type':'application/json'},
              body:JSON.stringify({
                destino:'interna',
                acao:'adicionar',
                tag:texto,
                tarefas:lote
              })
            });

            const j=await r.json();

            if(!Array.isArray(j.resultados))
              throw Error(j.error||'Resultado nao confirmado.');

            for(const id of lote){
              const resultado=j.resultados.find(
                x=>Number(x.tarefa)===id
              );

              if(resultado?.ok===true){
                sucesso++;
                listaLote.delete(tarefas.get(id));
              }else{
                falhas++;
              }
            }

            if(!r.ok||falhas)
              throw Error(
                'Processamento interrompido por falha.'
              );
          }

          mensagemLote(
            'TAG aplicada em '+sucesso+' SS.'
          );

        }catch(e){
          mensagemLote(
            e.message+' | Sucesso: '+sucesso+
            ' | Falhas: '+falhas+
            (envioIniciado?
              ' | Confira as pendentes antes de reenviar.':'')
          );
        }finally{
          trabalhando=false;
          controles.forEach(x=>x.disabled=false);
          atualizarLote();
        }
      };

    }

    painelAberto=true;
    $('cgmCentralLote').hidden=false;
    mostrarAbaLote(abaLote);
    atualizarTemaLote();
  }


  function abrirNaoExecucaoLote(itens,motivos,tela){
    if($('cgmNaoExecucaoModal'))return;

    const modal=document.createElement('dialog');
    modal.id='cgmNaoExecucaoModal';

    modal.style.cssText=
      'width:min(1100px,94vw);max-height:90vh;'+
      'padding:20px;border:1px solid #b9ccdf;'+
      'border-radius:9px;overflow:hidden;box-sizing:border-box;'+
      'font:13px Arial;background:white;color:#173c61';

    modal.innerHTML=`
      <h2>Rejeição por Não Execução - ${itens.length} SS</h2>
      <p>Os dados abaixo serão aplicados a todas as SS.
      Nenhum arquivo será anexado.</p>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <label>Motivo oficial SISCOM
          <select id="cgmNaoMotivo" style="width:100%;padding:8px">
            <option value="">Selecione...</option>
            ${motivos.map(m=>`
              <option value="${esc(m.id)}">
                ${esc(m.descricao)}
              </option>`).join('')}
          </select>
        </label>

        <label>Código da equipe (opcional)
          <input id="cgmNaoEquipe" type="number"
            min="1" max="99999999" step="1"
            placeholder="Informe o código da equipe"
            style="width:100%;padding:8px">
        </label>

        <label>Início da execução (opcional)
          <input id="cgmNaoInicio" type="datetime-local"
            style="width:100%;padding:8px">
        </label>

        <label>Fim da execução (opcional)
          <input id="cgmNaoFim" type="datetime-local"
            style="width:100%;padding:8px">
        </label>
      </div>

      <p>Justificativa obrigatória</p>

      <textarea id="cgmNaoObs" maxlength="1000"
        rows="3" style="width:100%;box-sizing:border-box"
        placeholder="Informe o motivo detalhado"></textarea>

      <div style="max-height:35vh;overflow:auto;margin-top:12px">
      <table style="width:100%;table-layout:fixed;border-collapse:collapse;overflow-wrap:anywhere">
        <thead style="position:sticky;top:0;background:#eaf1f8;z-index:1">
          <tr>
            <th style="width:18%">SS</th>
            <th>Endereço / Bairro</th>
            <th>Macro</th>
            <th style="width:30%">Situação</th>
          </tr>
        </thead>
        <tbody>
          ${itens.map((x,i)=>`
            <tr>
              <td style="padding:8px;border-bottom:1px solid #ddd">
                ${esc(x.ss)}
              </td>
              <td>${esc(x.logradouro||x.rua||'')}
                ${esc(x.bairro||'')} ${esc(x.cidade||'')}</td>
              <td>${esc(x.servico||'')}</td>
              <td data-nao-status="${i}">Aguardando envio</td>
            </tr>`).join('')}
        </tbody>
      </table>
      </div>

      <div style="position:sticky;bottom:0;background:white;padding:12px 0">
        <p id="cgmNaoStatus" aria-live="polite"></p>
        <button id="cgmNaoFechar">Fechar</button>

        <button id="cgmNaoEnviar"
          style="background:#b42323;color:white;padding:9px">
          Confirmar rejeição (${itens.length})
        </button>
        <button id="cgmNaoCopiar">Copiar resultado</button>
      </div>
    `;

    document.body.appendChild(modal);
    modal.showModal();

    const status=t=>$('cgmNaoStatus').textContent=t;
    const linha=i=>modal.querySelector(`[data-nao-status="${i}"]`);
    const enviar=$('cgmNaoEnviar');


    let aprovadas=false;
    let validacoesLote=[];
    let iniciado=false;
    let ocupado=false;

    function bloquear(v){
      ocupado=v;
      trabalhando=v;

      modal.querySelectorAll('input,select,textarea').forEach(
        el=>el.disabled=v||iniciado
      );


      $('cgmNaoFechar').disabled=v;
      enviar.disabled=v||iniciado;
      atualizarLote();
    }

    function dadosFormulario(){
      const motivo=Number($('cgmNaoMotivo').value);
      const equipeTexto=$('cgmNaoEquipe').value.trim();
      const equipe=equipeTexto?Number(equipeTexto):null;
      const ini=$('cgmNaoInicio').value;
      const fim=$('cgmNaoFim').value;
      const observacao=$('cgmNaoObs').value.trim();

      if(!motivos.some(m=>Number(m.id)===motivo))
        throw Error('Selecione um motivo oficial.');

      if(equipe!==null&&
         (!Number.isSafeInteger(equipe)||equipe<1||equipe>99999999))
        throw Error('Código da equipe inválido.');

      if((ini&&!Number.isFinite(Date.parse(ini)))||
         (fim&&!Number.isFinite(Date.parse(fim)))||
         (ini&&fim&&Date.parse(fim)<Date.parse(ini)))
        throw Error('Datas ou horários inválidos.');

      if(!observacao||observacao.length>1000)
        throw Error('Informe a justificativa.');

      return {
        motivo:'NAO_EXECUCAO',
        modalidade:'LOTE_NAO_EXECUCAO',
        motivo_nao_execucao_id:motivo,
        equipe,
        inicio:ini?new Date(ini).toISOString():null,
        fim:fim?new Date(fim).toISOString():null,
        observacao
      };
    }

    modal.addEventListener('cancel',e=>e.preventDefault());

    $('cgmNaoFechar').onclick=()=>{
      if(!ocupado){
        modal.close();
        modal.remove();
      }
    };

    enviar.onclick=async()=>{
      if(ocupado||trabalhando||iniciado)return;

      let dados;

      try{
        dados=dadosFormulario();
      }catch(e){
        status(e.message);
        return;
      }

      const frase='REJEITAR '+itens.length+' SS';

      if(prompt(
        'Confirme a rejeição coletiva no SISCOM.\n'+
        'Equipe: '+(dados.equipe??'Não informada')+
        '\nJustificativa: '+dados.observacao+
        '\n\nDigite '+frase
      )!==frase)return;

      iniciado=true;
      bloquear(true);

      let confirmadas=0;
      let sincronizadas=0;
      let falha='';
      let pendentes=0;

      const fila=[];

      for(let inicio=0;inicio<itens.length;inicio+=25){
        fila.push({
          i:inicio,
          grupo:itens.slice(inicio,inicio+25)
        });
      }

      try{
        while(fila.length){
          const {i,grupo}=fila.shift();

          if(currentScreen!==tela)
            throw Error('A aba foi alterada.');

          const numeros=grupo.map(x=>x.ss);

          status(
            'Processando SS '+(i+1)+' a '+
            (i+grupo.length)+' de '+itens.length+
            ' | SISCOM: '+confirmadas+
            ' | uMov: '+sincronizadas
          );

          grupo.forEach((x,k)=>{
            linha(i+k).textContent='Processando lote SISCOM';
          });

          let job;

          try{
            job=await pedidoJson(
            '/api/siscom-gateway/rejeicao-coletiva',{
              method:'POST',
              headers:{'Content-Type':'application/json'},
              body:JSON.stringify({
                ...dados,
                numero_ss:numeros[0],
                numeros_ss:numeros,
                confirmacao:'REJEITAR '+numeros.join(',')
              })
            }
          );

          }catch(e){

            const conflito=
              /Lote nao criado/i.test(e.message)&&
              /HTTP 409/.test(e.message);

            if(conflito&&grupo.length>1){

              const metade=Math.ceil(grupo.length/2);

              fila.unshift(
                {i,grupo:grupo.slice(0,metade)},
                {
                  i:i+metade,
                  grupo:grupo.slice(metade)
                }
              );

              grupo.forEach((x,k)=>{
                linha(i+k).textContent=
                  'Separando conflito de reserva';
              });

              continue;
            }

            if(conflito){
              linha(i).textContent=
                'Pendente | Reserva anterior';

              linha(i).style.color='#b42323';
              pendentes++;

              continue;
            }

            grupo.forEach((x,k)=>{
              linha(i+k).textContent=
                'Envio nao confirmado | '+e.message;

              linha(i+k).style.color='#b42323';
            });

            pendentes+=grupo.length;

            if(/HTTP (401|403)/.test(e.message))
              throw e;

            continue;
          }

          let r;

          try{
            r=await acompanhar(job.id,300);

            if(!Array.isArray(r.resultados))
              throw Error('Resultado indisponivel');

          }catch(e){

            grupo.forEach((x,k)=>{
              linha(i+k).textContent=
                'Conferir tentativa | '+e.message;

              linha(i+k).style.color='#b42323';
            });

            pendentes+=grupo.length;

            continue;
          }

          if(!Array.isArray(r.resultados))
            throw Error('Resultado coletivo indisponível');

          let incerto=false;

          for(let k=0;k<grupo.length;k++){
            const numero=grupo[k].ss;

            const item=r.resultados.find(
              x=>x.numero_ss===numero
            );

            if(item?.status_rejeicao!=='CONFIRMADA'){
              linha(i+k).textContent=
                'Não confirmada | '+(item?.mensagem||
                r.mensagem||'Conferir SISCOM');

              linha(i+k).style.color='#b42323';
              pendentes++;

              if(item?.status_rejeicao==='JA_REJEITADA'){
                linha(i+k).textContent=
                  'Rejeicao anterior | Conferir uMov';
              }else if(item?.status_rejeicao==='NAO_ENVIADA'){
                linha(i+k).textContent=
                  'Nao enviada | '+(item.mensagem||'Conferir');
              }else{
                incerto=true;
              }

              continue;
            }

            confirmadas++;
            removerRejeitadaDaSelecao(numero);

            linha(i+k).textContent='SISCOM confirmado';
            linha(i+k).style.color='#15803d';

            try{
              const u=await pedidoJson(
                '/api/siscom-gateway/sincronizar-rejeicao',{
                  method:'POST',
                  headers:{'Content-Type':'application/json'},
                  body:JSON.stringify({
                    numero_ss:numero,
                    job_id:job.id
                  })
                }
              );

              if(!u.ok)throw Error(erroOficial(u));

              sincronizadas++;

              window.CGM_RemoverRejeitadaConfirmada?.(numero);

              atualizarLote();

              linha(i+k).textContent=
                'SISCOM confirmado | uMov sincronizado';

            }catch(e){
              linha(i+k).textContent+=
                ' | Erro uMov: '+e.message;

              pendentes++;
            }
          }

          if(incerto){
            console.warn(
              'Lote com pendencias. Continuando outras SS.'
            );
          }
        }
      }catch(e){
        falha=e.message;
      }finally{
        bloquear(false);

        if(sincronizadas>0){
          Promise.resolve(
            window.CGM_AtualizarRecepcaoRejeitadas?.()
          ).catch(console.warn);
        }

        status(
          'SISCOM: '+confirmadas+'/'+itens.length+
          ' | uMov: '+sincronizadas+'/'+itens.length+
          (falha?' | INTERROMPIDO: '+falha:
            pendentes?' | CONCLUIDO COM '+pendentes+' PENDENCIAS':
            ' | CONCLUIDO')
        );

        $('cgmNaoStatus').style.color=
          (falha||pendentes)?'#b42323':'#15803d';
      }
    };

    $('cgmNaoCopiar').onclick=()=>{
      const texto=itens.map((x,i)=>
        x.ss+' | '+linha(i).textContent
      ).join('\n');

      if(navigator.clipboard?.writeText)
        navigator.clipboard.writeText(texto)
          .catch(()=>prompt('Copie:',texto));
      else prompt('Copie:',texto);
    };
  }

  function ajustarDimensoesCentral(){
    const painel=$('cgmCentralLote');
    const detalhes=$('lower');

    if(!painel)return;

    const r=detalhes?.getBoundingClientRect();

    if(r && r.width>200 && r.height>150 &&
       r.width<window.innerWidth*0.85){

      Object.assign(painel.style,{
        top:Math.max(8,r.top)+'px',
        left:Math.max(8,r.left)+'px',
        right:'auto',
        bottom:'auto',
        width:r.width+'px',
        height:Math.min(
          r.height,
          window.innerHeight-Math.max(8,r.top)-8
        )+'px',
        boxSizing:'border-box'
      });

    }else{
      Object.assign(painel.style,{
        top:'12px',
        left:'auto',
        right:'8px',
        bottom:'12px',
        width:'min(460px,calc(100vw - 16px))',
        height:'auto'
      });
    }
  }

  function atualizarTemaLote(){
    ajustarDimensoesCentral();

    const painel=$('cgmCentralLote');
    if(!painel)return;

    const rgb=getComputedStyle(document.body)
      .backgroundColor.match(/\d+/g)||[];

    const escuro=rgb.length>=3&&
      (+rgb[0]+ +rgb[1]+ +rgb[2])/3<100;

    painel.classList.toggle('cgmDark',escuro);
  }

  function iniciar(){
    adicionarBotao();

    if(!$('cgmCentralV6Btn')&&$('refreshBtn')){
      const btn=document.createElement('button');
      btn.type='button';
      btn.id='cgmCentralV6Btn';
      btn.textContent='☷ Selecionar SS (lote)';
      btn.onclick=abrirCentralLote;
      $('refreshBtn').after(btn);
    }

    if($('cgmCentralV6Btn'))
      $('cgmCentralV6Btn').hidden=!telaValida();

    if($('cgmCentralLote')){
      $('cgmCentralLote').hidden=
        !painelAberto||!telaValida();

      $('cgmCentralV6Importar').textContent=
        '+ Adicionar selecionadas na tabela ('+
        lerItens().length+')';

      atualizarTemaLote();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  window.addEventListener(
    'resize',ajustarDimensoesCentral
  );
  setInterval(iniciar, 1400);
})();