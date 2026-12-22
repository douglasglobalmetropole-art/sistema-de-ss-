(() => {
 'use strict';

 const API = 'https://api.saniflow.app/api/saniflow-auth';
 let dados = null;
 let modal = null;
 let busca = '';

 function texto(valor) {
  return valor == null ? '' : String(valor);
 }

 async function consultarAdministracao() {
  const resposta = await fetch(API + '/admin/usuarios', {
   credentials: 'include',
   cache: 'no-store'
  });

  const corpo = await resposta.json().catch(() => ({}));

  if (!resposta.ok || !corpo.ok) {
   throw new Error(corpo.error || 'Acesso administrativo não disponível.');
  }

  return corpo;
 }

 function estilo() {
  if (document.getElementById('saniflowAdminHmlStyle')) return;

  const node = document.createElement('style');
  node.id = 'saniflowAdminHmlStyle';
  node.textContent =
   '#saniflowAdminModal{position:fixed;inset:0;z-index:2147483645;background:rgba(8,33,55,.58);display:grid;place-items:center;padding:18px;box-sizing:border-box}' +
   '#saniflowAdminModal[hidden]{display:none!important}' +
   '#saniflowAdminBox{width:min(1180px,100%);max-height:calc(100vh - 36px);overflow:auto;background:#fff;color:#10243b;border-radius:8px;padding:22px;box-shadow:0 18px 50px rgba(0,0,0,.3)}' +
   '#saniflowAdminHead{display:flex;gap:12px;align-items:center;justify-content:space-between;margin-bottom:16px}' +
   '#saniflowAdminHead h2{margin:0;font-size:21px}' +
   '#saniflowAdminSearch{width:min(380px,100%);padding:9px 11px;border:1px solid #aac7e6;border-radius:5px;font:inherit}' +
   '#saniflowAdminGrid{width:100%;border-collapse:collapse;font-size:13px}' +
   '#saniflowAdminGrid th,#saniflowAdminGrid td{padding:9px;border-bottom:1px solid #d9e4ee;text-align:left;vertical-align:top}' +
   '#saniflowAdminGrid th{background:#0d416b;color:#fff;position:sticky;top:0}' +
   '#saniflowAdminGrid tbody tr{cursor:pointer}' +
   '#saniflowAdminGrid tbody tr:hover{background:#eef6ff}' +
   '#saniflowAdminDetail{margin-top:16px;padding:14px;background:#f3f8fc;border:1px solid #cfe0ef;border-radius:6px;white-space:pre-wrap;font-size:13px;line-height:1.5}' +
   '#saniflowAdminEmpty{padding:22px;text-align:center;color:#31516f}' +
   '#saniflowAdminClose{padding:9px 14px;border:0;border-radius:4px;background:#0e4d84;color:#fff;font-weight:700;cursor:pointer}' +
   '#saniflowAdminTop{display:none}';
  document.head.appendChild(node);
 }

 function criarModal() {
  if (modal) return modal;

  modal = document.createElement('section');
  modal.id = 'saniflowAdminModal';
  modal.hidden = true;
  modal.innerHTML =
   '<div id="saniflowAdminBox" role="dialog" aria-modal="true" aria-labelledby="saniflowAdminTitle">' +
    '<div id="saniflowAdminHead">' +
     '<div><h2 id="saniflowAdminTitle">Administração Saniflow</h2><small id="saniflowAdminInfo"></small></div>' +
     '<button type="button" id="saniflowAdminClose">Fechar</button>' +
    '</div>' +
    '<input id="saniflowAdminSearch" placeholder="Pesquisar por nome, login ou SISCOM" autocomplete="off">' +
    '<div id="saniflowAdminTable"></div>' +
    '<div id="saniflowAdminDetail">Selecione um usuário para ver divisões e permissões.</div>' +
   '</div>';

  document.body.appendChild(modal);

  modal.querySelector('#saniflowAdminClose').addEventListener('click', () => {
   modal.hidden = true;
  });

  modal.addEventListener('click', event => {
   if (event.target === modal) modal.hidden = true;
  });

  modal.querySelector('#saniflowAdminSearch').addEventListener('input', event => {
   busca = event.target.value.trim().toLowerCase();
   renderizarTabela();
  });

  return modal;
 }

 function usuariosFiltrados() {
  const usuarios = Array.isArray(dados?.usuarios) ? dados.usuarios : [];
  if (!busca) return usuarios;

  return usuarios.filter(usuario =>
   [usuario.nome, usuario.login, usuario.login_siscom]
    .map(texto)
    .join(' ')
    .toLowerCase()
    .includes(busca)
  );
 }

 function celula(linha, valor) {
  const td = document.createElement('td');
  td.textContent = texto(valor);
  linha.appendChild(td);
 }

 function detalhar(usuario) {
  const detail = modal.querySelector('#saniflowAdminDetail');
  const divisoes = Array.isArray(usuario.divisoes) && usuario.divisoes.length
   ? usuario.divisoes.join(', ')
   : 'Nenhuma';
  const permissoes = Array.isArray(usuario.permissoes) && usuario.permissoes.length
   ? usuario.permissoes.map(item => item.divisao + ': ' + item.permissao).join('\n')
   : 'Nenhuma';

  detail.textContent =
   'Usuário: ' + texto(usuario.nome) + '\n' +
   'Login Saniflow: ' + texto(usuario.login) + '\n' +
   'Login SISCOM: ' + (texto(usuario.login_siscom) || 'Não vinculado') + '\n' +
   'Ativo: ' + (usuario.ativo ? 'Sim' : 'Não') + '\n' +
   'Administrador: ' + (usuario.administrador ? 'Sim' : 'Não') + '\n' +
   'Troca obrigatória: ' + (usuario.troca_obrigatoria ? 'Sim' : 'Não') + '\n' +
   'Último acesso: ' + (texto(usuario.ultimo_acesso) || 'Nunca') + '\n' +
   'Divisões: ' + divisoes + '\n\n' +
   'Permissões:\n' + permissoes;
 }

 function renderizarTabela() {
  const target = modal.querySelector('#saniflowAdminTable');
  target.replaceChildren();

  const usuarios = usuariosFiltrados();
  if (!usuarios.length) {
   const empty = document.createElement('div');
   empty.id = 'saniflowAdminEmpty';
   empty.textContent = 'Nenhum usuário encontrado.';
   target.appendChild(empty);
   return;
  }

  const table = document.createElement('table');
  table.id = 'saniflowAdminGrid';

  const thead = document.createElement('thead');
  const head = document.createElement('tr');
  ['Nome', 'Login', 'SISCOM', 'Ativo', 'Admin', 'Último acesso'].forEach(label => {
   const th = document.createElement('th');
   th.textContent = label;
   head.appendChild(th);
  });
  thead.appendChild(head);

  const tbody = document.createElement('tbody');
  usuarios.forEach(usuario => {
   const linha = document.createElement('tr');
   celula(linha, usuario.nome);
   celula(linha, usuario.login);
   celula(linha, usuario.login_siscom || '—');
   celula(linha, usuario.ativo ? 'Sim' : 'Não');
   celula(linha, usuario.administrador ? 'Sim' : 'Não');
   celula(linha, usuario.ultimo_acesso || 'Nunca');
   linha.addEventListener('click', () => detalhar(usuario));
   tbody.appendChild(linha);
  });

  table.append(thead, tbody);
  target.appendChild(table);
 }

 function inserirBotao() {
  const area = document.querySelector('.siscomTopButtons');
  if (!area || document.getElementById('saniflowAdminOpen')) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn';
  button.id = 'saniflowAdminOpen';
  button.textContent = 'Administração';

  button.addEventListener('click', () => {
   const screen = criarModal();
   screen.hidden = false;
   screen.querySelector('#saniflowAdminSearch').focus();
  });

  area.prepend(button);
 }

 async function iniciar() {
  estilo();

  try {
   dados = await consultarAdministracao();
   inserirBotao();
  } catch (_) {
   // Usuários sem autorização administrativa não recebem o botão.
  }
 }

 if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar, {once: true});
 } else {
  iniciar();
 }
})();