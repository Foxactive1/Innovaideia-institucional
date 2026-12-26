"""Fallback de WhatsApp no formulário de contato.

Simula falha e sucesso do envio executando a lógica pura de
static/js/contact.js no Node, e confere que o número usado é o mesmo
já divulgado nos links wa.me do site.
"""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

import app as app_module

ROOT = Path(__file__).resolve().parents[1]
CONTACT_JS = ROOT / "static" / "js" / "contact.js"

DADOS = {
    "nome": "Maria Silva & Filhos",
    "telefone": "(16) 99999-8888",
    "email": "maria@example.com",
    "empresa": "Loja Exemplo",
    "interesse": "Consultoria",
    "mensagem": "Quero um orçamento.\nSegunda linha com #hashtag e ?pergunta.",
}


def rodar_node(script):
    node = shutil.which("node")
    if not node:
        pytest.skip("node não disponível")
    proc = subprocess.run(
        [node, "-e", script],
        capture_output=True, text=True, timeout=30,
    )
    assert proc.returncode == 0, proc.stderr
    return json.loads(proc.stdout)


def test_falha_de_envio_oferece_whatsapp_preenchido():
    script = f"""
const m = require({json.dumps(str(CONTACT_JS))});
const r = m.resultadoEnvio(false, {json.dumps(DADOS)}, '5516993117529');
console.log(JSON.stringify(r));
"""
    resultado = rodar_node(script)
    assert resultado["tipo"] == "error"
    url = resultado["whatsappUrl"]
    assert url.startswith("https://wa.me/5516993117529?text=")
    from urllib.parse import unquote
    texto = unquote(url.split("?text=", 1)[1])
    assert "Nome: Maria Silva & Filhos" in texto
    assert "Telefone: (16) 99999-8888" in texto
    assert "E-mail: maria@example.com" in texto
    assert "Quero um orçamento." in texto
    # Caracteres especiais vão codificados na URL, não crus.
    assert "& Filhos" not in url
    assert "#hashtag" not in url


def test_sucesso_de_envio_nao_oferece_whatsapp():
    script = f"""
const m = require({json.dumps(str(CONTACT_JS))});
const r = m.resultadoEnvio(true, {json.dumps(DADOS)}, '5516993117529');
console.log(JSON.stringify(r));
"""
    resultado = rodar_node(script)
    assert resultado == {"tipo": "success", "whatsappUrl": None}


def test_mensagem_longa_e_truncada():
    dados = dict(DADOS, mensagem="x" * 5000)
    script = f"""
const m = require({json.dumps(str(CONTACT_JS))});
console.log(JSON.stringify({{ texto: m.montarMensagemWhatsApp({json.dumps(dados)}) }}));
"""
    texto = rodar_node(script)["texto"]
    assert len(texto) <= 1500
    assert texto.endswith("…")


def test_numero_do_formulario_e_o_ja_divulgado_no_site():
    app_module.app.config.update(TESTING=True, SECRET_KEY="test-secret-key")
    with app_module.app.test_client() as client:
        html = client.get("/contato").get_data(as_text=True)
    divulgado = set(re.findall(r"https://wa\.me/(\d+)", html))
    formulario = re.search(r'data-whatsapp-number="(\d+)"', html)
    assert formulario, "formulário sem data-whatsapp-number"
    assert formulario.group(1) in divulgado
