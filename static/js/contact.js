// static/js/contact.js
//
// Fallback de WhatsApp: se o envio do formulário falhar (erro HTTP, rede ou
// timeout), o visitante recebe um link wa.me com nome, contato e mensagem
// já preenchidos. Nada é enviado automaticamente: os dados só vão para o
// WhatsApp se o visitante clicar no link. O caminho de sucesso não muda.

const WHATSAPP_MENSAGEM_MAX = 1500; // limite sensato p/ URL do wa.me
const ENVIO_TIMEOUT_MS = 15000;

function montarMensagemWhatsApp(dados) {
    const linhas = [
        'Olá! Vim pelo formulário do site da InNovaIdeia e gostaria de contato.',
        '',
        'Nome: ' + (dados.nome || ''),
        'Telefone: ' + (dados.telefone || ''),
        'E-mail: ' + (dados.email || ''),
    ];
    if (dados.empresa) linhas.push('Empresa: ' + dados.empresa);
    if (dados.interesse) linhas.push('Serviço de interesse: ' + dados.interesse);
    linhas.push('', 'Mensagem:', dados.mensagem || '');

    let texto = linhas.join('\n');
    if (texto.length > WHATSAPP_MENSAGEM_MAX) {
        texto = texto.slice(0, WHATSAPP_MENSAGEM_MAX - 1).trimEnd() + '…';
    }
    return texto;
}

function montarUrlWhatsApp(numero, dados) {
    const digitos = String(numero || '').replace(/\D/g, '');
    if (!digitos) return null;
    return 'https://wa.me/' + digitos +
        '?text=' + encodeURIComponent(montarMensagemWhatsApp(dados));
}

// Decisão pura do resultado do envio (testável sem DOM):
// sucesso mantém o comportamento atual; falha oferece o link de WhatsApp.
function resultadoEnvio(sucesso, dados, numeroWhatsApp) {
    if (sucesso) return { tipo: 'success', whatsappUrl: null };
    return { tipo: 'error', whatsappUrl: montarUrlWhatsApp(numeroWhatsApp, dados) };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { montarMensagemWhatsApp, montarUrlWhatsApp, resultadoEnvio };
}

if (typeof document !== 'undefined') {
document.addEventListener('DOMContentLoaded', function () {

    const form         = document.getElementById('invContactForm');
    const feedback     = document.getElementById('invFormFeedback');
    const telefoneInput = document.getElementById('invTelefone');
    const submitBtn    = form ? form.querySelector('button[type="submit"]') : null;
    // Número já divulgado no site (botão flutuante/CTA/rodapé), via template.
    const numeroWhatsApp = form ? form.dataset.whatsappNumber : '';

    // ── Máscara de telefone ────────────────────────────────
    if (telefoneInput) {
        telefoneInput.addEventListener('input', function () {
            let val = this.value.replace(/\D/g, '');
            if (val.length > 11) val = val.slice(0, 11);
            if (val.length > 7)      val = val.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
            else if (val.length > 2) val = val.replace(/^(\d{2})(\d+)$/,          '($1) $2');
            this.value = val;
        });
    }

    // ── Helpers de UI ──────────────────────────────────────
    function limparFeedback() {
        feedback.className = 'inv-form-feedback';
        feedback.textContent = '';
    }

    function showFeedback(tipo, texto) {
        feedback.className = 'inv-form-feedback ' + tipo;
        feedback.textContent = texto;
        feedback.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // Erro de envio: mensagem amigável + link de WhatsApp pré-preenchido.
    // Construído com createElement/textContent (sem innerHTML) p/ não
    // interpretar o que o visitante digitou como HTML.
    function showErroComWhatsApp(texto, dados) {
        const resultado = resultadoEnvio(false, dados, numeroWhatsApp);
        feedback.className = 'inv-form-feedback error';
        feedback.textContent = '';

        const paragrafo = document.createElement('p');
        paragrafo.textContent = texto;
        feedback.appendChild(paragrafo);

        if (resultado.whatsappUrl) {
            const explicacao = document.createElement('p');
            explicacao.textContent =
                'Você não perdeu o que escreveu: continue pelo WhatsApp, ' +
                'com seus dados já preenchidos. Só enviamos se você clicar.';
            feedback.appendChild(explicacao);

            const link = document.createElement('a');
            link.href = resultado.whatsappUrl;
            link.target = '_blank';
            link.rel = 'noopener';
            link.className = 'inv-whatsapp-fallback';
            link.textContent = 'Continuar pelo WhatsApp';
            link.setAttribute('aria-label',
                'Continuar pelo WhatsApp com nome, contato e mensagem já preenchidos (abre em nova janela)');
            feedback.appendChild(link);
            link.focus({ preventScroll: true });
        }
        feedback.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function setLoading(loading) {
        if (!submitBtn) return;
        submitBtn.disabled = loading;
        submitBtn.textContent = loading ? 'Enviando…' : 'Enviar mensagem';
    }

    // ── Envio real via fetch → /api/contato ───────────────
    if (form) {
        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            limparFeedback();

            const nome      = document.getElementById('invNome').value.trim();
            const empresa   = document.getElementById('invEmpresa')?.value.trim() || '';
            const email     = document.getElementById('invEmail').value.trim();
            const telefone  = document.getElementById('invTelefone').value.trim();
            const interesse = document.getElementById('invServico')?.value.trim() || 'Consultoria';
            const mensagem  = document.getElementById('invMensagem').value.trim();
            const newsletter = document.getElementById('invNewsletter')?.checked || false;
            const website    = document.getElementById('invWebsite')?.value.trim() || '';
            const dados = { nome, empresa, email, telefone, interesse, mensagem };

            // ── Validação client-side (sem fallback: é corrigir o campo) ──
            if (!nome || !email || !telefone || !mensagem) {
                showFeedback('error', '⚠️ Por favor, preencha todos os campos obrigatórios (Nome, Telefone, E-mail e Mensagem).');
                return;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                showFeedback('error', '⚠️ Por favor, insira um e-mail válido.');
                return;
            }
            if (mensagem.length < 20) {
                showFeedback('error', '⚠️ A mensagem deve ter pelo menos 20 caracteres.');
                return;
            }

            // ── Envio para o backend (com timeout) ────────
            setLoading(true);
            const controller = new AbortController();
            const timer = setTimeout(function () { controller.abort(); }, ENVIO_TIMEOUT_MS);

            try {
                const response = await fetch('/api/contato', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nome, empresa, email, telefone, interesse, mensagem, newsletter, website }),
                    signal: controller.signal
                });

                const data = await response.json().catch(function () { return {}; });

                if (response.ok) {
                    showFeedback('success', '✓ Mensagem enviada com sucesso! Entraremos em contato em até 24 horas úteis.');
                    form.reset();
                } else {
                    // Erro do backend (ex.: 502 do e-mail): não perde o lead.
                    const erroMsg = data.erro || 'Erro ao enviar. Tente novamente.';
                    showErroComWhatsApp('⚠️ ' + erroMsg, dados);
                }

            } catch (err) {
                // Falha de rede, servidor indisponível ou timeout
                console.error('[contact.js] Erro de rede:', err);
                showErroComWhatsApp(
                    '⚠️ Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
                    dados
                );
            } finally {
                clearTimeout(timer);
                setLoading(false);
            }
        });
    }

});
}
