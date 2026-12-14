
(function () {
    'use strict';

    function darkMode(doc) {
        try {
            if (window.parent !== window) {
                const theme = window.parent.document
                    .documentElement.dataset.cgmTheme;

                if (theme) return theme === 'dark';
            }
        } catch (e) {}

        return doc.documentElement.dataset.cgmTheme === 'dark';
    }

    function isBlueSurface(el, win) {
        const style = win.getComputedStyle(el);
        const rgb = style.backgroundColor.match(
            /[\d.]+/g
        );

        if (!rgb || rgb.length < 3) return false;

        const r = Number(rgb[0]);
        const g = Number(rgb[1]);
        const b = Number(rgb[2]);
        const a = rgb.length > 3 ? Number(rgb[3]) : 1;

        return a > 0.5 &&
               r <= 55 &&
               g >= 30 &&
               g <= 115 &&
               b >= 60 &&
               b <= 165 &&
               b > g + 12 &&
               g > r + 10;
    }

    function selected(el) {
        return el.matches(
            '.active,.selected,[aria-current="page"],' +
            '[aria-selected="true"],[aria-pressed="true"]'
        );
    }

    function findHome(doc) {
        const candidates = Array.from(
            doc.querySelectorAll(
                'main,section,article,div'
            )
        );

        let found = null;

        for (const el of candidates) {
            const txt = el.textContent || '';

            if (
                txt.includes('Demandas por setor') &&
                txt.includes('Status das avaliações') &&
                txt.includes('Acompanhamento das equipes')
            ) {
                if (!found || found.contains(el)) {
                    found = el;
                }
            }
        }

        return found;
    }

    function findSidebar(doc) {
        const candidates = Array.from(
            doc.querySelectorAll(
                'aside,nav,[class*="sidebar"],' +
                '[id*="sidebar"],[class*="Sidebar"],' +
                '[id*="Sidebar"]'
            )
        );

        return candidates.find(el => {
            const txt = el.textContent || '';

            return txt.includes('Recepção') &&
                   txt.includes('Tramitação');
        }) || null;
    }

    function paint(root, kind, win) {
        if (!root) return;

        const elements = [
            root,
            ...root.querySelectorAll(
                'div,section,article,header,aside,nav,' +
                'table,thead,tbody,tr,td,th,ul,li'
            )
        ];

        for (const el of elements) {

            // Preservar selecao, graficos e botoes.

            if (selected(el)) continue;

            if (el.closest(
                'button,a,svg,canvas,' +
                '[role="progressbar"],[role="button"]'
            )) continue;

            if (el.matches(
                '[class*="progress"],[class*="chart"],' +
                '[class*="donut"],[class*="ring"],' +
                '[class*="badge"],[class*="barFill"]'
            )) continue;

            if (!isBlueSurface(el, win)) continue;

            let surface = kind;

            if (
                kind === 'panel' &&
                el.matches('tr,td,th')
            ) {
                surface = 'row';
            }

            el.setAttribute(
                'data-cgm-grafite-surface',
                surface
            );
        }
    }

    function apply(doc) {
        const win = doc.defaultView;

        if (!win || !doc.body) return;

        const dark = darkMode(doc);

        doc.documentElement.setAttribute(
            'data-cgm-grafite',
            dark ? 'dark' : 'light'
        );

        if (!dark) {
            doc.querySelectorAll(
                '[data-cgm-grafite-surface]'
            ).forEach(el => {
                el.removeAttribute(
                    'data-cgm-grafite-surface'
                );
            });

            return;
        }

        if(!doc.getElementById('cgmStitchHomeFrame')){
            paint(findHome(doc), 'panel', win);
        }
        paint(findSidebar(doc), 'sidebar', win);
    }

    let timer;

    function schedule() {
        clearTimeout(timer);

        timer = setTimeout(() => {
            apply(document);
        }, 120);
    }

    function init() {
        schedule();

        const themeObserver = new MutationObserver(
            schedule
        );

        themeObserver.observe(
            document.documentElement,
            {
                attributes: true,
                attributeFilter: ['data-cgm-theme']
            }
        );

        try {
            if (window.parent !== window) {
                themeObserver.observe(
                    window.parent.document.documentElement,
                    {
                        attributes: true,
                        attributeFilter: ['data-cgm-theme']
                    }
                );
            }
        } catch (e) {}

        const relevante = el => {
            if(window.parent!==window)return true;
            if(!el||el.nodeType!==1)return false;

            if(!document.getElementById(
                'cgmStitchHomeFrame'
            ))return true;

            const seletor=
                'aside,nav,[class*="sidebar"],'+
                '[id*="sidebar"],[class*="Sidebar"],'+
                '[id*="Sidebar"],#cgmFullHome';

            return !!el.closest(seletor);
        };

        const contentObserver = new MutationObserver(records=>{
            if(!darkMode(document))return;

            if(records.some(r=>
                relevante(r.target)||
                Array.from(r.addedNodes).some(
                    n=>relevante(n)
                )
            ))schedule();
        });

        contentObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        document.addEventListener('click',e=>{
            if(darkMode(document)&&relevante(e.target))
                schedule();
        },true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener(
            'DOMContentLoaded',
            init
        );
    } else {
        init();
    }
})();
