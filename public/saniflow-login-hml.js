(() => {
 'use strict';

 let sessaoSaniflow = false;
 let siscomSolicitado = false;

 function legacyModal() {
  return document.getElementById('siscomLoginModal');
 }

 function fecharSiscom() {
 const modal = legacyModal();
 if (modal) {
  modal.classList.remove('open');
  modal.hidden = true;
 }
}

 function botaoSiscom() {
  return document.getElementById('siscomLoginTop');
 }

 function atualizarBotaoSiscom() {
  const button = botaoSiscom();
  if (!button || !sessaoSaniflow) return;
  button.disabled = false;
  button.textContent = 'Conectar SISCOM';
 }

 function gate() {
  return document.getElementById('saniflowAccessGate');
 }

 function mostrarGate(mensagem = '') {
  const modal = gate();
  if (!modal) return;
  modal.hidden = false;
  const feedback = document.getElementById('saniflowAccessFeedback');
  feedback.textContent = mensagem;
  document.getElementById('saniflowAccessLogin').focus();
 }

 function esconderGate() {
  const modal = gate();
  if (modal) modal.hidden = true;
 }

 function criarGate() {
  if (gate()) return;

  const style = document.createElement('style');
  style.textContent =
   '#saniflowAccessGate{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:#0d416b}' +
   '#saniflowAccessGate[hidden]{display:none!important}' +
   '#saniflowAccessBox{width:min(420px,calc(100vw - 32px));box-sizing:border-box;background:#fff;border-radius:8px;padding:26px;color:#10243b;box-shadow:0 16px 48px rgba(0,0,0,.25)}' +
   '#saniflowAccessBox h2{margin:0 0 10px;font-size:21px}' +
   '#saniflowAccessBox p{margin:0 0 18px;font-size:13px;line-height:1.55;color:#31516f}' +
   '#saniflowAccessBox label{display:block;margin:12px 0 5px;font-weight:700;font-size:13px}' +
   '#saniflowAccessBox input{width:100%;box-sizing:border-box;padding:11px;border:1px solid #aac7e6;border-radius:6px;font:inherit}' +
   '#saniflowAccessFeedback{min-height:18px;margin-top:12px;color:#b4252a;font-size:13px}' +
   '#saniflowAccessSubmit{float:right;margin-top:12px;padding:11px 17px;border:0;border-radius:4px;background:#0e4d84;color:#fff;font-weight:700;cursor:pointer}';
  document.head.appendChild(style);

  const modal = document.createElement('div');
  modal.id = 'saniflowAccessGate';
  modal.innerHTML =
   '<form id="saniflowAccessForm" id="saniflowAccessForm">' +
   '<div id="saniflowAccessBox">' +
   '<h2>Entrar no Saniflow</h2>' +
   '<p>Use suas credenciais Saniflow para acessar o sistema. A conexão com o SISCOM é opcional e será feita somente quando necessária.</p>' +
   '<label for="saniflowAccessLogin">Usuário Saniflow</label>' +
   '<input id="saniflowAccessLogin" name="login" autocomplete="username" required maxlength="120">' +
   '<label for="saniflowAccessPassword">Senha Saniflow</label>' +
   '<input id="saniflowAccessPassword" name="senha" type="password" autocomplete="current-password" required maxlength="1024">' +
   '<div id="saniflowAccessFeedback" aria-live="polite"></div>' +
   '<button id="saniflowAccessSubmit" type="submit">Entrar no Saniflow</button>' +
   '<div style="clear:both"></div>' +
   '</div></form>';

  document.body.appendChild(modal);

  modal.querySelector('#saniflowAccessForm').addEventListener('submit', async event => {
   event.preventDefault();

   const login = document.getElementById('saniflowAccessLogin').value.trim();
   const senha = document.getElementById('saniflowAccessPassword').value;
   const feedback = document.getElementById('saniflowAccessFeedback');
   const submit = document.getElementById('saniflowAccessSubmit');

   feedback.textContent = '';
   if (!login || !senha) {
    feedback.textContent = 'Informe usuário e senha do Saniflow.';
    return;
   }

   submit.disabled = true;
   try {
    const response = await fetch('/api/saniflow-auth/login', {
     method: 'POST',
     headers: {'Content-Type': 'application/json'},
     credentials: 'same-origin',
     cache: 'no-store',
     body: JSON.stringify({login, senha})
    });
    const body = await response.json().catch(() => null);

    if (!response.ok || !body || !body.ok) {
     throw new Error((body && body.error) || 'Não foi possível entrar no Saniflow.');
    }

    sessaoSaniflow = true;
    window.cgmSaniflowLoginOk = true;
    window.cgmSiscomLoginOk = false;
    siscomSolicitado = false;
    document.getElementById('saniflowAccessPassword').value = '';
    fecharSiscom();
    atualizarBotaoSiscom();
    esconderGate();
   } catch (error) {
    feedback.textContent = error.message || 'Falha ao entrar no Saniflow.';
   } finally {
    submit.disabled = false;
   }
  });
 }

 async function verificarSessao() {
  try {
   const response = await fetch('/api/saniflow-auth/me', {
    credentials: 'same-origin',
    cache: 'no-store'
   });
   const body = await response.json().catch(() => null);
   sessaoSaniflow = !!(response.ok && body && body.authenticated);
  } catch {
   sessaoSaniflow = false;
  }

  if (sessaoSaniflow) {
   fecharSiscom();
   atualizarBotaoSiscom();
   esconderGate();
  } else {
   fecharSiscom();
   mostrarGate();
  }
 }

 function iniciar() {
  window.cgmSaniflowGateReady = true;
  criarGate();

  const modal = legacyModal();
 if (modal && !siscomSolicitado) {
  fecharSiscom();
 }
  if (modal) {
   new MutationObserver(() => {
    if (modal.classList.contains('open') && !siscomSolicitado) {
     fecharSiscom();
    }
   }).observe(modal, {attributes:true, attributeFilter:['class']});
  }

  document.addEventListener('click', event => {
   const button = event.target.closest('#siscomLoginTop');
   if (button) {
    if (event.isTrusted && sessaoSaniflow) {
     siscomSolicitado = true;
     return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    siscomSolicitado = false;
    fecharSiscom();
    if (!sessaoSaniflow) mostrarGate();
   }

   if (event.target.closest('#siscomLoginCancel')) {
    siscomSolicitado = false;
   }
  }, true);

 document.addEventListener('click', event => {
  const button = event.target.closest('#siscomLoginTop');
  if (button && event.isTrusted && sessaoSaniflow) {
   siscomSolicitado = true;
   const modal = legacyModal();
   if (modal) modal.hidden = false;
  }
 }, true);
 if (modal) {
  new MutationObserver(() => {
   if (!siscomSolicitado && (!modal.hidden || modal.classList.contains('open'))) {
    fecharSiscom();
   }
  }).observe(modal, {
   attributes: true,
   attributeFilter: ['class', 'hidden']
  });
 }
  void verificarSessao();
 }

 if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar, {once:true});
 } else {
  iniciar();
 }
})();
