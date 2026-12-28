# InNovaEngage AI — Arquitetura e plano de implementação

## Objetivo
Adicionar ao site institucional da InNovaIdeia um assistente conversacional com Muse Spark (Meta Model API), captação/qualificação de leads e mecanismos de retorno. A integração deve ser modular, desligável por configuração e sem expor credenciais no navegador.

## Estado do repositório analisado
- Aplicação institucional atual: Flask (app.py), publicada na Vercel.
- Frontend: Jinja, Bootstrap e JavaScript estático (templates/base.html e static/js/).
- Segurança existente: CSP restritiva, Flask-Limiter, honeypot no formulário e headers de segurança.
- Contato atual: /api/contato, com notificação por Gmail OAuth.
- Conteúdo institucional carregado de JSON estático; não foi identificada camada PostgreSQL no caminho analisado.
- Conversas e leads não devem ser gravados em arquivos locais/serverless. Usar PostgreSQL gerenciado (Neon) no serviço de API.

## Arquitetura
1. Widget web em JavaScript/CSS servido pelo próprio site, acessível por teclado e mobile-first.
2. API independente em Flask, hospedada como serviço web (Render), com rotas /api/v1.
3. Adaptador Muse no backend, chamando https://api.meta.ai/v1. Modelo configurável; padrão inicial muse-spark-1.3.
4. Neon PostgreSQL para sessões, mensagens, leads, consentimentos e eventos.
5. Painel administrativo autenticado para leads e métricas agregadas.
6. Integrações futuras: WhatsApp Business Platform e n8n por webhooks autenticados.

## Disponibilidade Meta
A documentação atual descreve Meta Model API, Muse Spark 1.3 e autenticação Bearer via MODEL_API_KEY. O anúncio inicial indicou prévia pública para desenvolvedores nos EUA. A disponibilidade efetiva para uma conta brasileira deve ser validada no painel Meta antes de habilitar o provider em produção. O provider deve ser substituível para não bloquear o widget.

## Escopo MVP e fases

### Fase 0 — preparação
- Confirmar acesso à Meta Model API e gerar MODEL_API_KEY.
- Criar projeto Neon e obter DATABASE_URL com SSL.
- Criar serviço Render separado do site institucional.
- Definir subdomínio da API e allowlist CORS exata.

### Fase 1 — assistente e captação
- Widget flutuante com abertura/fechamento, loading e erros.
- POST /api/v1/chat com validação, limites de tamanho, rate limit e timeout.
- Prompt institucional alimentado por serviços, projetos, FAQ e informações aprovadas.
- Respostas orientadas a conversão, sem inventar preços, prazos, cases ou garantias.
- CTA para WhatsApp e orçamento.
- Captura de lead após ação voluntária e aviso claro.
- Consentimento de marketing separado; atendimento não depende de aceitar campanhas.

### Fase 2 — relacionamento e fidelização
- Perfil opcional, com verificação de e-mail.
- Preferências de comunicação e opt-out.
- Pontos/benefícios somente após regras comerciais e termos definidos.
- Campanhas por e-mail/WhatsApp com base legal aplicável.

### Fase 3 — analytics
- Eventos minimizados: widget_opened, conversation_started, lead_submitted, whatsapp_clicked e return_visit.
- Painel com conversão, origem, interesses e funil.
- Retenção configurável e mecanismos de acesso, exportação e exclusão LGPD.

## Contrato inicial da API
- GET /api/v1/health — saúde sem expor configuração.
- POST /api/v1/sessions — cria sessão anônima opaca.
- POST /api/v1/chat — recebe session_id e message; retorna resposta e ações disponíveis.
- POST /api/v1/leads — registra lead com finalidade e consentimentos.
- POST /api/v1/events — registra eventos permitidos.
- GET /api/v1/admin/metrics — painel protegido, nunca público.

## Modelo de dados inicial
- engage_sessions: UUID, created_at, last_seen_at, consent_status, source.
- engage_messages: session_id, role, content, created_at; retenção curta.
- engage_leads: nome, e-mail, telefone opcional, empresa opcional, interesse, source_session_id, privacy_notice_version, marketing_opt_in, created_at.
- engage_events: session_id pseudônimo, event_type allowlisted, metadata limitada, created_at.
- admin_users: identidade e hash de credencial ou SSO; nunca senha em texto.

## Segurança e LGPD
- MODEL_API_KEY, DATABASE_URL, ADMIN_SECRET e WIDGET_ALLOWED_ORIGINS somente no backend.
- Nunca enviar chave Meta ao navegador ou versioná-la no Git.
- HTTPS obrigatório; CORS restrito; rate limit por IP e sessão.
- Limites de payload, proteção contra prompt injection e timeout.
- O modelo não executa ações comerciais ou altera dados sem validação determinística no backend.
- Aviso de IA, política de privacidade e consentimento de marketing separado.
- Não coletar CPF, dados financeiros ou dados sensíveis no chat.
- Logs sem conteúdo integral por padrão; segredos sempre redigidos.

## Variáveis de ambiente previstas
Serviço API: MODEL_API_KEY, MUSE_MODEL (muse-spark-1.3), MUSE_BASE_URL (https://api.meta.ai/v1), DATABASE_URL, ADMIN_SECRET, WIDGET_ALLOWED_ORIGINS, RATE_LIMIT_STORAGE_URI e CHAT_RETENTION_DAYS.
Site: ENGAGE_WIDGET_ENABLED (true/false) e ENGAGE_API_BASE_URL.

## Critérios de aceite
- Widget não prejudica layout nem Core Web Vitals.
- Chave Meta ausente de HTML, JavaScript e logs.
- Testes com provider mockado, indisponibilidade, timeout, rate limit e payload inválido.
- Testes de persistência, isolamento de sessões e consentimentos.
- Testes CORS para origem permitida e negada.
- Marketing sem opt-in separado nunca é disparado.
- Site continua funcional se IA estiver indisponível.
- Deploy separado e reversível; nenhuma migração destrutiva.

## Referências oficiais
- https://dev.meta.ai/docs/overview
- https://dev.meta.ai/docs/muse-spark
- https://dev.meta.ai/products/meta-model-api

## Decisão
Backend e banco serão isolados em serviço próprio. O repositório institucional receberá o widget e a configuração após o contrato da API estar estável. Isso preserva a aplicação Vercel atual e evita acoplar persistência transacional ao filesystem serverless.
