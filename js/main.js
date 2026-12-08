(function () {
  "use strict";
  var CONFIG = window.SITE_CONFIG || { planos: [] };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Só aceita links https, para evitar links perigosos (javascript:, http: etc.)
  function safeUrl(u) { return /^https:\/\/[^\s"'<>]+$/i.test(u || "") ? u : ""; }
  function ic(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var check = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12 10 17 19 7"/></svg>';
  function $(id) { return document.getElementById(id); }
  function suporteUrl(texto) {
    var wa = String(CONFIG.whatsapp || "").replace(/\D/g, "");
    if (wa.length >= 12) return "https://wa.me/" + wa + (texto ? "?text=" + encodeURIComponent(texto) : "");
    return "https://ig.me/m/" + encodeURIComponent(CONFIG.instagram || "fabricadecriadores");
  }

  /* ---------- Método ---------- */
  var pecas = [
    ["Gancho poderoso", "Conquiste a atenção do espectador nos primeiros três segundos.", '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
    ["Retenção", "Vídeos dinâmicos, sem pausas desnecessárias.", '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>'],
    ["Curiosidade", "Crie uma expectativa que faz o público assistir até o final.", '<circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16" y2="16"/>'],
    ["Humor e criatividade", "Memes, áudios em alta e situações inesperadas.", '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 1.5 2.4 2 4 2s3-.5 4-2"/><line x1="9" y1="9" x2="9" y2="10"/><line x1="15" y1="9" x2="15" y2="10"/>'],
    ["Interatividade", "Seguidores, comentários e presentes viram acontecimentos na live.", '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'],
    ["Conversão de seguidores", "Dê ao público um motivo real para seguir seu perfil.", '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/>'],
    ["Consistência", "Publique com regularidade e teste formatos diferentes.", '<rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/>'],
    ["Análise de métricas", "Acompanhe retenção, compartilhamentos e conversão de seguidores.", '<line x1="5" y1="20" x2="5" y2="12"/><line x1="12" y1="20" x2="12" y2="5"/><line x1="19" y1="20" x2="19" y2="9"/>'],
    ["Identidade própria", "Um formato que faz o público reconhecer você de cara.", '<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6L12 16.3 6.6 19.2l1.3-6-4.5-4 6-.6z"/>']
  ];
  var grid = $("grid9");
  if (grid) grid.innerHTML = pecas.map(function (p) {
    return '<div class="c9">' + ic(p[2]) + "<div><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></div></div>";
  }).join("");

  /* ---------- Planos ---------- */
  var plans = $("plans");
  if (plans) {
    plans.innerHTML = CONFIG.planos.map(function (p) {
      var cls = p.destaque ? "btn go" : "btn";
      return '<article class="plan' + (p.destaque ? " top" : "") + '">' +
        '<div class="row"><h3>' + esc(p.nome) + "</h3>" + (p.destaque ? '<span class="tag">Mais escolhido</span>' : "") + "</div>" +
        '<p class="who">' + esc(p.para) + "</p>" +
        '<div class="price">' + esc(p.preco) + "</div>" +
        "<ul>" + p.itens.map(function (i) { return "<li>" + check + "<span>" + esc(i) + "</span></li>"; }).join("") + "</ul>" +
        '<div class="buy"><button type="button" class="' + cls + '" data-pix="' + esc(p.id) + '">Pagar com Pix</button></div></article>';
    }).join("");
  }

  /* ---------- Pagamento Pix pelo Mercado Pago ---------- */
  var dlg = $("pix");
  var etapas = ["pix-email", "pix-pronto", "pix-pago", "pix-erro"];
  var atual = null;      // { plano, id, sig }
  var timer = null;
  var CHAVE = "fc_compra";

  function mostrar(etapa) {
    etapas.forEach(function (e) { var el = $(e); if (el) el.hidden = e !== etapa; });
  }
  function abrirDialogo() {
    if (dlg.open) return;
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }
  function fecharDialogo() {
    pararConsulta();
    if (dlg.close) dlg.close(); else dlg.removeAttribute("open");
  }
  function planoPorId(id) {
    return CONFIG.planos.filter(function (p) { return p.id === id; })[0];
  }
  function cabecalho(plano) {
    $("pix-plano").textContent = "Plano " + plano.nome;
    $("pix-valor").textContent = plano.preco;
  }
  function salvar(dados) {
    try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { /* sem armazenamento */ }
  }
  function lerSalvo() {
    try { var d = JSON.parse(localStorage.getItem(CHAVE) || "null"); return d && d.id && d.sig ? d : null; } catch (e) { return null; }
  }
  function erro(msg) {
    $("pix-erro-msg").textContent = msg;
    var s = $("pix-suporte");
    s.href = suporteUrl("Olá! Tive um problema para pagar no site da Fábrica de Criadores.");
    mostrar("pix-erro");
  }

  function abrirCompra(plano) {
    pararConsulta();
    atual = { plano: plano.id };
    cabecalho(plano);
    $("pix-form-msg").textContent = "";
    mostrar("pix-email");
    abrirDialogo();
    setTimeout(function () { var i = $("pix-email-input"); if (i) i.focus(); }, 50);
  }

  function gerarPix(email) {
    var btn = $("pix-gerar");
    btn.disabled = true; btn.textContent = "Gerando Pix...";
    fetch("/api/pix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plano: atual.plano, email: email })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
    }).then(function (res) {
      btn.disabled = false; btn.textContent = "Gerar Pix";
      if (!res.ok || !res.d.qr_code) {
        if (res.d && res.d.erro && /e-mail/i.test(res.d.erro)) { $("pix-form-msg").textContent = res.d.erro; return; }
        erro((res.d && res.d.erro) || "Não foi possível gerar o Pix agora. Tente de novo em instantes.");
        return;
      }
      atual.id = res.d.id; atual.sig = res.d.sig;
      salvar({ id: res.d.id, sig: res.d.sig, plano: atual.plano, quando: Date.now() });
      mostrarQr(res.d);
      iniciarConsulta();
    }).catch(function () {
      btn.disabled = false; btn.textContent = "Gerar Pix";
      erro("Sem conexão. Confira sua internet e tente de novo.");
    });
  }

  function mostrarQr(d) {
    var box = $("pix-qr");
    box.innerHTML = "";
    if (/^[A-Za-z0-9+/=]+$/.test(d.qr_code_base64 || "")) {
      var img = new Image();
      img.alt = "QR Code do Pix";
      img.width = 220; img.height = 220;
      img.src = "data:image/png;base64," + d.qr_code_base64;
      box.appendChild(img);
      box.hidden = false;
    } else {
      box.hidden = true;
    }
    $("pix-codigo").value = d.qr_code;
    $("pix-status").textContent = "";
    $("pix-aguardando").textContent = "Aguardando o pagamento. Esta tela atualiza sozinha.";
    mostrar("pix-pronto");
  }

  function iniciarConsulta() {
    pararConsulta();
    var tentativas = 0;
    function consultar() {
      tentativas++;
      fetch("/api/status?id=" + encodeURIComponent(atual.id) + "&sig=" + encodeURIComponent(atual.sig))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.status === "approved") { pararConsulta(); liberar(d); return; }
          if (d.status === "expired" || d.status === "cancelled" || d.status === "rejected") {
            pararConsulta();
            try { localStorage.removeItem(CHAVE); } catch (e) {}
            erro("Este Pix expirou. Feche e gere um novo, é rapidinho.");
            return;
          }
          if (d.status === "review") {
            pararConsulta();
            erro("Recebemos seu pagamento, mas ele precisa de uma conferência rápida. Fale com a gente que liberamos seu acesso.");
            return;
          }
          if (tentativas < 400) timer = setTimeout(consultar, 4000);
        })
        .catch(function () { if (tentativas < 400) timer = setTimeout(consultar, 6000); });
    }
    timer = setTimeout(consultar, 3000);
  }
  function pararConsulta() { if (timer) { clearTimeout(timer); timer = null; } }

  function liberar(d) {
    var plano = planoPorId(d.plano) || planoPorId(atual && atual.plano);
    if (plano) cabecalho(plano);
    var link = safeUrl(d.download);
    var a = $("pix-baixar");
    if (link) {
      a.href = link; a.hidden = false;
      $("pix-pago-msg").textContent = "Pagamento aprovado! Baixe agora o seu material. Guarde o arquivo no seu celular ou computador.";
    } else {
      a.hidden = true;
      $("pix-pago-msg").textContent = "Pagamento aprovado! Fale com a gente para receber o seu material agora.";
    }
    $("pix-pago-suporte").href = suporteUrl("Olá! Paguei o plano " + (plano ? plano.nome : "") + " da Fábrica de Criadores e preciso de ajuda.");
    mostrar("pix-pago");
    abrirDialogo();
  }
  // Depois que o cliente clica em baixar, o aviso não abre de novo a cada visita
  var baixar = $("pix-baixar");
  if (baixar) baixar.addEventListener("click", function () {
    var s = lerSalvo();
    if (s) { s.visto = true; salvar(s); }
  });

  if (plans) plans.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-pix]");
    if (!b) return;
    var plano = planoPorId(b.getAttribute("data-pix"));
    if (plano) abrirCompra(plano);
  });
  var form = $("pix-form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = $("pix-email-input").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $("pix-form-msg").textContent = "Digite um e-mail válido."; return; }
    $("pix-form-msg").textContent = "";
    gerarPix(email);
  });
  var copiar = $("pix-copiar");
  if (copiar) copiar.addEventListener("click", function () {
    var campo = $("pix-codigo"), st = $("pix-status");
    var ok = function () { st.textContent = "Código copiado. Cole no app do seu banco, na opção Pix Copia e Cola."; };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(campo.value).then(ok, function () { campo.select(); st.textContent = "Selecione o código e copie."; });
    } else {
      campo.select();
      try { document.execCommand("copy"); ok(); } catch (err) { st.textContent = "Selecione o código e copie."; }
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-fechar]"), function (b) { b.addEventListener("click", fecharDialogo); });
  if (dlg) {
    dlg.addEventListener("click", function (e) { if (e.target === dlg) fecharDialogo(); });
    dlg.addEventListener("close", pararConsulta);
  }

  // Quem pagou e fechou a página: ao voltar, confere a última compra deste aparelho (até 2 dias)
  var salvo = lerSalvo();
  if (salvo && !salvo.visto && Date.now() - (salvo.quando || 0) < 2 * 864e5) {
    fetch("/api/status?id=" + encodeURIComponent(salvo.id) + "&sig=" + encodeURIComponent(salvo.sig))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.status === "approved") { atual = { plano: salvo.plano, id: salvo.id, sig: salvo.sig }; liberar(d); }
        else if (d.status !== "pending") { try { localStorage.removeItem(CHAVE); } catch (e) {} }
      }).catch(function () {});
  }

  /* ---------- Depoimentos ---------- */
  function safePath(u) { return /^(videos|img)\/[A-Za-z0-9._\-\/]+$/.test(u || "") && u.indexOf("..") < 0 ? u : ""; }
  var depoEl = $("depo");
  function cartaoVideo(src, nome, perfil, capa) {
    return '<figure class="vid"><video controls playsinline preload="metadata"' + (capa ? ' poster="' + esc(capa) + '"' : "") +
      ' src="' + esc(src) + '" aria-label="Depoimento de ' + esc(nome || "cliente") + '"></video>' +
      "<p>" + esc(nome || "") + (perfil ? "<span>" + esc(perfil) + "</span>" : "") + "</p></figure>";
  }
  function desenharDepoimentos(enviados) {
    if (!depoEl) return;
    var fixos = (CONFIG.depoimentos || []).filter(function (d) { return safePath(d.video); })
      .map(function (d) { return cartaoVideo(d.video, d.nome, d.perfil, safePath(d.capa)); });
    var online = (enviados || []).filter(function (d) { return /^[0-9a-f-]{36}$/.test(d.id || ""); })
      .map(function (d) { return cartaoVideo("/api/video?id=" + d.id, d.nome, d.perfil, ""); });
    var todos = online.concat(fixos);
    if (todos.length) {
      depoEl.className = "depo";
      depoEl.innerHTML = todos.join("");
    } else {
      depoEl.className = "";
      depoEl.innerHTML = '<div class="depo-vazio"><div class="fone" aria-hidden="true"><svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>' +
        "<div><h3>Os primeiros depoimentos chegam em breve</h3><p>Aplicou o método e viu diferença no seu perfil? Grave um vídeo curto contando como foi e envie aqui mesmo. Depois de aprovado, ele aparece nesta seção.</p>" +
        '<div class="ctas"><button type="button" class="btn go" data-depo-abrir>Enviar meu depoimento</button></div></div></div>';
    }
  }
  desenharDepoimentos([]);
  fetch("/api/depoimentos").then(function (r) { return r.ok ? r.json() : []; })
    .then(function (l) { if (Array.isArray(l) && l.length) desenharDepoimentos(l); }).catch(function () {});

  /* ---------- Envio de depoimento ---------- */
  var dDlg = $("depo-dlg");
  var MAX = 60 * 1024 * 1024;
  function dEtapa(e) { ["depo-form-box", "depo-enviando", "depo-ok"].forEach(function (x) { $(x).hidden = x !== e; }); }
  function abrirDepo() {
    dEtapa("depo-form-box"); $("depo-msg").textContent = "";
    if (typeof dDlg.showModal === "function") dDlg.showModal(); else dDlg.setAttribute("open", "");
  }
  function fecharDepo() { if (dDlg.close) dDlg.close(); else dDlg.removeAttribute("open"); }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-depo-abrir]")) abrirDepo();
    if (e.target.closest("[data-depo-fechar]")) fecharDepo();
  });
  if (dDlg) dDlg.addEventListener("click", function (e) { if (e.target === dDlg) fecharDepo(); });
  function tipoDo(f) {
    if (/^video\/(mp4|quicktime|webm)$/.test(f.type)) return f.type;
    var ext = (f.name.split(".").pop() || "").toLowerCase();
    return { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" }[ext] || "";
  }
  function api(url, opt) {
    return fetch(url, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.erro || "Falha no envio."); return d; });
    });
  }
  var dForm = $("depo-form");
  if (dForm) dForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("depo-msg");
    var nome = $("depo-nome").value.trim(), perfil = $("depo-perfil").value.trim();
    var arq = $("depo-arquivo").files[0], autorizo = $("depo-autorizo").checked;
    if (!nome) { msg.textContent = "Escreva o seu nome."; return; }
    if (!arq) { msg.textContent = "Escolha o vídeo."; return; }
    var tipo = tipoDo(arq);
    if (!tipo) { msg.textContent = "Envie um vídeo em MP4, MOV ou WEBM."; return; }
    if (arq.size > MAX) { msg.textContent = "O vídeo pode ter no máximo 60 MB. Grave um vídeo mais curto (até 1 minuto)."; return; }
    if (!autorizo) { msg.textContent = "Marque a autorização para publicar o vídeo."; return; }
    msg.textContent = "";
    dEtapa("depo-enviando");
    var barra = $("depo-barra"), txt = $("depo-progresso");
    barra.value = 0; txt.textContent = "Enviando 0%";
    api("/api/depoimento/iniciar", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome: nome, perfil: perfil, tipo: tipo, tamanho: arq.size, autorizo: true }) })
      .then(function (ini) {
        var n = 0;
        function proxima() {
          if (n >= ini.partes) return Promise.resolve();
          var pedaco = arq.slice(n * ini.parte, Math.min((n + 1) * ini.parte, arq.size));
          var url = "/api/depoimento/parte?id=" + encodeURIComponent(ini.id) + "&token=" + encodeURIComponent(ini.token) + "&n=" + n;
          return api(url, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: pedaco })
            .then(function () {
              n++; var pct = Math.round(n / ini.partes * 100);
              barra.value = pct; txt.textContent = "Enviando " + pct + "%";
              return proxima();
            });
        }
        return proxima().then(function () {
          return api("/api/depoimento/finalizar", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: ini.id, token: ini.token }) });
        });
      })
      .then(function () { dForm.reset(); dEtapa("depo-ok"); })
      .catch(function (err) { dEtapa("depo-form-box"); msg.textContent = err.message || "Não foi possível enviar. Tente de novo."; });
  });

  /* ---------- Perguntas ---------- */
  var faq = [
    ["Como funciona o pagamento?", "Escolha o plano, toque em Pagar com Pix e informe seu e-mail. Aparece um QR Code e um código Pix Copia e Cola com o valor certo. Pague pelo app do seu banco e deixe a página aberta."],
    ["Como recebo o acesso?", "Assim que o Pix é aprovado, o botão para baixar o seu material aparece na hora, na mesma tela. Não precisa mandar comprovante."],
    ["Fechei a página antes de baixar. E agora?", "Abra o site de novo no mesmo aparelho: o download aparece sozinho. Se não aparecer, fale com a gente com o comprovante do Pix que liberamos seu acesso."],
    ["É seguro pagar?", "Sim. O Pix é processado pelo Mercado Pago e pago pelo app do seu banco. Este site não guarda nenhum dado de pagamento."],
    ["Serve só para o TikTok?", "O foco é o TikTok, mas gancho, retenção e conversão funcionam também no Instagram Reels, no YouTube Shorts e em lives."],
    ["Vocês garantem que eu vou viralizar?", "Não. Nenhuma estratégia garante viralização. O método aumenta suas chances porque melhora o que o algoritmo e o público valorizam: atenção, tempo assistido e interação."],
    ["E se eu me arrepender?", "Você tem 7 dias após a compra para desistir e pedir o dinheiro de volta, conforme o Código de Defesa do Consumidor. É só falar com a gente."]
  ];
  var faqEl = $("faq");
  if (faqEl) faqEl.innerHTML = faq.map(function (f) {
    return "<details><summary>" + esc(f[0]) + "</summary><div><p>" + esc(f[1]) + "</p></div></details>";
  }).join("");

  /* ---------- WhatsApp, menu e outros ---------- */
  var wa = String(CONFIG.whatsapp || "").replace(/\D/g, "");
  var waEl = $("wa");
  if (waEl && wa.length >= 12) { waEl.href = "https://wa.me/" + wa; waEl.hidden = false; }

  var menu = $("menu"), nav = $("nav");
  if (menu && nav) {
    menu.addEventListener("click", function () {
      var o = nav.classList.toggle("open");
      menu.setAttribute("aria-expanded", String(o));
      menu.setAttribute("aria-label", o ? "Fechar menu" : "Abrir menu");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) { nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); }
    });
  }

  function openLegal() {
    var id = location.hash.slice(1);
    if (id === "termos" || id === "privacidade") {
      var d = $(id);
      if (d) { d.open = true; d.scrollIntoView(); }
    }
  }
  window.addEventListener("hashchange", openLegal);
  openLegal();

  var ano = $("ano");
  if (ano) ano.textContent = new Date().getFullYear();
})();
