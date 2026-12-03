'use strict';

const { Pool } = require('pg');

module.exports = function registrarRelatorios(app, autenticar, pool) {
    if (typeof autenticar !== 'function' || !pool) {
        throw new Error('Configuracao de relatorios invalida');
    }

    app.get('/api/relatorios/permissao', (req, res) => {
        const usuario = autenticar(req);

        res.set('Cache-Control', 'no-store');

        res.json({
            permitido: Boolean(
                usuario &&
                String(usuario.login || '').trim().toLowerCase() === 'dg99.cgm'
            )
        });
    });

    app.get('/api/relatorios/produtividade', async (req, res) => {
        res.set('Cache-Control', 'no-store');

        const usuario = autenticar(req);

        if (!usuario) {
            return res.status(401).json({
                ok: false,
                error: 'Login SISCOM obrigatorio.'
            });
        }

        if (String(usuario.login || '').trim().toLowerCase() !== 'dg99.cgm') {
            return res.status(403).json({
                ok: false,
                error: 'Acesso restrito.'
            });
        }

        const hoje = new Date().toLocaleDateString('sv-SE', {
            timeZone: 'America/Sao_Paulo'
        });

        const inicio = String(req.query.inicio || hoje);
        const fim = String(req.query.fim || hoje);
        const divisao = String(req.query.divisao || '').toUpperCase();

        const dataValida = v => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
            const d = new Date(v);
            return Number.isFinite(d.getTime()) &&
                d.toISOString().slice(0,10) === v;
        };

        if (!dataValida(inicio) || !dataValida(fim) ||
            inicio > fim ||
            new Date(fim) - new Date(inicio) > 366 * 86400000) {
            return res.status(400).json({
                ok: false,
                error: 'Periodo invalido.'
            });
        }

        const contratos = {
            'O-DVV': 270,
            'O-DCV': 271,
            'O-DLS': 272,
            'O-DHD': 274,
            'A-PLS': 275
        };

        if (divisao &&
            !Object.prototype.hasOwnProperty.call(contratos, divisao)) {
            return res.status(400).json({
                ok: false,
                error: 'Divisao invalida.'
            });
        }

        try {
            const resultado = await pool.query(`
                SELECT
                    divisao,
                    cd_contrato_siscom AS contrato,
                    data_baixa AS data,
                    COALESCE(
                        NULLIF(TRIM(login_baixa),''),
                        'SEM LOGIN'
                    ) AS login,
                    MAX(usuario_baixa) AS programador,
                    COUNT(DISTINCT ss) FILTER (
                        WHERE status_dashboard = 'BAIXADA'
                    )::int AS baixadas,
                    COUNT(DISTINCT ss) FILTER (
                        WHERE status_dashboard = 'REJEITADA'
                    )::int AS rejeitadas,
                    COUNT(DISTINCT ss)::int AS total,
                    MIN(hora_baixa) AS primeira,
                    MAX(hora_baixa) AS ultima
                FROM public.siscomm_baixas
                WHERE data_baixa BETWEEN $1::date AND $2::date
                AND status_dashboard IN ('BAIXADA','REJEITADA')
                AND (
                    $3::integer IS NULL OR
                    (
                        cd_contrato_siscom = $3::integer
                        AND divisao = $4
                    )
                )
                GROUP BY 1,2,3,4
                ORDER BY data DESC, divisao, total DESC
            `, [
                inicio,
                fim,
                divisao ? contratos[divisao] : null,
                divisao
            ]);

            res.json({
                ok: true,
                fonte: 'postgresql-local',
                inicio,
                fim,
                rows: resultado.rows
            });

        } catch (e) {
            console.error('[RELATORIOS]', e.code || 'ERRO');

            res.status(503).json({
                ok: false,
                error: 'Consulta temporariamente indisponivel.'
            });
        }
    });
};
