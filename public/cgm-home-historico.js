(()=>{
var HIST_SERIES = [
        { key: 'baixadas', label: 'Baixadas', barCls: 'bg-success' },
        { key: 'rejeitadas', label: 'Rejeitadas', barCls: 'bg-error' },
        { key: 'duplicadas', label: 'Duplicadas', barCls: 'bg-secondary' }
      ];

      var HIST_DATA = {mensal:[],semanal:[]};

      var histState = {
        period: 'mensal',
        selectedIdx: 11,
        visible: { baixadas: true, rejeitadas: true, duplicadas: true }
      };

      function fmtNum(n) { return n == null ? '—' : Number(n).toLocaleString('pt-BR'); }

      function renderHistChart() {
        var legendEl = document.getElementById('hist-legend');
        var yAxisEl = document.getElementById('hist-y-axis');
        var barsEl = document.getElementById('hist-bars-grid');
        var xAxisEl = document.getElementById('hist-x-axis');
        var subEl = document.getElementById('hist-subtitle');
        var btnMensal = document.getElementById('hist-period-mensal');
        var btnSemanal = document.getElementById('hist-period-semanal');
        if (!legendEl || !yAxisEl || !barsEl || !xAxisEl) return;

        var activeBtnCls = 'h-6 px-sm rounded-xs font-label text-label-sm bg-primary dark:bg-primary-container text-on-primary transition-colors duration-state-change';
        var inactiveBtnCls = 'h-6 px-sm rounded-xs font-label text-label-sm text-on-surface-variant dark:text-on-sidebar-muted hover:text-on-surface dark:hover:text-on-sidebar transition-colors duration-state-change';
        if (btnMensal) btnMensal.className = histState.period === 'mensal' ? activeBtnCls : inactiveBtnCls;
        if (btnSemanal) btnSemanal.className = histState.period === 'semanal' ? activeBtnCls : inactiveBtnCls;
        if (subEl) subEl.textContent = histState.period === 'mensal' ? 'Últimos 12 meses' : 'Últimas 52 semanas';

        legendEl.innerHTML = HIST_SERIES.map(function (s) {
          var on = !!histState.visible[s.key];
          var cls = on
            ? 'bg-surface-container-low dark:bg-sidebar-bg border-outline-variant dark:border-sidebar-border text-on-surface dark:text-on-sidebar'
            : 'bg-transparent border-outline-subtle dark:border-sidebar-border/50 text-on-surface-variant dark:text-on-sidebar-muted opacity-55';
          return (
            '<button type="button" data-hist-series="' + s.key + '" class="h-7 px-sm rounded-xs border inline-flex items-center gap-xs font-label text-label-sm transition-colors duration-state-change ' + cls + '">' +
              '<span class="w-2.5 h-2.5 rounded-xs shrink-0 ' + s.barCls + '"></span>' +
              '<span>' + s.label + '</span>' +
            '</button>'
          );
        }).join('');

        legendEl.querySelectorAll('[data-hist-series]').forEach(function (b) {
          b.addEventListener('click', function () {
            var k = b.getAttribute('data-hist-series');
            var countOn = HIST_SERIES.filter(function (s) { return histState.visible[s.key]; }).length;
            if (histState.visible[k] && countOn <= 1) return;
            histState.visible[k] = !histState.visible[k];
            renderHistChart();
          });
        });

        var rows = HIST_DATA[histState.period] || HIST_DATA.mensal;
        if(!rows.length)return;
        document.getElementById("cgmHistorico").dataset.modo=histState.period;
        document.getElementById("cgmHistorico").style.setProperty("--hist-n",rows.length);
        var activeSeries = HIST_SERIES.filter(function (s) { return histState.visible[s.key]; });
        var maxVal = 100;
        rows.forEach(function (r) {
          activeSeries.forEach(function (s) {
            if (r[s.key] > maxVal) maxVal = r[s.key];
          });
        });
        var yStep = Math.ceil((maxVal / 5) / 50) * 50;
        if (yStep < 50) yStep = Math.ceil(maxVal / 5);
        var yMax = yStep * 5;

        yAxisEl.innerHTML = [5, 4, 3, 2, 1, 0].map(function (m) {
          return '<span>' + fmtNum(yStep * m) + '</span>';
        }).join('');

        if (histState.selectedIdx >= rows.length) histState.selectedIdx = rows.length - 1;

        barsEl.innerHTML = rows.map(function (r, idx) {
          var isSel = idx === histState.selectedIdx;
          var colCls = isSel
            ? 'bg-surface-container dark:bg-sidebar-surface/60 border-outline-variant dark:border-primary-container/60'
            : 'border-transparent hover:bg-surface-container/60 dark:hover:bg-ss-navy/30';
          var barsHtml = activeSeries.map(function (s) {
            var val = r[s.key];
            var hPct = val == null ? 0 : (val / yMax) * 100;
            return (
              '<div class="flex-1 h-full flex items-end justify-center">' +
                '<div class="w-full max-w-[26px] rounded-t-xs ' + s.barCls + ' transition-all duration-state-change" style="height:' + hPct + '%;" title="' + r.full + ' · ' + s.label + ': ' + fmtNum(val) + '"></div>' +
              '</div>'
            );
          }).join('');
          return (
            '<button type="button" data-hist-col="' + idx + '" aria-label="Selecionar ' + r.full + '" class="h-full w-full px-xs pt-xs rounded-t-sm border-x border-t flex items-end gap-0.5 cursor-pointer transition-colors duration-state-change ' + colCls + '">' +
              (r.baixadas == null ? '<span class="m-auto text-xs">—</span>' : barsHtml) +
            '</button>'
          );
        }).join('');

        xAxisEl.innerHTML = rows.map(function (r, idx) {
          var isSel = idx === histState.selectedIdx;
          var cls = isSel
            ? 'font-label text-label-sm text-primary dark:text-on-sidebar'
            : 'font-body text-body-sm text-on-surface-variant dark:text-on-sidebar-muted';
          return '<div class="text-center ' + cls + '">' + r.label + '</div>';
        }).join('');

        function updateSummary(idx) {
          var row = rows[idx];
          if (!row) return;
          var pEl = document.getElementById('hist-detail-period');
          var ratePill = document.getElementById('hist-detail-rate-pill');
          var listEl = document.getElementById('hist-detail-list');
          var sum = row.baixadas + row.rejeitadas + row.duplicadas;
          var rate = sum > 0 ? ((row.baixadas / sum) * 100).toFixed(1).replace('.', ',') + '%' : '—';
          if (pEl) pEl.textContent = row.full;
          if (ratePill) ratePill.textContent = rate;
          if (listEl) {
            var items = [
              { label: 'Baixadas', val: fmtNum(row.baixadas), dot: 'bg-success' },
              { label: 'Rejeitadas', val: fmtNum(row.rejeitadas), dot: 'bg-error' },
              { label: 'Duplicadas', val: fmtNum(row.duplicadas), dot: 'bg-secondary' },
              { label: 'Recebidas', val: row.recebidas !== null ? fmtNum(row.recebidas) : '—', dot: 'bg-primary dark:bg-primary-container' },
              { label: 'Taxa de baixa', val: rate, dot: 'bg-success' }
            ];
            listEl.innerHTML = items.map(function (it) {
              return (
                '<div class="flex items-center justify-between gap-sm py-xs border-b border-outline-subtle/60 dark:border-sidebar-border/60 last:border-b-0">' +
                  '<span class="inline-flex items-center gap-xs font-body text-body-sm text-on-surface dark:text-on-sidebar">' +
                    '<span class="w-2 h-2 rounded-xs shrink-0 ' + it.dot + '"></span>' + it.label +
                  '</span>' +
                  '<span class="font-mono text-mono-sm text-on-surface dark:text-on-sidebar tabular-nums">' + it.val + '</span>' +
                '</div>'
              );
            }).join('');
          }
        }

        updateSummary(histState.selectedIdx);

        barsEl.querySelectorAll('[data-hist-col]').forEach(function (col) {
          var idx = Number(col.getAttribute('data-hist-col'));
          col.addEventListener('mouseenter', function () { updateSummary(idx); });
          col.addEventListener('mouseleave', function () { updateSummary(histState.selectedIdx); });
          col.addEventListener('click', function () {
            histState.selectedIdx = idx;
            renderHistChart();
          });
        });
      }

      var btnMensal = document.getElementById('hist-period-mensal');
      var btnSemanal = document.getElementById('hist-period-semanal');
      if (btnMensal) {
        btnMensal.addEventListener('click', function () {
          histState.period = 'mensal';
          histState.selectedIdx = HIST_DATA[histState.period].length-1;
          renderHistChart();
        });
      }
      if (btnSemanal) {
        btnSemanal.addEventListener('click', function () {
          histState.period = 'semanal';
          histState.selectedIdx = HIST_DATA[histState.period].length-1;
          renderHistChart();
        });
      }

      window.cgmHistoricoRender=function(d){
 const now=new Date(); const map=new Map((d.historico?.registros||[]).map(x=>[x.tipo+'|'+x.periodo,x]));
 for(const tipo of ['mensal','semanal']){
  const base=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));
  if(tipo==='mensal')base.setUTCDate(1);else base.setUTCDate(base.getUTCDate()-((base.getUTCDay()+6)%7));
  HIST_DATA[tipo]=Array.from({length:tipo==='mensal'?12:52},(_,i)=>{
   const dt=new Date(base);const offset=(tipo==='mensal'?11:51)-i;
   if(tipo==='mensal')dt.setUTCMonth(dt.getUTCMonth()-offset);else dt.setUTCDate(dt.getUTCDate()-offset*7);
   const p=dt.toISOString().slice(0,tipo==='mensal'?7:10);const x=map.get(tipo+'|'+p);
   const label=tipo==='mensal'?['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][dt.getUTCMonth()]:p.slice(8,10)+'/'+p.slice(5,7);
   return {label,full:label+'/'+dt.getUTCFullYear(),baixadas:x?.baixadas??null,rejeitadas:x?.rejeitadas??null,duplicadas:x?.duplicadas??null,recebidas:null};
  });
 }
 document.getElementById('hist-pendentes').textContent=fmtNum(d.umov?.totais?.pendentes);
 renderHistChart();
};

})();
