# InNovaIdeia — Site Institucional

Site institucional da **InNovaIdeia Assessoria em Tecnologia** (Franca/SP, desde 2009), em **Flask** com conteúdo editável em JSON. Produção: https://innovaideiainstitucional.vercel.app

## Tecnologias

- **Backend:** Flask 3, Flask-Limiter, Jinja2
- **Frontend:** Bootstrap 5 (CDN), CSS próprio (`static/css/style.css`), JavaScript nativo
- **Conteúdo:** JSON em `static/data/` (empresa, indicadores, serviços, projetos, tecnologias, depoimentos, FAQ)
- **E-mail:** Gmail API via OAuth 2.0 (`services/email_service.py`) — lead para a caixa da empresa + confirmação ao visitante
- **Anti-abuso:** honeypot invisível + rate limit de 5 envios/minuto por origem no `POST /api/contato`
- **Deploy:** Vercel (runtime Python serverless, `vercel.json`)
- **CI:** GitHub Actions (lint crítico + testes)

## Estrutura

```
app.py                  # Rotas, APIs e formulário de contato
services/email_service.py  # Gmail API (OAuth 2.0)
templates/              # Páginas Jinja2 + components/ reutilizáveis
static/css/style.css
static/js/app.js        # Navbar, animações, contadores
static/js/contact.js    # Máscara de telefone e envio do formulário
static/data/*.json      # Conteúdo do site (editar sem tocar em código)
static/robots.txt, static/sitemap.xml
tests/test_app.py
vercel.json
```

Páginas: `/`, `/sobre`, `/servicos`, `/projetos`, `/tecnologias`, `/contato`, `/privacidade`, `/termos`.
APIs de leitura: `/api/indicadores`, `/api/servicos`, `/api/tecnologias`, `/api/projetos`, `/api/depoimentos`, `/api/faq`, `/api/health`.

## Execução local

```bash
python -m venv venv
source venv/bin/activate        # Linux/macOS/Termux
venv\Scripts\activate           # Windows
pip install -r requirements.txt
python app.py                   # http://localhost:5000
```

> O Flask não carrega `.env` automaticamente neste projeto. Use `.env.example` como referência e exporte as variáveis no shell, ou configure-as na plataforma de deploy.

## Variáveis de ambiente

| Variável | Obrigatória | Para quê |
|---|---|---|
| `SECRET_KEY` | Sim (produção) | Chave do Flask; sem ela, uma aleatória é gerada a cada subida |
| `GMAIL_CLIENT_ID` | Sim (formulário) | OAuth 2.0 do Google Cloud |
| `GMAIL_CLIENT_SECRET` | Sim (formulário) | OAuth 2.0 do Google Cloud |
| `GMAIL_REFRESH_TOKEN` | Sim (formulário) | Token com escopo `https://www.googleapis.com/auth/gmail.send` |
| `GMAIL_SENDER` | Não | Remetente (padrão: `innovaideia2023@gmail.com`) |
| `DIAGNOSTIC_TOKEN` | Não | Libera `GET /api/email-health`; sem ele, o endpoint responde 404 |
| `RATELIMIT_STORAGE_URI` | Não | Padrão `memory://` (por instância; em serverless não é um contador global) |
| `FLASK_DEBUG` | Não | `true` só em desenvolvimento local |
| `PORT` | Não | Porta local (padrão 5000) |

Sem as variáveis do Gmail, o site abre normalmente, mas o formulário de contato responde 502 e nenhum lead é entregue.

## Deploy na Vercel

1. Importe o repositório no painel da Vercel (`vercel.json` e `requirements.txt` já estão na raiz).
2. Em **Settings → Environment Variables** (Production), cadastre as variáveis da tabela acima.
3. Deploy automático a cada push na `main`. Variável nova ou alterada só vale após um redeploy.

## Verificação pós-deploy

```bash
curl -i https://innovaideiainstitucional.vercel.app/api/health
# {"service":"innovaideia-institucional","status":"ok"}

curl -H "X-Diagnostic-Token: <DIAGNOSTIC_TOKEN>" \
  https://innovaideiainstitucional.vercel.app/api/email-health
# confira "production_sender_ready": true
```

Depois, envie um contato de teste pelo formulário e confirme que o lead e a confirmação chegam.

## Testes

```bash
pip install pytest
python -m pytest tests/ -q
```

Os testes isolam o envio de e-mail (nenhum e-mail real é disparado).

## Personalização

Edite os arquivos em `static/data/*.json` e faça redeploy. Indicadores usam `numero` + `sufixo` (`+`, `%`) + `label`; projetos aceitam `status`, `url` (repositório) e `demo` opcionais.

## Contato

- E-mail: innovaideia2023@gmail.com
- GitHub: https://github.com/Foxactive1
- LinkedIn: Dione Castro Alves

© 2026 InNovaIdeia Assessoria em Tecnologia. Todos os direitos reservados.
