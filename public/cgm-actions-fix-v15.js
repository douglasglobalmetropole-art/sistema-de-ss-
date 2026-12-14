
(function(){
  'use strict';

  function limparAcoesVazias(){
    document.querySelectorAll('#lower .actions .action, .actions .action').forEach(function(el){
      var txt = (el.textContent || '').replace(/\s+/g,' ').trim();
      var hasImg = !!el.querySelector('img,svg,canvas');
      var hidden = el.hidden || el.getAttribute('hidden') !== null;

      if(hidden){
        el.style.display = 'none';
        return;
      }

      if(!txt && !hasImg){
        el.hidden = true;
        el.style.display = 'none';
        return;
      }

      var bg = '';
      try {
        bg = window.getComputedStyle(el).backgroundColor || '';
      } catch(e){}

      if(bg === 'rgb(255, 255, 255)' || bg === 'white'){
        el.style.background = '#202833';
        el.style.color = '#ffffff';
        el.style.webkitTextFillColor = '#ffffff';
      }
    });
  }

  function init(){
    limparAcoesVazias();

    var obs = new MutationObserver(function(){
      limparAcoesVazias();
    });

    if(document.body){
      obs.observe(document.body,{
        childList:true,
        subtree:true,
        attributes:true,
        attributeFilter:['hidden','style','class']
      });
    }

    document.addEventListener('click', function(){
      setTimeout(limparAcoesVazias, 30);
    }, true);
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
