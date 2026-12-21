(() => {
 'use strict';

 const API = 'https://api.saniflow.app/api/saniflow-auth';

 function json(response) {
  return response.json().catch(() => ({}));
 }

 function liberarSistema(screen) {
  document.body.classList.add('saniflow-auth-ready');
  screen.hidden = true;
 }

 function prepararSiscomManual() {
  document.addEventListener('click', event => {
   const modal = document.getElementById('siscomLoginModal');

   if (event.isTrusted && event.target.closest('#siscomLoginTop')) {
    document.documentElement.classList.add('saniflow-siscom-manual');
    if (modal) {
     modal.hidden = false;
     modal.classList.add('open');
    }
   }

   if (event.target.closest('#siscomLoginCancel')) {
    document.documentElement.classList.remove('saniflow-siscom-manual');
    if (modal) {
     modal.hidden = true;
     modal.classList.remove('open');
    }
   }
  }, true);
 }

 function criarTela() {
  const screen = document.createElement('section');
  screen.id = 'saniflowAuthScreen';
  screen.innerHTML =
   '<form id="saniflowAuthForm" novalidate>' +
    '<h1>Entrar no Saniflow</h1>' +
    '<p>Use suas credenciais Saniflow para acessar o sistema.</p>' +
    '<label for="saniflowAuthLogin">Usuário Saniflow</label>' +
    '<input id="saniflowAuthLogin" autocomplete="username" maxlength="120" required>' +
    '<label for="saniflowAuthPassword">Senha Saniflow</label>' +
    '<input id="saniflowAuthPassword" type="password" autocomplete="current-password" maxlength="1024" required>' +
    '<div id="saniflowAuthFeedback" role="alert"></div>' +
    '<button id="saniflowAuthSubmit" type="submit">Entrar no Saniflow</button>' +
   '</form>';

  document.body.appendChild(screen);

  const form = screen.querySelector('#saniflowAuthForm');
  const login = screen.querySelector('#saniflowAuthLogin');
  const senha = screen.querySelector('#saniflowAuthPassword');
  const feedback = screen.querySelector('#saniflowAuthFeedback');
  const submit = screen.querySelector('#saniflowAuthSubmit');

  form.addEventListener('submit', async event => {
   event.preventDefault();

   const usuario = login.value.trim();
   const password = senha.value;

   feedback.textContent = '';
   if (!usuario || !password) {
    feedback.textContent = 'Informe usuário e senha do Saniflow.';
    return;
   }

   submit.disabled = true;

   try {
    const response = await fetch(API + '/login', {
     method: 'POST',
     headers: {'Content-Type': 'application/json'},
     credentials: 'include',
     cache: 'no-store',
     body: JSON.stringify({login: usuario, senha: password})
    });

    const body = await json(response);
    senha.value = '';

    if (!response.ok || !body.ok) {
     throw new Error(body.error || 'Não foi possível entrar no Saniflow.');
    }

    liberarSistema(screen);
   } catch (error) {
    feedback.textContent = error.message || 'Falha ao acessar o Saniflow.';
   } finally {
    submit.disabled = false;
   }
  });

  return screen;
 }

 async function iniciar() {
  prepararSiscomManual();

  const legacy = document.getElementById('siscomLoginModal');
  if (legacy) {
   legacy.hidden = true;
   legacy.classList.remove('open');
  }

  const screen = criarTela();

  try {
   const response = await fetch(API + '/me', {
    credentials: 'include',
    cache: 'no-store'
   });
   const body = await json(response);

   if (response.ok && body.ok && body.authenticated) {
    liberarSistema(screen);
    return;
   }
  } catch (_) {
   // A tela de login exibirá o erro somente se o usuário tentar entrar.
  }

  loginFocus();
 }

 function loginFocus() {
  document.getElementById('saniflowAuthLogin')?.focus();
 }

 if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar, {once: true});
 } else {
  iniciar();
 }
})();