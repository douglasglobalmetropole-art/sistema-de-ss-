# Cronograma e aceite da homologação

1. **Base isolada:** backups, clone, testes e portas sem colisão. Aceite:
   serviços oficiais permanecem intocados.
2. **API Linux:** processo Node em loopback, banco/credenciais de homologação,
   health check e logs. Aceite: suíte verde e nenhuma porta/processo oficial
   reutilizado.

   Os modelos em `infra/systemd/` não são aplicados automaticamente e exigem
   um binário Node confirmado, arquivo de ambiente privado e banco isolado.
3. **Borda:** hostname Cloudflare de homologação, Nginx, TLS, WAF e allowlist
   CORS. Aceite: origem autorizada funciona; origem não autorizada não passa
   preflight; API não é exposta fora da borda aprovada.
4. **Frontend:** variável pública de base de API, migração por rota e testes de
   sessão cross-origin. Aceite: assets seguem na Vercel e rotas migradas não
   consomem funções serverless.
5. **Operação:** workers, integrações, auditoria, backup e rollback. Aceite:
   recuperação é exercitada somente em homologação.

Dependências antes das fases 3 e 4: hostname Cloudflare de homologação, origem
Vercel autorizada, modelo de sessão entre domínios e credenciais isoladas.
