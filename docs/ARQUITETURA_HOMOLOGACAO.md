# Arquitetura de homologação: Vercel, Cloudflare e Linux

## Decisão

A Vercel permanece como frontend oficial do Saniflow: interface, assets,
CDN e publicação visual. O Linux passa a concentrar APIs, autenticação,
autorização, gateway, worker, PostgreSQL, integrações, auditoria e relatórios.
Cloudflare será a borda TLS/WAF/rate-limit entre os dois.

Esta decisão vale somente para homologação. Não autoriza mudança de domínio,
DNS, Cloudflare, Vercel, banco ou serviço de produção.

```text
Navegador ── assets ─────────────► Vercel CDN
     │
     └── /api ─► Cloudflare ─► Nginx (Linux) ─► Node ─► PostgreSQL / integrações
```

O navegador não acessa banco, worker, gateway, SISCOM ou uMov diretamente.
Node deve escutar em loopback; Nginx é o único encaminhador de borda.
O processo da unidade de homologação fixa `HOST=127.0.0.1` e `PORT=8180`.
O caminho `/internal/health` também aceita exclusivamente loopback e serve
somente para a sonda local; ele não deve ser encaminhado por Nginx/Cloudflare.

## Contrato de segurança

- `SANIFLOW_CORS_ORIGINS` contém apenas origens completas e aprovadas da
  Vercel de homologação, separadas por vírgula.
- Sem essa variável, nenhuma origem cross-origin é liberada.
- Preflight de origem não autorizada recebe 403.
- A API continua responsável por sessão, autorização e auditoria; CORS não é
  mecanismo de autenticação.
- Com `SANIFLOW_READ_ONLY=true`, todos os métodos `POST`, `PUT`, `PATCH` e
  `DELETE` retornam 503 antes de alcançar handlers, gateway ou integrações.
- A unidade de consulta usa `PGOPTIONS='-c default_transaction_read_only=on'`
  para que PostgreSQL recuse escrita, mesmo em caso de falha futura de handler.
- Segredos não entram no bundle Vercel nem em variáveis públicas de build.

## Estado e incompatibilidades conhecidas

Backups e clone isolado de homologação foram preservados. O código-base ainda
declara `server.js` como `@vercel/node` em `vercel.json`; ele não será removido
até cada rota possuir backend Linux homologado, teste de contrato e frontend
configurado para sua base de API. A migração será por rota, sem troca global de
`fetch` e sem publicar frontend nesta etapa.
