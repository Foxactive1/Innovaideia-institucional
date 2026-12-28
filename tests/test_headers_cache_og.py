import io
import json
import os
import re

import pytest
from PIL import Image

import app as app_module


@pytest.fixture
def client():
    app_module.app.config.update(TESTING=True, SECRET_KEY="test-secret-key")
    app_module.limiter.reset()
    with app_module.app.test_client() as client:
        yield client


@pytest.mark.parametrize("route", ["/", "/sobre", "/contato", "/privacidade"])
def test_headers_de_seguranca_nas_paginas(client, route):
    resp = client.get(route)
    assert resp.status_code == 200
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Frame-Options"] == "DENY"
    assert resp.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "camera=()" in resp.headers["Permissions-Policy"]
    csp = resp.headers["Content-Security-Policy"]
    # CDNs que as páginas realmente carregam
    for origem in ("cdn.jsdelivr.net", "cdnjs.cloudflare.com",
                   "fonts.googleapis.com", "fonts.gstatic.com"):
        assert origem in csp
    assert "frame-ancestors 'none'" in csp
    assert "object-src 'none'" in csp
    # script inline não liberado
    script_src = re.search(r"script-src ([^;]+)", csp).group(1)
    assert "unsafe-inline" not in script_src


def test_html_revalida_e_api_sem_cache(client):
    assert "max-age=0" in client.get("/").headers["Cache-Control"]
    assert client.get("/api/health").headers["Cache-Control"] == "no-store"


def test_assets_com_fingerprint_e_cache_immutable(client):
    html = client.get("/").get_data(as_text=True)
    assets = re.findall(r"/static/(?:css|js)/[^\"']+\?v=[0-9a-f]{10}", html)
    assert len(assets) == 5  # style.css, widget.css, app.js, contact.js, widget.js
    assert any("innovengage-widget.css" in asset for asset in assets)
    assert any("innovengage-widget.js" in asset for asset in assets)
    for asset in assets:
        resp = client.get(asset)
        assert resp.status_code == 200
        assert "immutable" in resp.headers["Cache-Control"]
    sem_versao = client.get("/static/css/style.css")
    assert "immutable" not in sem_versao.headers["Cache-Control"]


def test_og_image_e_meta_tags(client):
    resp = client.get("/og-image.png")
    assert resp.status_code == 200
    assert resp.mimetype == "image/png"
    img = Image.open(io.BytesIO(resp.data))
    assert img.size == (1200, 630)
    assert "max-age=86400" in resp.headers["Cache-Control"]

    for route in ("/", "/sobre", "/projetos", "/contato"):
        html = client.get(route).get_data(as_text=True)
        assert 'property="og:image" content="https://innovaideiainstitucional.vercel.app/og-image.png"' in html
        assert 'name="twitter:card" content="summary_large_image"' in html
        assert 'name="twitter:image"' in html


def test_vercel_json_headers_dentro_das_rotas():
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    cfg = json.load(open(os.path.join(raiz, "vercel.json"), encoding="utf-8"))
    # Bloco de topo é ignorado com routes legado: não pode voltar.
    assert "headers" not in cfg
    rotas = cfg["routes"]
    seguranca = [r for r in rotas if "Content-Security-Policy" in r.get("headers", {})]
    assert len(seguranca) == 1 and seguranca[0].get("continue") is True
    # CSP da borda idêntica à do Flask
    assert seguranca[0]["headers"]["Content-Security-Policy"] == \
        app_module.CONTENT_SECURITY_POLICY
    cache = [r for r in rotas if "immutable" in r.get("headers", {}).get("Cache-Control", "")]
    assert len(cache) == 1
    assert cache[0].get("has") == [{"type": "query", "key": "v"}]
