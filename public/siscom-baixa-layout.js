/* GLOBAL SS: reorganização visual da baixa. Preserva IDs, formulários e handlers SISCOM. */
(()=>{
 'use strict';
 const init=()=>{
  const root=document.getElementById('siscomBaixaModal');
  if(!root||root.dataset.layoutV3==='1')return;
  const q=s=>root.querySelector(s), id=s=>document.getElementById(s);
  const shell=q('.sbShell'), header=q('.sbHeader'), ribbon=q('.sbRibbon'), columns=q('.sbColumns');
  const form=q('.sbFormPane'), aside=q('.sbSummary'), footer=q('.sbFooter');
  const comp=id('sbCompSection'), anexoStatus=id('sbAnexoStatus'), official=q('.sbOfficialDetails');
  const summary=q('.sbSummaryDates'), history=q('.sbHistoryPane');
  if(!shell||!header||!ribbon||!columns||!form||!aside||!footer||!comp||!anexoStatus||!official||!summary||!history||!id('sbSS'))return;
  root.dataset.layoutV3='1';
  const node=(tag,cl,txt)=>{const el=document.createElement(tag);if(cl)el.className=cl;if(txt)el.textContent=txt;return el;};
  const title=id('siscomBaixaTitle');
  if(title){title.textContent='↧  Baixar SS no SISCOM';}
  const warning=header.querySelector('strong');
  if(warning){warning.classList.add('sbV3Warning');warning.textContent='Baixa real — confirmação obrigatória';}
  const statusBar=node('div','sbV3Statusbar');
  const officialBadge=node('span','sbV3Ok','Aguardando consulta oficial');
  const now=node('span','sbV3Date');
  now.textContent='Dados oficiais e retorno da equipe';
  statusBar.append(officialBadge,now);
  ribbon.before(statusBar);
  const sourceBadge=id('sbLoadBadge');
  if(sourceBadge){const update=()=>{officialBadge.textContent=sourceBadge.textContent.trim()||'Aguardando consulta oficial';officialBadge.classList.toggle('ready',/conclu[ií]da/i.test(officialBadge.textContent));};update();new MutationObserver(update).observe(sourceBadge,{childList:true,characterData:true,subtree:true});}
  const ribbonTitle=q('.sbRibbonTitle');if(ribbonTitle)ribbonTitle.hidden=true;
  const nav=node('div','sbV3Tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Seções da baixa SISCOM');
  const tabs=[['baixa','✎','Dados da baixa'],['complementar','▤','Complementar'],['materiais','⬡','Materiais'],['anexos','▱','Anexos']];
  const panels={baixa:columns};
  for(const [key,icon,label] of tabs){const b=node('button','sbV3Tab',icon+'  '+label);b.type='button';b.dataset.sbtab=key;b.setAttribute('role','tab');b.setAttribute('aria-selected','false');nav.append(b);}
  ribbon.after(nav);
  const complement=node('section','sbV3Panel');complement.dataset.sbpanel='complementar';complement.append(comp);nav.after(complement);
  const material=node('section','sbV3Panel');material.dataset.sbpanel='materiais';complement.after(material);
  const anexos=node('section','sbV3Panel');anexos.dataset.sbpanel='anexos';material.after(anexos);
  columns.dataset.sbpanel='baixa';columns.classList.add('sbV3Panel');
  const materialHead=node('div','sbV3SectionHead','Materiais da SS — consultar e lançar itens');
  const matDesc=node('p','sbV3Note','Utiliza os mesmos materiais cadastrados e os mesmos serviços de gravação da opção “Lançar Itens”. Os itens são associados à SS selecionada.');
  const matToolbar=node('div','sbV3Toolbar');
  const matRefresh=node('button','btn','↻  Consultar itens lançados');matRefresh.type='button';
  const matPending=node('button','btn','Ver lista para salvar (0)');matPending.type='button';
  matToolbar.append(matRefresh,matPending);
  const matTable=node('div','sbV3ItemsList');matTable.setAttribute('aria-live','polite');
  const matTitle=node('h4','sbV3Subheading','Adicionar material à lista');
  const matGrid=node('div','sbV3MatGrid');
  const makeField=(label,type,placeholder)=>{const wrap=node('label','sbV3Field');wrap.append(node('span','',label));const input=node('input');input.type=type;input.placeholder=placeholder||'';wrap.append(input);return [wrap,input];};
  const [matNameWrap,matName]=makeField('Material cadastrado *','text','Digite para localizar o material');matName.setAttribute('list','sbV3Catalog');
  const catalog=node('datalist');catalog.id='sbV3Catalog';matNameWrap.append(catalog);
  const [matUnitWrap,matUnit]=makeField('Unidade','text','UN');
  const [matQtyWrap,matQty]=makeField('Quantidade *','number','1');matQty.min='0.0001';matQty.step='0.0001';matQty.value='1';
  const [matValueWrap,matValue]=makeField('Valor total (R$)','number','0,00');matValue.min='0';matValue.step='0.01';
  matGrid.append(matNameWrap,matUnitWrap,matQtyWrap,matValueWrap);
  const matButtons=node('div','sbV3Toolbar sbV3MatActions');
  const matAdd=node('button','btn','+ Adicionar à lista');matAdd.type='button';
  const matSave=node('button','btn primary','✓ Salvar materiais');matSave.type='button';
  matButtons.append(matAdd,matSave);
  const matStatus=node('p','sbV3MatStatus');matStatus.setAttribute('role','status');
  material.append(materialHead,matDesc,matToolbar,matTable,matTitle,matGrid,matButtons,matStatus);
  const anexoHead=node('div','sbV3SectionHead','Anexos da SS');
  const anexoDesc=node('p','sbV3Note','O relatório original do uMov pode ser anexado ao SISCOM. Consulte a aba Anexos oficial antes de repetir um envio.');
  const anexoToolbar=node('div','sbV3Toolbar sbV4AnexoToolbar');
  const anexoBtn=node('button','btn primary','▣  Anexar relatório no SISCOM');anexoBtn.type='button';anexoBtn.disabled=true;
  anexoBtn.addEventListener('click',()=>{if(!anexoBtn.disabled){const btn=id('sbAnexarSiscom');if(btn)btn.click();}});
  const anexoRefresh=node('button','btn','↻  Atualizar anexos do SISCOM');anexoRefresh.type='button';
  anexoToolbar.append(anexoBtn,anexoRefresh);
  const anexoInfo=node('div','sbV4AnexoInfo');anexoInfo.setAttribute('role','status');anexoInfo.textContent='Abra esta aba para consultar os anexos oficiais.';
  const anexoList=node('div','sbV4AnexoList');anexoList.setAttribute('aria-live','polite');
  anexos.append(anexoHead,anexoDesc,anexoToolbar,anexoInfo,anexoList,anexoStatus);
  const formTitle=form.querySelector('.sbInnerTitle');if(formTitle)formTitle.textContent='✎  Dados da execução';
  const asideTitles=[...aside.querySelectorAll('h4')];
  if(asideTitles.length>1&&/retorno preenchido/i.test(asideTitles[0].textContent))asideTitles[0].remove();
  const returnTitle=aside.querySelector('.sbInnerTitle');if(returnTitle)returnTitle.textContent='♟  Retorno preenchido pela equipe (uMov)';
  const hTitle=history.querySelector('h4');if(hTitle)hTitle.textContent='◷  Histórico de eventos do SISCOM';
  const lastSS=id('sbUltima');if(lastSS&&lastSS.parentElement){const target=form.querySelector('.executionGrid');if(target){const label=lastSS.parentElement;label.classList.add('sbV3LastSS');target.insertBefore(label,target.querySelector('#sbInicio')?.parentElement||null);}}
  official.open=false;official.classList.add('sbV3Official');aside.append(official);
  // Os dados de retorno uMov e o histórico continuam sendo alimentados pelos scripts originais.
  const dur=id('sbDuracao');if(dur){const wrap=node('div','sbV3Duration');wrap.append(node('b','','Duração'));wrap.append(dur);const dates=aside.querySelector('.sbSummaryDates');if(dates)dates.after(wrap);}
  const anexoFooter=id('sbAnexarSiscom');if(anexoFooter)anexoFooter.classList.add('sbV3FooterAnexo');
  const fechar=id('sbFechar');if(fechar)fechar.classList.add('sbV3FooterFechar');
  const activate=key=>{
   if(!panels[key]&&key!=='complementar'&&key!=='materiais'&&key!=='anexos')return;
   for(const btn of nav.querySelectorAll('[data-sbtab]')){const active=btn.dataset.sbtab===key;btn.classList.toggle('active',active);btn.setAttribute('aria-selected',String(active));}
   for(const panel of [columns,complement,material,anexos]){panel.hidden=panel.dataset.sbpanel!==key;}
   if(key==='complementar')root.dispatchEvent(new CustomEvent('siscom:complementar-open'));
   if(key==='materiais'){loadMaterials().then(()=>suggestUmov()).catch(e=>{reviewLoaded=false;reviewConfirm.checked=false;matMessage(e.message,true);reviewMsg('Consulta falhou; tente novamente antes de conferir.',true);});}
   if(key==='anexos')abrirAnexos();
  };
  nav.addEventListener('click',e=>{const btn=e.target.closest('[data-sbtab]');if(btn)activate(btn.dataset.sbtab);});
  const openOriginal=window.openSiscomBaixa;
  if(typeof openOriginal==='function')window.openSiscomBaixa=function(...args){anexoConsultaId++;anexoConsultadoSS='';anexoOcupado=false;anexoRefresh.disabled=false;anexoBtn.disabled=true;anexoList.replaceChildren();anexoInfo.className='sbV4AnexoInfo';anexoInfo.textContent='Abra a aba Anexos para consultar os documentos oficiais.';activate('baixa');return openOriginal.apply(this,args);};
  activate('baixa');
  const apiPrefix=location.pathname.startsWith('/lote1')?'/lote1/api':'/api';
  // Leitura oficial dos anexos da SS (Dados), usando o worker VPN e a sessão SISCOM individual.
  // Reutiliza a operação tram_anexos com origem=dados: nenhuma mudança no CHECK da fila Supabase.
  let anexoConsultaId=0,anexoConsultadoSS='',anexoOcupado=false,anexoUltimaConsulta=0,anexoResultadoIncertoSS='';
  const anexoSS=()=>{const campo=String(id('sbSS')?.value||'').trim();const resumo=String(id('sbResumoSS')?.textContent||'').trim();return /^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(campo)?campo:resumo;};
  // CGM_ANEXOS_OFICIAIS_V11: leitura sob demanda, sem polling ocioso.
  const anexoBloqueadas=new Set();
  let anexoEnviandoSS='';
  function abrirAnexos(){
   const ss=anexoSS();
   if(anexoOcupado)return;
   if(anexoConsultadoSS===ss&&Date.now()-anexoUltimaConsulta<30000)return;
   consultarAnexos();
  }
  const anexoErro=mensagem=>{anexoBtn.disabled=true;anexoInfo.className='sbV4AnexoInfo error';anexoInfo.textContent='Nao foi possivel confirmar os anexos: '+mensagem+' Use Atualizar anexos para tentar novamente.';if(id('sbAnexoStatus'))id('sbAnexoStatus').textContent='Envio bloqueado ate confirmar a lista oficial.';};

  function validarPaginaAnexos(result){
   if(!result||!Array.isArray(result.content)||!Number.isSafeInteger(Number(result.totalElements))||result.totalElements==null||String(result.totalElements).trim()===''||Number(result.totalElements)<result.content.length)throw Error('Formato da lista oficial nao confirmado.');
   if(result.content.some(a=>!a||typeof a!=='object'||Array.isArray(a)||!String(a.nomeArquivo||'').trim()))throw Error('Metadados incompletos na lista oficial.');
   return {items:result.content,total:Number(result.totalElements)};
  }
  function relatorioOriginal(a,ss){
   const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   const n=norm(a.nomeArquivo),d=norm(a.descricao),stem='relatorio_original_ss_'+ss.replace(/[^a-zA-Z0-9_-]/g,'_').toLowerCase();
   return n.includes(stem)||(d.includes('relatorio original')&&(d.includes('umov')||d.includes(ss.toLowerCase())));
  }
  const anexoCelula=(tr,valor)=>{const td=node('td');td.textContent=String(valor??'—');tr.append(td);};
  const anexoData=valor=>{if(!valor)return '—';const d=new Date(valor);return Number.isNaN(d.getTime())?String(valor).slice(0,24):d.toLocaleString('pt-BR');};
  const anexoTabela=(items,total)=>{
   anexoList.replaceChildren();
   if(!items.length){anexoList.append(node('p','sbV3Empty','Nenhum anexo encontrado nesta SS no SISCOM.'));return;}
   const table=node('table','sbV3Table sbV4AnexoTable'),thead=node('thead'),tr=node('tr');
   for(const h of ['Data','Nome do arquivo','Descrição','Responsável','Origem'])tr.append(node('th','',h));
   thead.append(tr);table.append(thead);const tbody=node('tbody');
   for(const a of items){const row=node('tr');
    for(const val of [anexoData(a.dataHoraInclusao),a.nomeArquivo,a.descricao,a.usuario,a.origemArquivo])anexoCelula(row,val);
    tbody.append(row);
   }
   table.append(tbody);anexoList.append(table);
   if(total>items.length)anexoList.append(node('p','sbV4AnexoMore','Exibindo '+items.length+' de '+total+' anexos. Consulte o SISCOM para visualizar os demais.'));
  };
  async function consultarAnexos(){
   if(anexoOcupado)return;
   const ss=anexoSS(),token=++anexoConsultaId;
   anexoConsultadoSS='';anexoBtn.disabled=true;anexoList.replaceChildren();
   if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){anexoErro('Selecione uma SS valida.');return;}
   anexoOcupado=true;anexoRefresh.disabled=true;
   anexoInfo.className='sbV4AnexoInfo';anexoInfo.textContent='Consultando anexos da SS '+ss+' no SISCOM...';
   const atual=()=>token===anexoConsultaId&&ss===anexoSS();
   try{
    let items=[],total=null;const limite=Date.now()+90000;
    for(let page=0;page<8;page++){
     if(!atual())return;
     const start=await fetch(apiPrefix+'/siscom-gateway/tramitacao',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'tram_anexos',params:{ss,origem:'dados',page}}),cache:'no-store',signal:AbortSignal.timeout(15000)});
     const sj=await start.json().catch(()=>({}));if(!start.ok||!sj.id)throw Error(sj.error||'Falha ao iniciar consulta (HTTP '+start.status+')');
     let result=null;
     while(Date.now()<limite){
      if(!atual())return;
      const qr=await fetch(apiPrefix+'/siscom-gateway/jobs/'+encodeURIComponent(sj.id),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)});
      const q=await qr.json().catch(()=>({}));if(!qr.ok)throw Error(q.error||'Falha ao consultar worker');
      if(q.status==='erro')throw Error(q.error_message||'Consulta recusada pelo SISCOM');
      if(q.status==='concluido'){result=q.result;break;}
      await new Promise(resolve=>setTimeout(resolve,600));
     }
     if(!atual())return;
     if(!result)throw Error('Tempo excedido na consulta oficial');
     const p=validarPaginaAnexos(result);
     if(total!==null&&p.total!==total)throw Error('A lista foi alterada durante a consulta. Atualize novamente.');
     total=p.total;
     if(page>0&&p.items.some(a=>a.id!=null&&items.some(b=>b.id!=null&&String(a.id)===String(b.id))))throw Error('Paginacao oficial retornou registros repetidos.');
     items.push(...p.items);
     if(items.length===total)break;
     if(!p.items.length||items.length>total)throw Error('Lista oficial incompleta.');
    }
    if(!atual())return;
    anexoTabela(items,total);
    const original=items.some(a=>relatorioOriginal(a,ss));
    const completa=items.length===total;
    anexoConsultadoSS=ss;anexoUltimaConsulta=Date.now();
    anexoBtn.disabled=!completa||original||anexoBloqueadas.has(ss)||anexoEnviandoSS===ss;
    anexoInfo.className='sbV4AnexoInfo '+(anexoBtn.disabled?'warning':'ok');
    anexoInfo.textContent=total+' anexo(s) no SISCOM. '+(original?'Relatorio original ja localizado; novo envio bloqueado.':!completa?'Lista parcial; envio bloqueado.':anexoBloqueadas.has(ss)?'Resultado anterior incerto; confira no SISCOM antes de qualquer reenvio.':'Consulta oficial concluida.');
    if(id('sbAnexoStatus'))id('sbAnexoStatus').textContent=anexoInfo.textContent;
   }catch(e){if(atual())anexoErro(e.message);}
   finally{if(token===anexoConsultaId){anexoOcupado=false;anexoRefresh.disabled=false;}}
  }
  anexoRefresh.addEventListener('click',consultarAnexos);
  // Protege tambem o botao original do rodape, sem alterar permissoes de escrita.
  if(anexoFooter)anexoFooter.addEventListener('click',e=>{
   if(anexoBtn.disabled||anexoConsultadoSS!==anexoSS()||Date.now()-anexoUltimaConsulta>=30000){e.preventDefault();e.stopImmediatePropagation();activate('anexos');}
  },true);
  const andamento=id('anexoAndamento');
  if(andamento){let ultimo='';new MutationObserver(()=>{
   const texto=andamento.textContent.trim();if(texto===ultimo)return;ultimo=texto;
   const ss=anexoSS();if(!ss||ss!==anexoConsultadoSS)return;
   if(/Gerando PDF|Aguardando confirma/i.test(texto)){anexoEnviandoSS=ss;anexoBtn.disabled=true;return;}
   if(/SISCOM:\s*(?:CONFIRMADO|JA_EXISTE|INCERTO)/i.test(texto)||/Resultado incerto|Envio sem confirm|Anexo n.o confirmado|N.O reenvie/i.test(texto)){
    if(!/SISCOM:\s*(?:CONFIRMADO|JA_EXISTE)/i.test(texto))anexoBloqueadas.add(ss);
    anexoEnviandoSS='';anexoBtn.disabled=true;consultarAnexos();
   }
  }).observe(andamento,{childList:true,characterData:true,subtree:true});}
  // Conferencia apenas local: nao altera quantidades ja gravadas na API.
  const reviewBox=node('section','sbV3Review');
  reviewBox.style.cssText='margin-top:16px;padding:14px;border:1px solid #cbd5e1;border-radius:8px';
  const reviewTitle=node('h4','sbV3Subheading','Conferência dos materiais lançados');
  const reviewHelp=node('p','sbV3Note','Selecione os materiais realmente utilizados. Ajustes de quantidade aqui servem somente ao resumo; não alteram itens já gravados. Materiais reaproveitados ficam fora do resumo.');
  const reviewList=node('div','sbV3ReviewList');
  const reviewConfirmLabel=node('label','sbV3Field');reviewConfirmLabel.style.cssText='display:flex;align-items:center;gap:8px;margin:12px 0';
  const reviewConfirm=node('input');reviewConfirm.type='checkbox';
  reviewConfirmLabel.append(reviewConfirm,node('span','','Conferi os materiais, quantidades e unidades acima.'));
  const reviewPreview=node('textarea','sbV3ReviewPreview');reviewPreview.readOnly=true;reviewPreview.rows=4;reviewPreview.placeholder='Prévia do resumo para as observações da baixa';reviewPreview.style.cssText='width:100%;box-sizing:border-box;margin:8px 0';
  const reviewAdd=node('button','btn primary','Adicionar resumo às observações da baixa');reviewAdd.type='button';
  const reviewStatus=node('p','sbV3MatStatus');reviewStatus.setAttribute('role','status');
  reviewBox.append(reviewTitle,reviewHelp,reviewList,reviewConfirmLabel,reviewPreview,reviewAdd,reviewStatus);
  material.append(reviewBox);
  let reviewRows=[],reviewSS='',reviewLoaded=false;
  const reviewMsg=(msg,err=false)=>{reviewStatus.textContent=msg;reviewStatus.classList.toggle('error',err);};
  const fmtQty=v=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:4});
  const reviewName=r=>String(r.material_nome||r.nome||r.material||'').trim();
  function reviewReset(ss){reviewSS=ss;reviewRows=[];reviewLoaded=false;reviewConfirm.checked=false;reviewPreview.value='';reviewList.replaceChildren();reviewMsg('Consulte os itens lançados para iniciar a conferência.');}
  function reviewText(){
   if(!reviewLoaded||reviewSS!==ssAtual())return '';
   const itens=reviewRows.filter(r=>r.usar&&!r.reaproveitado&&Number.isFinite(Number(r.qtd))&&Number(r.qtd)>0&&r.nome&&r.unidade);
   return itens.length?'Materiais utilizados: '+itens.map(r=>fmtQty(r.qtd)+' '+r.unidade+' '+r.nome).join('; ')+'.':'';
  }
  function reviewUpdate(){reviewConfirm.checked=false;reviewPreview.value=reviewText();}
  function reviewRender(rows){
   reviewList.replaceChildren();reviewConfirm.checked=false;
   reviewRows=rows.map(r=>({nome:reviewName(r),unidade:String(r.unidade||'').trim(),qtd:String(r.quantidade??''),usar:false,reaproveitado:false}));
   reviewLoaded=true;
   if(!reviewRows.length){reviewList.append(node('p','sbV3Empty','Nenhum material gravado encontrado para conferência.'));reviewUpdate();return;}
   const table=node('table','sbV3Table');table.style.width='100%';const head=node('thead'),tr=node('tr');
   for(const h of ['Usar','Material','UN','Qtd. conferida','Reaproveitado'])tr.append(node('th','',h));head.append(tr);table.append(head);
   const body=node('tbody');
   reviewRows.forEach(r=>{
    const line=node('tr');const cell=()=>{const td=node('td');line.append(td);return td;};
    const use=node('input');use.type='checkbox';use.addEventListener('change',()=>{r.usar=use.checked;reviewUpdate();});cell().append(use);
    cell().textContent=r.nome||'(sem descrição)';cell().textContent=r.unidade||'(sem unidade)';
    const qty=node('input');qty.type='number';qty.min='0.0001';qty.step='any';qty.value=r.qtd;qty.style.width='95px';qty.addEventListener('input',()=>{r.qtd=qty.value;reviewUpdate();});cell().append(qty);
    const reused=node('input');reused.type='checkbox';reused.addEventListener('change',()=>{r.reaproveitado=reused.checked;reviewUpdate();});cell().append(reused);
    body.append(line);
   });table.append(body);reviewList.append(table);reviewUpdate();
   reviewMsg('Marque os itens utilizados e confirme as quantidades antes de adicionar o resumo.');
  }
  reviewAdd.onclick=()=>{
   const ss=ssAtual(),obs=id('sbObservacoes');
   if(!reviewLoaded||reviewSS!==ss||!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss))return reviewMsg('Consulte os materiais da SS atual antes de continuar.',true);
   if(!reviewConfirm.checked)return reviewMsg('Confirme a conferência dos materiais.',true);
   if(reviewRows.some(r=>r.usar&&!r.reaproveitado&&(!r.nome||!r.unidade||!Number.isFinite(Number(r.qtd))||Number(r.qtd)<=0)))return reviewMsg('Corrija a descrição, unidade ou quantidade dos itens selecionados.',true);
   const resumo=reviewText();if(!resumo)return reviewMsg('Selecione ao menos um material utilizado, não reaproveitado.',true);
   if(!obs)return reviewMsg('Campo de observações da baixa não encontrado.',true);
   const marcador='[Materiais SS '+ss+']';
   const atual=String(obs.value||'');
   const rx=/\[Materiais SS ([^\]]+)\][\s\S]*?\[\/Materiais SS\]/g;
   const blocos=[...atual.matchAll(rx)];
   if(blocos.some(m=>m[1]!==ss))return reviewMsg('As observações contêm materiais de outra SS. Confira antes de continuar.',true);
   const bloco=marcador+'\n'+resumo+'\n[/Materiais SS]';
   const restante=atual.replace(rx,'').trim();
   const novo=(restante?restante+'\n':'')+bloco;
   if(novo.length>Number(obs.maxLength||500))return reviewMsg('Resumo excede o limite de '+obs.maxLength+' caracteres. Reduza o texto ou os itens antes de adicionar; nada foi alterado.',true);
   obs.value=novo;obs.dispatchEvent(new Event('input',{bubbles:true}));
   reviewMsg('Resumo adicionado às observações. Confira na aba Dados da baixa antes de confirmar.');
  };
  // Sugestoes do texto uMov ja exibido na tela. Nao grava nem converte unidades.
  const umovBox=node('section','sbV3Umov');umovBox.style.cssText='margin:12px 0;padding:12px;border:1px solid #b6d2ed;border-radius:8px;background:#f5faff';
  const umovTitle=node('h4','sbV3Subheading','Materiais informados pela equipe (uMov)');
  const umovHelp=node('p','sbV3Note','Leitura do campo Materiais lançados do retorno da equipe. Sugestões não são itens gravados. Confira código, unidade e quantidade no catálogo antes de adicionar.');
  const umovOriginal=node('div','sbV3Note');umovOriginal.style.cssText='white-space:pre-wrap;margin:8px 0';
  const umovList=node('div');const umovBtn=node('button','btn','↻ Ler materiais do retorno uMov');umovBtn.type='button';
  const umovMsg=node('p','sbV3MatStatus');umovMsg.setAttribute('role','status');
  umovBox.append(umovTitle,umovHelp,umovBtn,umovOriginal,umovList,umovMsg);
  material.insertBefore(umovBox,materialHead);
  const normUmov=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  const umovSource=()=>{
   const area=id('sbResumoSS')?.closest('.sbShell')||root;
   const title=[...area.querySelectorAll('dt,th,td,div,span,strong,b')].find(e=>e.children.length===0&&/^materiais lancados\s*:?$/i.test(normUmov(e.textContent)));
   if(!title)return '';
   const parent=title.closest('tr,dl,.sbSummaryRow,.sbReturnRow')||title.parentElement;
   if(!parent)return '';
   let value='';
   if(title.tagName==='DT')value=title.nextElementSibling?.textContent||'';
   else if(title.tagName==='TH'||title.tagName==='TD')value=title.nextElementSibling?.textContent||'';
   else {
    const siblings=[...parent.children].filter(e=>e!==title);
    value=siblings.map(e=>e.textContent||'').join(' ').trim();
    if(!value&&parent.nextElementSibling)value=parent.nextElementSibling.textContent||'';
   }
   return value.trim();
  };
  function parseUmov(raw){
   // Nao inferir quantidade sem numero; manter textos nao reconhecidos para revisao.
   const segments=String(raw||'').replace(/\s+([,;])\s*/g,'$1 ').split(/\s*[;,\n]+\s*|\s+\+\s+/).map(x=>x.trim()).filter(Boolean);
   const out=[];
   for(const seg of segments){
    const match=seg.match(/^(\d+(?:[.,]\d+)?)\s*(cm|mm|m|metros?|un(?:idades?)?|p[cç]s?|pe[cç]as?|kg|l|litros?)?\s+(?:de\s+)?(.+)$/i);
    if(match){let unit=match[2]||'UN';unit=/^(?:un|p[cç]s?|pe[cç]as?)/i.test(unit)?'UN':unit.toLowerCase();out.push({texto:seg,quantidade:Number(match[1].replace(',','.')),unidade:unit,descricao:match[3].trim(),valido:true});}
    else out.push({texto:seg,quantidade:null,unidade:'',descricao:seg,valido:false});
   }
   return out;
  }
     // CGM_UMOV_MATERIAIS_HISTORICO_V2
   async function suggestUmov(){
    const ss=ssAtual();
    umovList.replaceChildren();
    umovOriginal.textContent='';

    if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){
     umovMsg.textContent='Selecione uma SS válida.';
     return;
    }

    umovMsg.textContent='Consultando materiais no uMov...';

    const fontes=[];
    const textoLocal=umovSource();

    if(textoLocal){
     fontes.push({
      ss,
      relatorio_id:null,
      data_execucao:null,
      materiais:textoLocal,
      origem:'Retorno exibido na tela'
     });
    }

    let erroConsulta='';

    try{
     const resposta=await api('/umov/materiais?ss='+encodeURIComponent(ss));

     for(const item of resposta.materiais||[]){
      if(!item.materiais)continue;

      const duplicado=fontes.some(f=>
       f.ss===item.numero_ss &&
       normUmov(f.materiais)===normUmov(item.materiais)
      );

      if(!duplicado){
       fontes.push({
        ss:item.numero_ss,
        relatorio_id:item.relatorio_id,
        data_execucao:item.data_execucao,
        materiais:item.materiais,
        origem:'Relatório uMov'
       });
      }
     }
    }catch(e){
     erroConsulta=e.message;
    }

    if(ssAtual()!==ss){
     umovList.replaceChildren();
     umovMsg.textContent='A SS mudou. Consulte novamente.';
     return;
    }

    if(!fontes.length){
     umovOriginal.textContent='Nenhum material localizado nas fontes consultadas.';
     umovMsg.textContent=erroConsulta?
      'Falha na consulta PostgreSQL: '+erroConsulta:
      'Nenhum material encontrado. Nada foi lançado automaticamente.';
     return;
    }

    umovOriginal.textContent='Confira a sequência de origem e o texto original antes de utilizar.';

    let total=0;

    for(const fonte of fontes){
     const bloco=node('div','sbV3UmovFonte');
     bloco.style.cssText='margin:10px 0;padding:10px;border:1px solid #d5e3ef;border-radius:7px;background:#fff';

     const titulo=node('strong','',
      fonte.ss+(fonte.ss===ss?' — SS atual':' — Sequência anterior')
     );
     bloco.append(titulo);

     const detalhes=node('p','sbV3Note');
     detalhes.textContent=[
      fonte.origem,
      fonte.relatorio_id?'Relatório '+fonte.relatorio_id:'',
      fonte.data_execucao?'Execução: '+new Date(fonte.data_execucao).toLocaleString('pt-BR'):''
     ].filter(Boolean).join(' | ');
     bloco.append(detalhes);

     const original=node('p','sbV3Note','Texto original: '+fonte.materiais);
     original.style.whiteSpace='pre-wrap';
     bloco.append(original);

     const sugestoes=parseUmov(fonte.materiais);

     if(sugestoes.length){
      const tabela=node('table','sbV3Table');
      const cabecalho=node('thead'),trHead=node('tr');

      for(const nome of ['Material','Quantidade','UN','Catálogo','Ação']){
       trHead.append(node('th','',nome));
      }

      cabecalho.append(trHead);
      tabela.append(cabecalho);

      const corpo=node('tbody');

      for(const item of sugestoes){
       total++;

       const tr=node('tr');
       const cell=valor=>{
        const td=node('td');
        td.textContent=valor;
        tr.append(td);
        return td;
       };

       cell(item.descricao);
       cell(item.quantidade==null?'Revisar':String(item.quantidade));
       cell(item.unidade||'Revisar');

       const encontrados=materials.filter(m=>
        normUmov(m.nome)===normUmov(item.descricao)
       );

       const catalogo=encontrados.length===1?encontrados[0]:null;
       cell(catalogo?String(catalogo.nome):'Selecionar manualmente');

       const td=cell('');
       const botao=node('button','btn sbV3Small','Usar no formulário');
       botao.type='button';

       botao.onclick=()=>{
        if(ssAtual()!==ss){
         umovMsg.textContent='A SS mudou. Consulte novamente.';
         return;
        }

        matName.value=catalogo?String(catalogo.nome):item.descricao;
        matUnit.value=catalogo?
         String(catalogo.unidade||item.unidade):item.unidade;
        matQty.value=item.quantidade!=null&&item.quantidade>0?
         String(item.quantidade):'';
        matValue.value='';

        umovMsg.textContent='Sugestão da SS '+fonte.ss+
         ' copiada. Confira material, unidade, quantidade e valor antes de adicionar.';

        matName.focus();
       };

       td.append(botao);
       corpo.append(tr);
      }

      tabela.append(corpo);
      bloco.append(tabela);
     }

     umovList.append(bloco);
    }

    umovMsg.textContent=total+' sugestão(ões) em '+
     fontes.length+' fonte(s). Nenhum item foi salvo automaticamente.'+
     (erroConsulta?' Atenção: consulta PostgreSQL falhou.':'');
   }

   umovBtn.onclick=()=>suggestUmov().catch(e=>{
    umovMsg.textContent='Falha ao consultar materiais: '+e.message;
   });
  let materials=[],loaded=false,currentSS='',draft=[],loading=false;
  const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const matMessage=(msg,err=false)=>{matStatus.textContent=msg;matStatus.classList.toggle('error',err);};
  async function api(url,opts){const r=await fetch(apiPrefix+url,{cache:'no-store',...opts});let data;try{data=await r.json();}catch{throw Error('Resposta inválida do servidor (HTTP '+r.status+').');}if(!r.ok||data.ok===false)throw Error(data.error||data.message||'Erro HTTP '+r.status);return data;}
  const ssAtual=()=>String(id('sbSS')?.value||'').trim();
  function row(cells,action){const tr=node('tr');for(const c of cells){const td=node('td');td.textContent=String(c??'');tr.append(td);}if(action){const td=node('td');td.append(action);tr.append(td);}return tr;}
  function renderTable(rows,pending=false){matTable.replaceChildren();if(!rows.length){matTable.append(node('p','sbV3Empty',pending?'Nenhum material na lista para salvar.':'Nenhum item lançado nesta SS.'));return;}
   const table=node('table','sbV3Table'),thead=node('thead'),tr=node('tr');for(const c of ['Material','UN','Quantidade','Valor total','Ação'])tr.append(node('th','',c));thead.append(tr);table.append(thead);const body=node('tbody');
   rows.forEach((r,i)=>{const action=node('button','btn sbV3Small',pending?'Remover':'Excluir');action.type='button';
    if(pending){action.onclick=()=>{draft.splice(i,1);matPending.textContent='Ver lista para salvar ('+draft.length+')';renderTable(draft,true);};}
    else{action.onclick=async()=>{const idValue=r.id??r.item_id;if(idValue==null||!window.confirm('Excluir este item já lançado da SS '+currentSS+'?'))return;action.disabled=true;try{await api('/itens/'+encodeURIComponent(idValue),{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({ss:currentSS})});await refreshItems();matMessage('Item excluído.');}catch(e){matMessage(e.message,true);}finally{action.disabled=false;}};}
    body.append(row([r.material_nome||r.nome||r.material||'',r.unidade||'',r.quantidade??'',money(r.valor_total??r.valor??0)],action));});table.append(body);matTable.append(table);
  }
  async function refreshItems(){const ss=ssAtual();if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss))throw Error('Selecione uma SS válida antes de consultar materiais.');reviewLoaded=false;reviewConfirm.checked=false;const r=await api('/itens?ss='+encodeURIComponent(ss));if(ss!==ssAtual())return;const rows=Array.isArray(r.rows)?r.rows:[];renderTable(rows);reviewSS=ss;reviewRender(rows);matMessage('Itens gravados consultados para a SS '+ss+'.');}
  async function loadMaterials(){const ss=ssAtual();if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){matMessage('Selecione uma SS para carregar os materiais.',true);return;}
   if(currentSS!==ss){if(draft.length)matMessage('Atenção: lista não salva da SS anterior descartada ao trocar a SS.',true);draft=[];currentSS=ss;reviewReset(ss);matPending.textContent='Ver lista para salvar (0)';}
   if(loading)return;loading=true;matRefresh.disabled=true;
   try{if(!loaded){const r=await api('/materiais');materials=Array.isArray(r.rows)?r.rows:[];catalog.replaceChildren();for(const m of materials){const option=node('option');option.value=String(m.nome||'');catalog.append(option);}loaded=true;}await refreshItems();}
   finally{loading=false;matRefresh.disabled=false;}
  }
  const selectedMat=()=>materials.find(m=>String(m.nome||'').trim().toLocaleLowerCase('pt-BR')===matName.value.trim().toLocaleLowerCase('pt-BR'));
  const calc=()=>{const m=selectedMat();if(!m)return;matUnit.value=m.unidade||'UN';const q=Number(matQty.value||0);if(Number.isFinite(q)&&q>0&&Number.isFinite(Number(m.valor_unitario)))matValue.value=(q*Number(m.valor_unitario)).toFixed(2);};
  matName.addEventListener('change',calc);matQty.addEventListener('input',calc);
  matRefresh.onclick=()=>loadMaterials().catch(e=>matMessage(e.message,true));
  matPending.onclick=()=>{if(ssAtual()!==currentSS){matMessage('A SS foi alterada. Consulte os itens novamente.',true);return;}renderTable(draft,true);};
  matAdd.onclick=()=>{if(ssAtual()!==currentSS){matMessage('Consulte os materiais desta SS antes de adicionar.',true);return;}
   const m=selectedMat(),quantity=Number(matQty.value),value=matValue.value.trim();if(!m)return matMessage('Selecione um material existente no catálogo.',true);
   if(!matUnit.value.trim()||!Number.isFinite(quantity)||quantity<=0)return matMessage('Informe unidade e quantidade válida.',true);
   if(value!==''&&(!Number.isFinite(Number(value))||Number(value)<0))return matMessage('Informe um valor total válido.',true);
   draft.push({material:m.id,nome:m.nome,unidade:matUnit.value.trim(),quantidade:quantity,valor_total:value});matPending.textContent='Ver lista para salvar ('+draft.length+')';
   matName.value='';matUnit.value='';matQty.value='1';matValue.value='';renderTable(draft,true);matMessage('Material adicionado à lista. Ainda não foi gravado.');};
  matSave.onclick=async()=>{if(!draft.length)return matMessage('Adicione materiais à lista antes de salvar.',true);
   const ss=ssAtual();if(ss!==currentSS)return matMessage('SS diferente da lista pendente. Atualize os materiais.',true);
   if(!window.confirm('Gravar '+draft.length+' material(is) na SS '+ss+'? Confira os dados antes de confirmar.'))return;
   matSave.disabled=true;matMessage('Gravando materiais. Aguarde sem reenviar...');
   try{const response=await fetch(apiPrefix+'/itens/lote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ss,itens:draft}),cache:'no-store'});
    const r=await response.json();if(!Array.isArray(r.resultados))throw Error(r.error||'Não foi possível confirmar os itens gravados.');
    const confirmed=new Set((r.resultados||[]).filter(x=>x.ok).map(x=>x.index));draft=draft.filter((_,i)=>!confirmed.has(i));matPending.textContent='Ver lista para salvar ('+draft.length+')';
    if(draft.length){renderTable(draft,true);matMessage((r.gravados||0)+' itens confirmados. '+((r.resultados||[]).find(x=>!x.ok)?.error||r.error||'Confira os itens já lançados antes de reenviar.'),true);}
    else{await refreshItems();matMessage('Materiais gravados. Confira os itens na seção de conferência antes de gerar o resumo.');}
   }catch(e){matMessage('Resultado não confirmado: '+e.message+'. Consulte os itens já lançados antes de reenviar.',true);}
   finally{matSave.disabled=false;}
  };
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
