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
            confirmadas=(ver.resultados||[]).filter(x=>x.confirmado);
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
  async function acompanhar(id) {
    if (!id) throw Error('SISCOM nao retornou identificacao da consulta.');
    for (let i=0; i<65; i++) {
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
    return j;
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
            <th>Rua / Bairro</th>
            <th>SS original</th>
            <th>Observacao</th>
            <th>Situacao SISCOM</th>
          </tr></thead>
          <tbody>${todos.map((x,i)=>`
            <tr>
              <td><strong>${esc(x.ss)}</strong></td>
              <td>${esc(x.logradouro||x.rua||'')}
                <br>${esc(x.bairro||'')}</td>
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

      if(pares.some(p=>
        !formato.test(p.numero_ss)||
        !formato.test(p.ss_anterior)||
        selecionadas.has(p.ss_anterior)
      )){
        return alert(
          'Informe originais validas que nao estejam na selecao.'
        );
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

  function interceptar(evento) {
    if (!telaValida()) return;
    const registros = lerItens();
    if (registros.length <= 1) return; // Rejeicao SISCOM individual preservada.
    evento.preventDefault();evento.stopImmediatePropagation();
    abrirLote(registros);
  }
  function iniciar() {
    adicionarBotao();
    if ($('rejectBtn') && !$('rejectBtn').dataset.cgmLoteAttached) {
      $('rejectBtn').addEventListener('click', interceptar, true);
      $('rejectBtn').dataset.cgmLoteAttached = '1';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  setInterval(iniciar, 1400);
})();