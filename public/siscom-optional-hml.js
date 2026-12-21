(() => {
 'use strict';

 const MANUAL = 'data-saniflow-siscom-manual';

 function modal() {
  return document.getElementById('siscomLoginModal');
 }

 function ocultar() {
  if (document.documentElement.hasAttribute(MANUAL)) return;

  const node = modal();
  if (!node) return;

  if (!node.hidden) node.hidden = true;
  if (node.classList.contains('open')) node.classList.remove('open');

  if (
   node.style.getPropertyValue('display') !== 'none' ||
   node.style.getPropertyPriority('display') !== 'important'
  ) {
   node.style.setProperty('display', 'none', 'important');
  }
 }

 function conectar() {
  const node = modal();
  document.documentElement.setAttribute(MANUAL, '');

  if (!node) return;

  node.style.removeProperty('display');
  node.hidden = false;
  node.classList.add('open');
 }

 function cancelar() {
  document.documentElement.removeAttribute(MANUAL);
  ocultar();
 }

 function iniciar() {
  ocultar();

  document.addEventListener('click', event => {
   const target = event.target instanceof Element ? event.target : null;
   if (!target) return;

   if (event.isTrusted && target.closest('#siscomLoginTop')) {
    conectar();
    return;
   }

   if (target.closest('#siscomLoginCancel')) {
    cancelar();
   }
  }, true);

  new MutationObserver(() => queueMicrotask(ocultar))
   .observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden']
   });
 }

 if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar, {once: true});
 } else {
  iniciar();
 }
})();