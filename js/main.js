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
    return tiktokUrl();
  }
  function tiktokArroba() { return String(CONFIG.tiktok || "").trim().replace(/^@/, "").replace(/[^A-Za-z0-9._]/g, ""); }
  function tiktokUrl() { var t = tiktokArroba(); return t ? "https://www.tiktok.com/@" + t : ""; }
  // Links do TikTok da Fábrica: só aparecem quando o @ está em js/config.js
  (function () {
    var t = tiktokArroba();
    Array.prototype.forEach.call(document.querySelectorAll("[data-tiktok]"), function (a) {
      if (!t) { a.hidden = true; return; }
      a.href = tiktokUrl(); a.textContent = "@" + t; a.hidden = false;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-tiktok-arroba]"), function (el) { if (t) el.textContent = "TikTok @" + t; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-tiktok-sep]"), function (el) { el.hidden = !t; });
  })();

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
        (p.de ? '<div class="price-de">de <s>' + esc(p.de) + "</s> por</div>" : "") +
        '<div class="price">' + esc(p.preco) + "</div>" +
        "<ul>" + p.itens.map(function (i) { return "<li>" + check + "<span>" + esc(i) + "</span></li>"; }).join("") + "</ul>" +
        '<div class="buy"><button type="button" class="' + cls + '" data-pix="' + esc(p.id) + '">Pagar com Pix</button></div></article>';
    }).join("");
  }

  /* ---------- Conta (login com Google) ---------- */
  var sessao = { logado: false };
  var depoisDoLogin = null;
  var lDlg = $("login-dlg");
  function abrirLogin(motivo, acao) {
    depoisDoLogin = acao || null;
    $("login-motivo").textContent = motivo || "Entre para acessar o seu painel de criador.";
    $("login-msg").textContent = "";
    if (typeof lDlg.showModal === "function") lDlg.showModal(); else lDlg.setAttribute("open", "");
    prepararGoogle();
  }
  function fecharLogin() { if (lDlg.close) lDlg.close(); else lDlg.removeAttribute("open"); }
  if (lDlg) lDlg.addEventListener("click", function (e) { if (e.target === lDlg || e.target.closest("[data-login-fechar]")) fecharLogin(); });

  var googlePronto = false;
  function prepararGoogle() {
    var box = $("login-google");
    if (!sessao.googleClientId) { $("login-msg").textContent = "O login com Google ainda está sendo configurado. Volte em instantes."; return; }
    function desenhar() {
      if (!window.google || !google.accounts || !google.accounts.id) return;
      if (!googlePronto) {
        google.accounts.id.initialize({ client_id: sessao.googleClientId, callback: aoEntrar, ux_mode: "popup", context: "signin" });
        googlePronto = true;
      }
      box.innerHTML = "";
      google.accounts.id.renderButton(box, { theme: "filled_black", size: "large", shape: "pill", text: "continue_with", locale: "pt-BR", width: 280 });
    }
    if (window.google && google.accounts) { desenhar(); return; }
    if (!document.getElementById("gsi")) {
      var s = document.createElement("script");
      s.id = "gsi"; s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = desenhar;
      s.onerror = function () { $("login-msg").textContent = "Não foi possível carregar o login do Google. Confira sua internet."; };
      document.head.appendChild(s);
    }
  }
  function aoEntrar(resp) {
    $("login-msg").textContent = "Entrando...";
    fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential: resp.credential }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) { $("login-msg").textContent = res.d.erro || "Não foi possível entrar."; return; }
        return carregarSessao().then(function () {
          fecharLogin();
          var acao = depoisDoLogin; depoisDoLogin = null;
          if (acao) acao();
        });
      })
      .catch(function () { $("login-msg").textContent = "Sem conexão. Tente de novo."; });
  }
  function carregarSessao() {
    return fetch("/api/sessao").then(function (r) { return r.json(); }).then(function (d) {
      sessao = d || { logado: false };
      desenharConta();
    }).catch(function () { desenharConta(); });
  }
  function desenharConta() {
    var a = $("conta-btn");
    if (!a) return;
    var adm = $("admin-btn");
    if (adm) adm.hidden = !(sessao.logado && sessao.admin);
    var afi = $("afiliado-btn");
    if (afi) afi.hidden = !(sessao.logado && sessao.afiliado);
    var afiliar = $("afiliar-btn");
    if (afiliar) afiliar.textContent = sessao.logado && sessao.afiliado ? "Ver minhas vendas" : "Quero ser afiliado";
    if (sessao.logado) {
      a.textContent = "Meu painel";
      a.setAttribute("href", "painel.html");
      a.removeAttribute("data-entrar");
    } else {
      a.textContent = "Entrar";
      a.setAttribute("href", "#entrar");
      a.setAttribute("data-entrar", "");
    }
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-entrar]");
    if (!b) return;
    e.preventDefault();
    abrirLogin();
  });
  carregarSessao().then(function () {
    if (location.hash === "#entrar" && !sessao.logado) abrirLogin();
  });

  /* ---------- Pagamento Pix pelo Mercado Pago ---------- */
  var dlg = $("pix");
  var etapas = ["pix-resumo", "pix-gerando", "pix-pronto", "pix-pago", "pix-erro"];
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
  function esquecer() { try { localStorage.removeItem(CHAVE); } catch (e) {} }
  function erro(msg) {
    $("pix-erro-msg").textContent = msg;
    var sup = suporteUrl("Olá! Tive um problema para pagar no site da Fábrica de Criadores.");
    $("pix-suporte").hidden = !sup; if (sup) $("pix-suporte").href = sup;
    mostrar("pix-erro");
  }

  function abrirCompra(plano) {
    if (!sessao.logado) {
      abrirLogin("Entre com a sua conta Google para comprar o " + plano.nome + ". O painel fica liberado nessa conta.", function () { abrirCompra(plano); });
      return;
    }
    pararConsulta();
    atual = { plano: plano.id, cupom: null };
    cabecalho(plano);
    $("cupom-input").value = lerRef();
    $("cupom-msg").textContent = "";
    $("cupom-msg").className = "msg";
    mostrar("pix-resumo");
    abrirDialogo();
    if ($("cupom-input").value) aplicarCupom();
  }

  /* ---------- Cupom de desconto e link de indicação ---------- */
  function lerRef() {
    try { var r = JSON.parse(localStorage.getItem("fc_ref") || "null"); return r && Date.now() - r.em < 30 * 864e5 ? r.codigo : ""; } catch (e) { return ""; }
  }
  (function guardarRef() {
    var m = /[?&]ref=([A-Za-z0-9_-]{3,24})/.exec(location.search);
    if (!m) return;
    try { localStorage.setItem("fc_ref", JSON.stringify({ codigo: m[1].toUpperCase(), em: Date.now() })); } catch (e) {}
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
  })();
  function precoBR(v) { return "R$ " + Number(v).toFixed(2).replace(".", ","); }
  function aplicarCupom() {
    var codigo = $("cupom-input").value.trim(), msg = $("cupom-msg"), plano = planoPorId(atual.plano);
    if (!codigo) { atual.cupom = null; cabecalho(plano); msg.textContent = ""; return; }
    msg.className = "msg"; msg.textContent = "Conferindo o cupom...";
    fetch("/api/cupom", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: codigo, plano: atual.plano }) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) { atual.cupom = null; cabecalho(plano); msg.className = "msg"; msg.textContent = res.d.erro || "Cupom inválido."; return; }
        atual.cupom = res.d.codigo;
        msg.className = "msg ok";
        if (res.d.desconto > 0) {
          $("pix-valor").innerHTML = '<s class="de">' + precoBR(res.d.original) + "</s> " + precoBR(res.d.valor);
          msg.textContent = "Cupom " + res.d.codigo + " aplicado: " + res.d.desconto + "% de desconto.";
        } else { cabecalho(plano); msg.textContent = "Cupom " + res.d.codigo + " aplicado."; }
      }).catch(function () { msg.textContent = "Sem conexão para conferir o cupom."; });
  }
  var cupomBtn = $("cupom-aplicar");
  if (cupomBtn) cupomBtn.addEventListener("click", aplicarCupom);
  var cupomIn = $("cupom-input");
  if (cupomIn) cupomIn.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); aplicarCupom(); } });
  var gerarBtn = $("pix-gerar");
  if (gerarBtn) gerarBtn.addEventListener("click", function () {
    var digitado = $("cupom-input").value.trim().toUpperCase();
    if (digitado && digitado !== atual.cupom) { aplicarCupom(); $("cupom-msg").textContent = "Toque em Aplicar e confira o cupom antes de gerar o Pix."; return; }
    mostrar("pix-gerando");
    gerarPix();
  });

  function gerarPix() {
    fetch("/api/pix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plano: atual.plano, cupom: atual.cupom || undefined })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
    }).then(function (res) {
      if (res.d && res.d.login) {
        fecharDialogo(); sessao.logado = false; desenharConta();
        var p = planoPorId(atual.plano);
        abrirLogin("Sua sessão expirou. Entre de novo para continuar.", function () { abrirCompra(p); });
        return;
      }
      if (res.d && res.d.cupomInvalido) {
        atual.cupom = null; cabecalho(planoPorId(atual.plano));
        $("cupom-msg").textContent = res.d.erro; mostrar("pix-resumo"); return;
      }
      if (!res.ok || !res.d.qr_code) {
        erro((res.d && res.d.erro) || "Não foi possível gerar o Pix agora. Tente de novo em instantes.");
        return;
      }
      atual.id = res.d.id; atual.sig = res.d.sig;
      salvar({ id: res.d.id, sig: res.d.sig, plano: atual.plano, quando: Date.now() });
      mostrarQr(res.d);
      iniciarConsulta();
    }).catch(function () {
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
          if (d.status === "approved") { pararConsulta(); esquecer(); liberar(d); return; }
          if (d.status === "expired" || d.status === "cancelled" || d.status === "rejected") {
            pararConsulta(); esquecer();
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
    $("pix-pago-msg").textContent = "Pagamento aprovado! O painel " + (plano ? plano.nome : "do seu plano") + " já está liberado na sua conta.";
    var sup2 = suporteUrl("Olá! Paguei o plano " + (plano ? plano.nome : "") + " da Fábrica de Criadores e preciso de ajuda.");
    $("pix-pago-suporte").hidden = !sup2; if (sup2) $("pix-pago-suporte").href = sup2;
    mostrar("pix-pago");
    abrirDialogo();
  }

  if (plans) plans.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-pix]");
    if (!b) return;
    var plano = planoPorId(b.getAttribute("data-pix"));
    if (plano) abrirCompra(plano);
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

  // Quem pagou e fechou a página antes da aprovação: ao voltar, confere a última compra (até 2 dias)
  var salvo = lerSalvo();
  if (salvo && Date.now() - (salvo.quando || 0) < 2 * 864e5) {
    fetch("/api/status?id=" + encodeURIComponent(salvo.id) + "&sig=" + encodeURIComponent(salvo.sig))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.status === "approved") { esquecer(); atual = { plano: salvo.plano, id: salvo.id, sig: salvo.sig }; liberar(d); }
        else if (d.status !== "pending") esquecer();
      }).catch(function () {});
  }

  /* ---------- Depoimentos (só de quem comprou) ---------- */
  function safePath(u) { return /^(videos|img)\/[A-Za-z0-9._\-\/]+$/.test(u || "") && u.indexOf("..") < 0 ? u : ""; }
  var depoEl = $("depo");
  var selo = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12 10 17 19 7"/></svg>';
  function rodape(nome, perfil, planoNome) {
    return "<p>" + esc(nome || "") + (perfil ? "<span>" + esc(perfil) + "</span>" : "") +
      (planoNome ? '<em class="compra">' + selo + "Comprou o " + esc(planoNome) + "</em>" : "") + "</p>";
  }
  function cartaoVideo(src, d, capa) {
    return '<figure class="vid"><video controls playsinline preload="metadata"' + (capa ? ' poster="' + esc(capa) + '"' : "") +
      ' src="' + esc(src) + '" aria-label="Depoimento de ' + esc(d.nome || "cliente") + '"></video>' +
      (d.texto ? '<blockquote class="vid-txt">“' + esc(d.texto) + '”</blockquote>' : "") +
      rodape(d.nome, d.perfil, d.planoNome) + "</figure>";
  }
  function cartaoTexto(d) {
    return '<figure class="vid txt"><blockquote>“' + esc(d.texto) + '”</blockquote>' + rodape(d.nome, d.perfil, d.planoNome) + "</figure>";
  }
  function desenharDepoimentos(enviados) {
    if (!depoEl) return;
    var fixos = (CONFIG.depoimentos || []).filter(function (d) { return safePath(d.video); })
      .map(function (d) { return cartaoVideo(d.video, d, safePath(d.capa)); });
    var online = (enviados || []).filter(function (d) { return /^[0-9a-f-]{36}$/.test(d.id || ""); })
      .map(function (d) { return d.video ? cartaoVideo("/api/video?id=" + d.id, d, "") : cartaoTexto(d); });
    var todos = online.concat(fixos);
    if (todos.length) {
      depoEl.className = "depo";
      depoEl.innerHTML = todos.join("");
    } else {
      depoEl.className = "";
      depoEl.innerHTML = '<div class="depo-vazio"><div class="fone" aria-hidden="true"><svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>' +
        "<div><h3>Os primeiros depoimentos chegam em breve</h3><p>Aqui só aparecem depoimentos de quem comprou um plano. Já é aluno? Conte como foi, por escrito ou em vídeo. Depois de aprovado, ele aparece nesta seção.</p>" +
        '<div class="ctas"><button type="button" class="btn go" data-depo-abrir>Enviar meu depoimento</button></div></div></div>';
    }
  }
  desenharDepoimentos([]);
  fetch("/api/depoimentos").then(function (r) { return r.ok ? r.json() : []; })
    .then(function (l) { if (Array.isArray(l) && l.length) desenharDepoimentos(l); }).catch(function () {});

  /* ---------- Quero ser afiliado ---------- */
  var aDlg = $("afi-dlg");
  function aEtapa(e) { ["afi-form-box", "afi-ok", "afi-ja"].forEach(function (x) { $(x).hidden = x !== e; }); }
  function abrirAfiDialogo() { if (typeof aDlg.showModal === "function") aDlg.showModal(); else aDlg.setAttribute("open", ""); }
  function fecharAfi() { if (aDlg.close) aDlg.close(); else aDlg.removeAttribute("open"); }
  function abrirAfiliar() {
    if (!sessao.logado) { abrirLogin("Entre com a sua conta Google para pedir para ser afiliado.", abrirAfiliar); return; }
    if (sessao.afiliado) { aEtapa("afi-ja"); abrirAfiDialogo(); return; }
    fetch("/api/quero-afiliado").then(function (r) { return r.json(); }).then(function (d) {
      if (d.afiliado) { aEtapa("afi-ja"); }
      else if (d.status === "pendente") { $("afi-ok-txt").textContent = "Seu pedido já foi enviado e está em análise. Quando for aprovado, o botão \"Minhas vendas\" aparece no topo do site."; aEtapa("afi-ok"); }
      else {
        var u = sessao.usuario || {};
        $("afi-quem").textContent = (u.nome || "") + (u.nome ? " · " : "") + (u.email || "");
        $("afi-msg").textContent = ""; aEtapa("afi-form-box");
      }
      abrirAfiDialogo();
    }).catch(function () { aEtapa("afi-form-box"); abrirAfiDialogo(); });
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-afiliar]")) { e.preventDefault(); abrirAfiliar(); }
    if (e.target.closest("[data-afi-fechar]")) fecharAfi();
  });
  if (aDlg) aDlg.addEventListener("click", function (e) { if (e.target === aDlg) fecharAfi(); });
  var afiForm = $("afi-form");
  if (afiForm) afiForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("afi-msg"), btn = afiForm.querySelector("button[type=submit]");
    var tiktok = $("afi-tiktok").value.trim();
    if (tiktok.replace(/^@/, "").length < 2) { msg.textContent = "Digite o @ do seu TikTok."; return; }
    if (!$("afi-aceito").checked) { msg.textContent = "Marque que você leu as regras do programa."; return; }
    msg.textContent = "Enviando..."; btn.disabled = true;
    fetch("/api/quero-afiliado", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tiktok: tiktok, aceito: true }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) { msg.textContent = res.d.erro || "Não deu para enviar. Tente de novo."; return; }
        afiForm.reset();
        $("afi-ok-txt").textContent = "Recebemos o seu pedido! Quando for aprovado, o botão \"Minhas vendas\" aparece no topo do site com o seu cupom.";
        aEtapa("afi-ok");
      }).catch(function () { btn.disabled = false; msg.textContent = "Sem conexão. Tente de novo."; });
  });

  /* ---------- Envio de depoimento ---------- */
  var dDlg = $("depo-dlg");
  var MAX = 60 * 1024 * 1024;
  function dEtapa(e) { ["depo-form-box", "depo-enviando", "depo-ok", "depo-sem-compra"].forEach(function (x) { $(x).hidden = x !== e; }); }
  function abrirDepoDialogo() { if (typeof dDlg.showModal === "function") dDlg.showModal(); else dDlg.setAttribute("open", ""); }
  function abrirDepo() {
    if (!sessao.logado) {
      abrirLogin("Entre com a conta Google da sua compra para enviar um depoimento.", abrirDepo);
      return;
    }
    if (!sessao.compras || !sessao.compras.length) { dEtapa("depo-sem-compra"); abrirDepoDialogo(); return; }
    var u = sessao.usuario || {};
    $("depo-quem").textContent = (u.nome || u.email || "") + " · cliente " + sessao.compras[0].nome;
    dEtapa("depo-form-box"); $("depo-msg").textContent = "";
    abrirDepoDialogo();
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
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var er = new Error(d.erro || "Falha no envio."); er.login = d.login; er.semCompra = d.semCompra; throw er; }
        return d;
      });
    });
  }
  var dForm = $("depo-form");
  if (dForm) dForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("depo-msg");
    var texto = $("depo-texto").value.trim(), perfil = $("depo-perfil").value.trim();
    var arq = $("depo-arquivo").files[0], autorizo = $("depo-autorizo").checked;
    if (!arq && texto.length < 20) { msg.textContent = "Escreva pelo menos uma frase ou escolha um vídeo."; return; }
    var tipo = "";
    if (arq) {
      tipo = tipoDo(arq);
      if (!tipo) { msg.textContent = "Envie um vídeo em MP4, MOV ou WEBM."; return; }
      if (arq.size > MAX) { msg.textContent = "O vídeo pode ter no máximo 60 MB. Grave um vídeo mais curto (até 1 minuto)."; return; }
    }
    if (!autorizo) { msg.textContent = "Marque a autorização para publicar o depoimento."; return; }
    msg.textContent = "";
    var corpo = { texto: texto, perfil: perfil, autorizo: true };
    var envio;
    if (!arq) {
      envio = api("/api/depoimento/texto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    } else {
      dEtapa("depo-enviando");
      var barra = $("depo-barra"), txt = $("depo-progresso");
      barra.value = 0; txt.textContent = "Enviando 0%";
      corpo.tipo = tipo; corpo.tamanho = arq.size;
      envio = api("/api/depoimento/iniciar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })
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
        });
    }
    envio.then(function () { dForm.reset(); dEtapa("depo-ok"); })
      .catch(function (err) {
        if (err.login) { fecharDepo(); sessao.logado = false; desenharConta(); abrirLogin("Sua sessão expirou. Entre de novo para enviar o depoimento.", abrirDepo); return; }
        if (err.semCompra) { dEtapa("depo-sem-compra"); return; }
        dEtapa("depo-form-box"); msg.textContent = err.message || "Não foi possível enviar. Tente de novo.";
      });
  });

  /* ---------- Perguntas ---------- */
  var faq = [
    ["Como funciona a compra?", "Entre com a sua conta Google, escolha o plano e toque em Pagar com Pix. Aparece um QR Code e um código Pix Copia e Cola com o valor certo. Pague pelo app do seu banco."],
    ["Como acesso o conteúdo?", "Assim que o Pix é aprovado, o painel do seu plano é liberado na sua conta. É só tocar em Meu painel, no topo do site, de qualquer aparelho, entrando com a mesma conta Google."],
    ["Paguei e fechei a página. E agora?", "Sem problema: o acesso fica salvo na sua conta. Entre no site com a mesma conta Google e abra Meu painel. Se não aparecer em alguns minutos, fale com a gente com o comprovante do Pix."],
    ["É seguro pagar?", "Sim. O Pix é processado pelo Mercado Pago e pago pelo app do seu banco. Este site não guarda nenhum dado de pagamento."],
    ["O Criador Pro inclui o Iniciante?", "Sim. O Criador Pro libera também os módulos do Criador Iniciante, e o Criador Supremo libera os três painéis."],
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
