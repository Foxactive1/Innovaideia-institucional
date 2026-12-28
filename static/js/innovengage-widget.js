(function () {
  "use strict";
  if (window.__INNOVAENGAGE_LOADED__) return;
  window.__INNOVAENGAGE_LOADED__ = true;
  var API = "https://innovaengage-api.onrender.com/api/v1";
  var sessionId = null, busy = false;
  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === "className") node.className = attrs[key]; else node.setAttribute(key, attrs[key]);
    });
    if (text) node.textContent = text;
    return node;
  }
  function post(path, data) {
    return fetch(API + path, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
      .then(function (r) { return r.json().then(function (body) { if (!r.ok) throw new Error(body.error || "request_failed"); return body; }); });
  }
  var root = el("div", {id:"innovengage-root"});
  var toggle = el("button", {type:"button",className:"ie-toggle","aria-label":"Abrir assistente InNovaIdeia","aria-expanded":"false"}, "✦");
  var panel = el("section", {className:"ie-panel",role:"dialog","aria-label":"Assistente InNovaIdeia"});
  panel.hidden = true;
  var header = el("header",{className:"ie-header"});
  var brand = el("div",{className:"ie-brand"});
  brand.appendChild(el("strong",{},"InNovaAssist"));
  brand.appendChild(el("small",{},"Assistente virtual · InNovaIdeia"));
  var close = el("button",{type:"button",className:"ie-close","aria-label":"Fechar"},"×");
  header.appendChild(brand); header.appendChild(close);
  var messages = el("div",{className:"ie-messages","aria-live":"polite"});
  var form = el("form",{className:"ie-form"});
  var input = el("input",{type:"text",maxlength:"2000",placeholder:"Como podemos ajudar?","aria-label":"Sua mensagem",required:""});
  var send = el("button",{type:"submit",className:"ie-send"},"Enviar");
  form.appendChild(input); form.appendChild(send);
  var privacy = el("p",{className:"ie-privacy"});
  privacy.appendChild(document.createTextNode("Assistente com IA. Evite dados sensíveis. "));
  privacy.appendChild(el("a",{href:"https://innovaideiainstitucional.vercel.app/privacidade",target:"_blank",rel:"noopener"},"Política de Privacidade"));
  panel.appendChild(header); panel.appendChild(messages); panel.appendChild(form); panel.appendChild(privacy);
  root.appendChild(toggle); root.appendChild(panel); document.body.appendChild(root);
  function addMessage(text, kind) {
    messages.appendChild(el("div",{className:"ie-message ie-"+kind},text));
    messages.scrollTop = messages.scrollHeight;
  }
  function setBusy(value) { busy=value; input.disabled=value; send.disabled=value; send.textContent=value?"...":"Enviar"; }
  function ensureSession() {
    if (sessionId) return Promise.resolve(sessionId);
    return post("/sessions",{source:"institutional_site"}).then(function (data) {
      sessionId=data.session_id;
      addMessage("Olá! Sou o InNovaAssist. Posso ajudar com sistemas, IA, automação e soluções digitais. O que sua empresa precisa resolver?","bot");
      return sessionId;
    });
  }
  function openPanel() {
    panel.hidden=false; toggle.setAttribute("aria-expanded","true"); input.focus();
    ensureSession().catch(function () { addMessage("Atendimento automatizado indisponível no momento. WhatsApp: https://wa.me/5516993117529","bot"); });
  }
  function closePanel() { panel.hidden=true; toggle.setAttribute("aria-expanded","false"); toggle.focus(); }
  toggle.addEventListener("click",function(){if(panel.hidden)openPanel();else closePanel();});
  close.addEventListener("click",closePanel);
  form.addEventListener("submit",function(event){
    event.preventDefault(); var message=input.value.trim(); if(!message||busy)return;
    addMessage(message,"user"); input.value=""; setBusy(true);
    ensureSession().then(function(sid){return post("/chat",{session_id:sid,message:message});})
      .then(function(data){addMessage(data.reply,"bot");})
      .catch(function(){addMessage("Tivemos uma instabilidade. Tente novamente ou fale pelo WhatsApp: https://wa.me/5516993117529","bot");})
      .finally(function(){setBusy(false);input.focus();});
  });
  document.addEventListener("keydown",function(event){if(event.key==="Escape"&&!panel.hidden)closePanel();});
})();