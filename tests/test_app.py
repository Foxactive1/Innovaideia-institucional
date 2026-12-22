import json
import re

import pytest

import app as app_module


@pytest.fixture
def client(monkeypatch):
    app_module.app.config.update(
        TESTING=True,
        SECRET_KEY="test-secret-key",
    )

    def fake_enviar_lead(**kwargs):
        return {
            "lead": {"id": "test-lead"},
            "confirmation": {"id": "test-confirmation"},
            "confirmation_error": None,
        }

    monkeypatch.setattr(app_module, "enviar_lead", fake_enviar_lead)
    app_module.limiter.reset()

    with app_module.app.test_client() as client:
        yield client


def payload(**overrides):
    data = {
        "nome": "Cliente Teste",
        "email": "cliente@example.com",
        "telefone": "(16) 99999-9999",
        "empresa": "Empresa Teste",
        "interesse": "Consultoria",
        "mensagem": "Mensagem valida para testar o formulario de contato.",
        "newsletter": False,
        "website": "",
    }
    data.update(overrides)
    return data


@pytest.mark.parametrize("route", [
    "/",
    "/sobre",
    "/servicos",
    "/projetos",
    "/tecnologias",
    "/contato",
])
def test_paginas_publicas(client, route):
    assert client.get(route).status_code == 200


@pytest.mark.parametrize("route", [
    "/api/indicadores",
    "/api/servicos",
    "/api/tecnologias",
    "/api/projetos",
    "/api/depoimentos",
    "/api/faq",
])
def test_apis_publicas(client, route):
    response = client.get(route)
    assert response.status_code == 200
    assert isinstance(response.get_json(), list)


def test_healthcheck(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"


def test_contato_valido(client):
    response = client.post("/api/contato", json=payload())
    assert response.status_code == 201
    assert response.get_json()["status"] == "sent"


def test_contato_email_invalido(client):
    response = client.post("/api/contato", json=payload(email="invalido"))
    assert response.status_code == 400


def test_contato_mensagem_curta(client):
    response = client.post("/api/contato", json=payload(mensagem="curta"))
    assert response.status_code == 400


def test_contato_content_type_invalido(client):
    response = client.post("/api/contato", data="texto")
    assert response.status_code == 415


def test_honeypot_descarta_sem_email(client, monkeypatch):
    chamado = False

    def nao_deveria_enviar(**kwargs):
        nonlocal chamado
        chamado = True
        return {}

    monkeypatch.setattr(app_module, "enviar_lead", nao_deveria_enviar)
    response = client.post("/api/contato", json=payload(website="https://spam.example"))

    assert response.status_code == 201
    assert chamado is False


def test_json_ld_valido(client):
    html = client.get("/").get_data(as_text=True)
    bloco = re.search(
        r'<script type="application/ld\+json">(.*?)</script>', html, re.S
    )
    assert bloco, "bloco JSON-LD não encontrado"
    dados = json.loads(bloco.group(1))
    tipos = {item["@type"] for item in dados["@graph"]}
    assert {"Organization", "ProfessionalService"} <= tipos


def test_sobre_sem_placeholder(client):
    html = client.get("/sobre").get_data(as_text=True)
    assert "TODO" not in html


def test_indicadores_renderizados_no_servidor(client):
    html = client.get("/").get_data(as_text=True)
    assert "15+" in html
    assert "100%" in html
    assert "+ anos" not in html
    assert "% personalizado" not in html


@pytest.mark.parametrize("route", ["/privacidade", "/termos"])
def test_paginas_legais(client, route):
    assert client.get(route).status_code == 200


def test_links_legais_no_rodape(client):
    html = client.get("/").get_data(as_text=True)
    assert 'href="/privacidade"' in html
    assert 'href="/termos"' in html
    assert 'href="#"' not in html


def test_404_noindex(client):
    response = client.get("/pagina-que-nao-existe")
    assert response.status_code == 404
    assert "noindex" in response.get_data(as_text=True)


def test_email_health_fechado_sem_token(client, monkeypatch):
    monkeypatch.delenv("DIAGNOSTIC_TOKEN", raising=False)
    assert client.get("/api/email-health").status_code == 404


def test_email_health_token_errado(client, monkeypatch):
    monkeypatch.setenv("DIAGNOSTIC_TOKEN", "token-certo")
    response = client.get(
        "/api/email-health", headers={"X-Diagnostic-Token": "token-errado"}
    )
    assert response.status_code == 404


def test_email_health_com_token(client, monkeypatch):
    monkeypatch.setenv("DIAGNOSTIC_TOKEN", "token-certo")
    response = client.get(
        "/api/email-health", headers={"X-Diagnostic-Token": "token-certo"}
    )
    assert response.status_code == 200
    assert "production_sender_ready" in response.get_json()


def test_contato_erro_sem_detalhe_do_provedor(client, monkeypatch):
    def falhar(**kwargs):
        raise RuntimeError("Configuração Gmail OAuth ausente: segredo-interno")

    monkeypatch.setattr(app_module, "enviar_lead", falhar)
    response = client.post("/api/contato", json=payload())

    assert response.status_code == 502
    corpo = response.get_json()
    assert corpo["codigo"] == "gmail_oauth_config_missing"
    assert "detalhe" not in corpo
    assert "segredo-interno" not in response.get_data(as_text=True)


def test_contato_nome_sem_quebra_de_linha(client, monkeypatch):
    capturado = {}

    def capturar(**kwargs):
        capturado.update(kwargs)
        return {"lead": {}, "confirmation": {}, "confirmation_error": None}

    monkeypatch.setattr(app_module, "enviar_lead", capturar)
    response = client.post(
        "/api/contato", json=payload(nome="Cliente\nBcc: spam@example.com")
    )

    assert response.status_code == 201
    assert "\n" not in capturado["nome"]
    assert "\r" not in capturado["nome"]
