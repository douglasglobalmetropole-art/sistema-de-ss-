(() => {
 'use strict';

 let etapa = null;
 let preparando = false;
 let siscomSolicitado = false;

 function ui() {
  const modal = document.getElementById('siscomLoginModal');
  const form = document.getElementById('siscomLoginForm');
  const title = document.getElementById('siscomLoginTitle');
  const user = document.getElementById('siscomLoginUser');
  const password = document.getElementById('siscomLoginPassword');
  const submit = document.getElementById('siscomLoginSubmit');
  const feedback = document.getElementById('siscomLoginFeedback');
  const userLabel = document.querySelector('label[for="siscomLoginUser"]');
  const passwordLabel = document.querySelector('label[for="siscomLoginPassword"]');
  const hint = title && title.nextElementSibling;

  if (!modal || !form || !title || !user || !password || !submit ||
      !feedback || !userLabel || !passwordLabel || !hint) return null;

  return {modal, form, title, user, password, submit, feedback, userLabel, passwordLabel, hint};
 }

 function mostrarEtapa(next) {
  const view = ui();
  if (!view) return;

  etapa = next;
  const siscom = etapa === 'siscom';

  view.title.textContent = siscom ? 'Login individual SISCOM' : 'Entrar no Saniflow';
  view.hint.textContent = siscom
   ? 'Utilize seu usuário e senha do SISCOM. A senha é criptografada antes de seguir para o worker Windows. Nenhuma SS será alterada pelo login.'
   : 'Entre com suas credenciais Saniflow. Depois, confirme sua identidade no SISCOM.';
  view.userLabel.textContent = siscom ? 'Usuário SISCOM' : 'Usuário Saniflow';
  view.passwordLabel.textContent = siscom ? 'Senha SISCOM' : 'Senha Saniflow';
  view.user.placeholder = siscom ? 'usuario.cgm' : 'usuario';
  view.submit.textContent = siscom ? 'Entrar no SISCOM' : 'Entrar no Saniflow';
 }

 function sinalizarSiscomDesconectado() {
  const button = document.getElementById('siscomLoginTop');
  if (button) {
   button.disabled = false;
   button.textContent = 'Conectar SISCOM';
  }
 }

 async function prepararModal() {
  const view = ui();
  if (!view || !view.modal.classList.contains('open') || preparando) return;

  preparando = true;
  mostrarEtapa('saniflow');
  view.feedback.textContent = '';
  view.user.value = '';
  view.password.value = '';

  try {
   const response = await fetch('/api/saniflow-auth/me', {
    credentials: 'same-origin',
    cache: 'no-store'
   });
   const body = await response.json().catch(() => null);

   if (response.ok && body && body.authenticated) {
    if (siscomSolicitado) {
     mostrarEtapa('siscom');
    } else {
     view.modal.classList.remove('open');
     sinalizarSiscomDesconectado();
    }
   }
  } catch {
   mostrarEtapa('saniflow');
  } finally {
   preparando = false;
   if (view.modal.classList.contains('open')) view.user.focus();
  }
 }

 async function entrarSaniflow(event) {
  if (etapa !== 'saniflow') return;

  event.preventDefault();
  event.stopImmediatePropagation();

  const view = ui();
  if (!view) return;

  const login = view.user.value.trim();
  const senha = view.password.value;
  view.feedback.style.color = '#b4252a';
  view.feedback.textContent = '';

  if (!login || !senha) {
   view.feedback.textContent = 'Informe usuário e senha do Saniflow.';
   return;
  }

  view.submit.disabled = true;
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

   window.cgmSaniflowLoginOk = true;
   window.cgmSiscomLoginOk = false;
   siscomSolicitado = false;
   view.user.value = '';
   view.password.value = '';
   view.modal.classList.remove('open');
   sinalizarSiscomDesconectado();
  } catch (error) {
   view.feedback.style.color = '#b4252a';
   view.feedback.textContent = error.message || 'Falha ao entrar no Saniflow.';
  } finally {
   view.submit.disabled = false;
  }
 }

 function iniciar() {
  const view = ui();
  if (!view) return;

  new MutationObserver(() => {
   if (view.modal.classList.contains('open')) void prepararModal();
  }).observe(view.modal, {attributes: true, attributeFilter: ['class']});

  document.addEventListener('click', event => {
   if (event.target.closest('#siscomLoginTop')) {
    siscomSolicitado = true;
    setTimeout(() => void prepararModal(), 0);
   }
   if (event.target.closest('#siscomLoginCancel')) {
    siscomSolicitado = false;
   }
  }, true);

  document.addEventListener('submit', event => {
   if (event.target && event.target.id === 'siscomLoginForm') {
    void entrarSaniflow(event);
   }
  }, true);

  if (view.modal.classList.contains('open')) void prepararModal();
 }

 function iniciarQuandoDisponivel(tentativa = 0) {
  if (!ui()) {
   if (tentativa < 200) {
    setTimeout(() => iniciarQuandoDisponivel(tentativa + 1), 25);
   }
   return;
  }
  iniciar();
 }

 if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => iniciarQuandoDisponivel(), {once: true});
 } else {
  iniciarQuandoDisponivel();
 }
})();
