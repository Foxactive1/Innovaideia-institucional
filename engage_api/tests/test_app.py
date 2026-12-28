import pytest
from app import create_app, db, EngageMessage, EngageLead

@pytest.fixture()
def client(monkeypatch):
    monkeypatch.delenv("MODEL_API_KEY", raising=False)
    app = create_app({"TESTING": True, "SQLALCHEMY_DATABASE_URI": "sqlite://",
                      "AUTO_CREATE_DB": True, "RATELIMIT_STORAGE_URI": "memory://"})
    with app.test_client() as test_client:
        yield test_client
    with app.app_context():
        db.drop_all()

def make_session(client):
    response = client.post("/api/v1/sessions", json={"source": "test"})
    assert response.status_code == 201
    return response.get_json()["session_id"]

def test_health_database(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.get_json()["database"] == "connected"

def test_session_and_fallback_chat(client):
    sid = make_session(client)
    response = client.post("/api/v1/chat", json={"session_id": sid, "message": "Quero desenvolver um sistema"})
    assert response.status_code == 200
    assert response.get_json()["provider"] == "fallback"
    assert "sistemas" in response.get_json()["reply"].lower()
    with client.application.app_context():
        assert EngageMessage.query.count() == 2

def test_unknown_session(client):
    response = client.post("/api/v1/chat", json={"session_id": "00000000-0000-0000-0000-000000000000", "message": "Olá"})
    assert response.status_code == 404

def test_chat_message_limit(client):
    sid = make_session(client)
    response = client.post("/api/v1/chat", json={"session_id": sid, "message": "x" * 2001})
    assert response.status_code == 400

def test_lead_requires_privacy_consent(client):
    response = client.post("/api/v1/leads", json={"name": "Cliente Teste", "email": "teste@example.com", "privacy_consent": False})
    assert response.status_code == 400

def test_marketing_opt_in_is_independent(client):
    response = client.post("/api/v1/leads", json={"name": "Cliente Teste", "email": "teste@example.com",
        "interest": "Automação", "privacy_consent": True, "marketing_opt_in": False})
    assert response.status_code == 201
    with client.application.app_context():
        lead = db.session.get(EngageLead, response.get_json()["lead_id"])
        assert lead.privacy_consent is True and lead.marketing_opt_in is False

def test_cors_allowed_origin(client):
    response = client.options("/api/v1/sessions", headers={"Origin": "https://innovaideiainstitucional.vercel.app"})
    assert response.status_code == 204
    assert response.headers["Access-Control-Allow-Origin"] == "https://innovaideiainstitucional.vercel.app"

def test_cors_denies_unknown_origin(client):
    response = client.options("/api/v1/sessions", headers={"Origin": "https://evil.example"})
    assert response.status_code == 403


def test_event_allowlist(client):
    sid = make_session(client)
    ok = client.post("/api/v1/events", json={"session_id": sid, "event_type": "widget_opened"})
    bad = client.post("/api/v1/events", json={"session_id": sid, "event_type": "arbitrary"})
    assert ok.status_code == 201
    assert bad.status_code == 400

def test_admin_metrics_requires_token(client, monkeypatch):
    monkeypatch.setenv("ADMIN_API_TOKEN", "test-admin-token")
    denied = client.get("/api/v1/admin/metrics")
    allowed = client.get("/api/v1/admin/metrics", headers={"Authorization": "Bearer test-admin-token"})
    assert denied.status_code == 401
    assert allowed.status_code == 200
    assert allowed.get_json()["sessions"] == 0


def test_admin_lead_inbox_is_protected(client, monkeypatch):
    monkeypatch.setenv("ADMIN_API_TOKEN", "test-admin-token")
    client.post("/api/v1/leads", json={"name": "Cliente Teste", "email": "teste@example.com",
        "privacy_consent": True, "marketing_opt_in": False})
    denied = client.get("/api/v1/admin/leads")
    allowed = client.get("/api/v1/admin/leads", headers={"Authorization": "Bearer test-admin-token"})
    assert denied.status_code == 401
    assert allowed.status_code == 200
    assert allowed.get_json()["leads"][0]["email"] == "teste@example.com"
