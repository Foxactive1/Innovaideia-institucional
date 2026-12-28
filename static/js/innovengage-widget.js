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
  var root=el("div",{id:"innovengage-root"});
  var toggle=el("button",{type:"button",className:"ie-toggle","aria-label":"Abrir assistente InNovaIdeia","aria-expanded":"false"},"✦");
  var panel=el("section",{className:"ie-panel",role:"dialog","aria-label":"Assistente InNovaIdeia"}); panel.hidden=true;
  var header=el("header",{className:"ie-header"});
  var brand=el("div",{className:"ie-brand"}); brand.appendChild(el("strong",{},"InNovaAssist")); brand.appendChild(el("small",{},"Assistente virtual · InNovaIdeia"));
  var close=el("button",{type:"button",className:"ie-close","aria-label":"Fechar"},"×");
  header.appendChild(brand); header.appendChild(close);
  var messages=el("div",{className:"ie-messages","aria-live":"polite"});
  var form=el("form",{className:"ie-form"});
  var input=el("input",{type:"text",maxlength:"2000",placeholder:"Como podemos ajudar?","aria-label":"Sua mensagem",required:""});
  var send=el("button",{type:"submit",className:"ie-send"},"Enviar");
  form.appendChild(input); form.appendChild(send);
  var leadToggle=el("button",{type:"button",className:"ie-lead-toggle"},"Quero solicitar um orçamento");
  var leadForm=el("form",{className:"ie-lead-form"}); leadForm.hidden=true;
  var leadName=el("input",{type:"text",maxlength:"120",placeholder:"Seu nome",required:"","aria-label":"Seu nome"});
  var leadEmail=el("input",{type:"email",maxlength:"254",placeholder:"Seu e-mail",required:"","aria-label":"Seu e-mail"});
  var leadPhone=el("input",{type:"tel",maxlength:"40",placeholder:"WhatsApp (opcional)","aria-label":"WhatsApp"});
  var leadCompany=el("input",{type:"text",maxlength:"160",placeholder:"Empresa (opcional)","aria-label":"Empresa"});
  var leadInterest=el("select",{"aria-label":"Assunto"});
  ["Consultoria","Desenvolvimento de sistemas","Inteligência artificial","Automação empresarial","CRM / ERP","E-commerce"].forEach(function(v){leadInterest.appendChild(el("option",{value:v},v));});
  var privacyLabel=el("label",{className:"ie-check"});
  var privacyCheck=el("input",{type:"checkbox",required:""});
  privacyLabel.appendChild(privacyCheck); privacyLabel.appendChild(document.createTextNode(" Li a Política de Privacidade e autorizo o uso dos dados para responder a esta solicitação."));
  var marketingLabel=el("label",{className:"ie-check"});
  var marketingCheck=el("input",{type:"checkbox"});
  marketingLabel.appendChild(marketingCheck); marketingLabel.appendChild(document.createTextNode(" Aceito receber novidades e ofertas (opcional)."));
  var leadSubmit=el("button",{type:"submit",className:"ie-send"},"Enviar solicitação");
  leadForm.appendChild(leadName); leadForm.appendChild(leadEmail); leadForm.appendChild(leadPhone); leadForm.appendChild(leadCompany);
  leadForm.appendChild(leadInterest); leadForm.appendChild(privacyLabel); leadForm.appendChild(marketingLabel); leadForm.appendChild(leadSubmit);
  var privacy=el("p",{className:"ie-privacy"});
  privacy.appendChild(document.createTextNode("Assistente com IA. Mensagens armazenadas para atendimento; expurgo programado para 30 dias. Evite dados sensíveis. "));
  privacy.appendChild(el("a",{href:"https://innovaideiainstitucional.vercel.app/privacidade",target:"_blank",rel:"noopener"},"Política de Privacidade"));
  panel.appendChild(header); panel.appendChild(messages); panel.appendChild(form); panel.appendChild(leadToggle); panel.appendChild(leadForm); panel.appendChild(privacy);
  root.appendChild(toggle); root.appendChild(panel); document.body.appendChild(root);
  function addMessage(text,kind){messages.appendChild(el("div",{className:"ie-message ie-"+kind},text));messages.scrollTop=messages.scrollHeight;}
  function setBusy(value){busy=value;input.disabled=value;send.disabled=value;send.textContent=value?"...":"Enviar";}
  function ensureSession(){
    if(sessionId)return Promise.resolve(sessionId);
    return post("/sessions",{source:"institutional_site"}).then(function(data){sessionId=data.session_id;post("/events",{session_id:sessionId,event_type:"widget_opened"}).catch(function(){});return sessionId;});
  }
  function openPanel(){
    panel.hidden=false;toggle.setAttribute("aria-expanded","true");input.focus();
    ensureSession().then(function(){if(!messages.children.length)addMessage("Olá! Sou o InNovaAssist. Posso ajudar com sistemas, IA, automação e soluções digitais. O que sua empresa precisa resolver?","bot");})
      .catch(function(){addMessage("Atendimento automatizado indisponível no momento. WhatsApp: https://wa.me/5516993117529","bot");});
  }
  function closePanel(){panel.hidden=true;toggle.setAttribute("aria-expanded","false");toggle.focus();}
  toggle.addEventListener("click",function(){if(panel.hidden)openPanel();else closePanel();});
  close.addEventListener("click",closePanel);
  form.addEventListener("submit",function(event){
    event.preventDefault();var message=input.value.trim();if(!message||busy)return;
    addMessage(message,"user");input.value="";setBusy(true);
    ensureSession().then(function(sid){return post("/chat",{session_id:sid,message:message});})
      .then(function(data){addMessage(data.reply,"bot");})
      .catch(function(){addMessage("Tivemos uma instabilidade. Tente novamente ou fale pelo WhatsApp: https://wa.me/5516993117529","bot");})
      .finally(function(){setBusy(false);input.focus();});
  });
  leadToggle.addEventListener("click",function(){leadForm.hidden=!leadForm.hidden;leadToggle.textContent=leadForm.hidden?"Quero solicitar um orçamento":"Fechar formulário";if(!leadForm.hidden)leadName.focus();});
  leadForm.addEventListener("submit",function(event){
    event.preventDefault();leadSubmit.disabled=true;leadSubmit.textContent="Enviando...";
    ensureSession().then(function(sid){return post("/leads",{
      session_id:sid,name:leadName.value,email:leadEmail.value,phone:leadPhone.value,
      company:leadCompany.value,interest:leadInterest.value,privacy_consent:privacyCheck.checked,
      marketing_opt_in:marketingCheck.checked
    });}).then(function(){
      post("/events",{session_id:sessionId,event_type:"lead_submitted"}).catch(function(){});addMessage("Solicitação recebida! A equipe da InNovaIdeia poderá entrar em contato pelos dados informados.","bot");
      leadForm.reset();leadForm.hidden=true;leadToggle.textContent="Quero solicitar um orçamento";
    }).catch(function(){addMessage("Não foi possível registrar sua solicitação. Confira os dados e tente novamente.","bot");})
      .finally(function(){leadSubmit.disabled=false;leadSubmit.textContent="Enviar solicitação";});
  });
  document.addEventListener("keydown",function(event){if(event.key==="Escape"&&!panel.hidden)closePanel();});
})();