(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var cadeado = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  var dados = null, planoAtual = null, moduloAtual = null, marca = "";
  var PRECOS = { start: "R$ 24,99", pro: "R$ 49,99", live: "R$ 99,99" };

  function lerHash() {
    var m = /^#([a-z]+)(?:-([a-z0-9]+))?$/.exec(location.hash || "");
    return m ? { plano: m[1], modulo: m[2] || null } : {};
  }

  function abas() {
    $("abas").innerHTML = dados.planos.map(function (p) {
      var ativo = p.id === planoAtual.id;
      return '<button type="button" role="tab" class="aba' + (ativo ? " ativa" : "") + (p.liberado ? "" : " trancada") + '" aria-selected="' + ativo + '" data-plano="' + esc(p.id) + '">' +
        (p.liberado ? "" : cadeado) + "<span>" + esc(p.nome) + "</span></button>";
    }).join("");
  }

  function lista() {
    var p = planoAtual;
    $("mods").innerHTML = p.modulos.map(function (m, i) {
      var ativo = moduloAtual && m.id === moduloAtual.id;
      return '<button type="button" class="mod-item' + (ativo ? " ativo" : "") + (p.liberado ? "" : " trancado") + '" data-mod="' + esc(m.id) + '"' + (ativo ? ' aria-current="true"' : "") + ">" +
        '<span class="mod-n">' + (p.liberado ? String(i + 1).padStart(2, "0") : cadeado) + "</span><span>" + esc(m.titulo) + "</span></button>";
    }).join("");
  }

  function conteudo() {
    var el = $("mod"), p = planoAtual;
    if (!p.liberado) {
      el.innerHTML = '<div class="trancado-box">' + cadeado.replace('width="16" height="16"', 'width="40" height="40"') +
        "<h2>Painel " + esc(p.nome) + "</h2><p>Este painel ainda não está liberado na sua conta. Ele tem " + p.modulos.length + " módulos" +
        (p.id !== "start" ? " e libera também os painéis dos planos anteriores" : "") + ".</p>" +
        '<a class="btn go" href="/#planos">Liberar por ' + esc(PRECOS[p.id] || "") + "</a></div>";
      return;
    }
    if (!moduloAtual) { el.innerHTML = ""; return; }
    // O conteúdo vem do próprio servidor da Fábrica, só para quem comprou
    el.innerHTML = '<div class="marca" aria-hidden="true"></div>' + moduloAtual.html +
      navegacao();
    var mk = el.querySelector(".marca");
    var linha = Array(6).join(esc(marca) + " · ");
    mk.innerHTML = Array(40).join("<span>" + linha + "</span>");
  }

  function navegacao() {
    var mods = planoAtual.modulos, i = mods.indexOf(moduloAtual);
    var ant = mods[i - 1], prox = mods[i + 1];
    return '<div class="mod-nav">' +
      (ant ? '<button type="button" class="btn" data-mod="' + esc(ant.id) + '">← ' + esc(ant.titulo) + "</button>" : "<span></span>") +
      (prox ? '<button type="button" class="btn go" data-mod="' + esc(prox.id) + '">' + esc(prox.titulo) + " →</button>" : "") +
      "</div>";
  }

  function abrir(idPlano, idMod, rolar) {
    planoAtual = dados.planos.filter(function (p) { return p.id === idPlano; })[0] || planoAtual;
    moduloAtual = planoAtual.liberado ? (planoAtual.modulos.filter(function (m) { return m.id === idMod; })[0] || planoAtual.modulos[0]) : null;
    abas(); lista(); conteudo();
    var h = "#" + planoAtual.id + (moduloAtual ? "-" + moduloAtual.id : "");
    if (location.hash !== h) history.replaceState(null, "", h);
    if (rolar) { var m = $("mod"); m.focus({ preventScroll: true }); m.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-plano]");
    if (a) { abrir(a.getAttribute("data-plano"), null, false); return; }
    var m = e.target.closest("[data-mod]");
    if (m) abrir(planoAtual.id, m.getAttribute("data-mod"), true);
  });
  window.addEventListener("hashchange", function () {
    var h = lerHash();
    if (dados && h.plano) abrir(h.plano, h.modulo, false);
  });

  // Dificulta copiar o conteúdo (não impede prints, mas cada página leva o e-mail do comprador)
  var modEl = $("mod");
  ["copy", "cut", "contextmenu", "dragstart"].forEach(function (ev) {
    modEl.addEventListener(ev, function (e) { e.preventDefault(); });
  });

  $("sair").addEventListener("click", function () {
    fetch("/api/logout", { method: "POST" }).finally(function () { location.href = "/"; });
  });

  fetch("/api/modulos").then(function (r) {
    if (r.status === 401) { $("carregando").hidden = true; $("sem-login").hidden = false; return null; }
    return r.json();
  }).then(function (d) {
    if (!d) return;
    dados = d;
    marca = d.usuario.email;
    $("carregando").hidden = true;
    $("painel").hidden = false;
    $("user").hidden = false;
    if (d.admin) $("admin-link").hidden = false;
    if (d.afiliado) $("afiliado-link").hidden = false;
    $("user-nome").textContent = d.usuario.nome || d.usuario.email;
    var foto = $("user-foto");
    if (/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(d.usuario.foto || "")) foto.src = d.usuario.foto; else foto.hidden = true;
    $("ola").textContent = "Olá, " + ((d.usuario.nome || "").split(" ")[0] || "criador") + "!";
    var h = lerHash();
    var primeiro = d.planos.filter(function (p) { return p.liberado; }).pop() || d.planos[0];
    abrir(h.plano || primeiro.id, h.modulo, false);
  }).catch(function () {
    $("carregando").textContent = "Não foi possível carregar o painel. Confira sua internet e atualize a página.";
  });

  var ano = $("ano"); if (ano) ano.textContent = new Date().getFullYear();
})();
