# InNovaEngage API

API de atendimento e captação de oportunidades para o site institucional da InNovaIdeia.

## Execução local
1. Instale as dependências com pip install -r requirements.txt.
2. Configure DATABASE_URL (SQLite local pode ser usado em desenvolvimento).
3. Execute python app.py.
4. A API fica disponível em /api/v1.

## Endpoints públicos
- GET /api/v1/health
- POST /api/v1/sessions
- POST /api/v1/chat
- POST /api/v1/leads
- POST /api/v1/events

## Endpoints administrativos
- GET /api/v1/admin/metrics
- GET /api/v1/admin/leads

Os endpoints administrativos exigem Authorization: Bearer ADMIN_API_TOKEN.

## Provedor de IA
Sem MODEL_API_KEY, o sistema usa respostas determinísticas de contingência. Com a chave Meta configurada, chama Muse Spark via Meta Model API. A chave nunca é enviada ao navegador.

## Persistência
PostgreSQL é recomendado para produção. As tabelas iniciais são criadas automaticamente. Antes de mudanças de schema em produção, adote migrações versionadas.
