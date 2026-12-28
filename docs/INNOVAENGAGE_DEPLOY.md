# InNovaEngage AI — Deploy

## Estrutura
- engage_api/: API Flask independente, banco e testes.
- static/js/innovengage-widget.js e static/css/innovengage-widget.css: widget.
- Serviço Render separado do site institucional.

## Neon
1. Crie um projeto PostgreSQL no Neon.
2. Copie a connection string com SSL.
3. No Render, configure DATABASE_URL com a connection string. Não cole a URL no GitHub/chat.
4. As tabelas iniciais são criadas automaticamente. Adote migrações versionadas antes de alterações de schema em produção.

## Render
1. Crie um Web Service a partir do repositório e selecione feature/innovengage-ai.
2. Root Directory: engage_api.
3. Build: pip install -r requirements.txt
4. Start: gunicorn --workers 1 --threads 4 --timeout 45 app:app
5. Health: /api/v1/health
6. Configure DATABASE_URL como segredo. Depois do serviço criado, adicione ADMIN_API_TOKEN e, quando disponível, MODEL_API_KEY nas variáveis privadas do Render; sem chave, o widget usa fallback determinístico.
7. Configure WIDGET_ALLOWED_ORIGINS com o domínio exato do site.

## Meta Model API
1. Acesse https://dev.meta.ai/ e abra API keys.
2. Crie uma chave e copie-a uma única vez.
3. No Render, adicione MODEL_API_KEY como variável secreta. Nunca versionar nem inserir no JavaScript.
4. Modelo muse-spark-1.3; base URL https://api.meta.ai/v1.

## Site
O widget é incluído pelo templates/base.html. A CSP permite conexão apenas ao host innovaengage-api.onrender.com. Se o Render atribuir outro hostname ou for usado domínio próprio, atualize connect-src em app.py e vercel.json e a constante API no widget JS.

## Testes
Entre em engage_api, instale requirements.txt e execute pytest -q.

## Segurança e privacidade
Consentimento de privacidade obrigatório para cadastro do lead. Consentimento de marketing é independente e opcional. O MVP não dispara campanhas automáticas. Métricas agregadas exigem Authorization: Bearer ADMIN_API_TOKEN em /api/v1/admin/metrics. A caixa de leads protegida está em /api/v1/admin/leads (parâmetro limit de 1 a 100). Mensagens antigas são expurgadas na abertura de novas sessões: retenção-alvo de 30 dias; eventos, 180 dias. Evite dados sensíveis no chat. Defina retenção e exclusão antes do uso comercial amplo. Rate limit em memória serve para piloto; Redis compartilhado é recomendado em múltiplas instâncias.
