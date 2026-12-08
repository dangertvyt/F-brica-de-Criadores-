(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var senha = "";
  try { senha = sessionStorage.getItem("fc_adm") || ""; } catch (e) {}
  var itens = [], filtro = "pendente";

  function chamar(corpo) {
    corpo.senha = senha;
    return fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (r.status === 401) { sair(); throw new Error("Senha incorreta."); }
          if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
          return d;
        });
      });
  }
  function sair() {
    senha = ""; try { sessionStorage.removeItem("fc_adm"); } catch (e) {}
    $("adm-painel").hidden = true; $("adm-login").hidden = false; $("adm-sair").hidden = true;
  }
  function carregar() {
    $("adm-status").textContent = "Carregando...";
    return chamar({ acao: "listar" }).then(function (lista) {
      itens = lista; $("adm-status").textContent = "";
      $("adm-login").hidden = true; $("adm-painel").hidden = false; $("adm-sair").hidden = false;
      desenhar();
    });
  }
  function desenhar() {
    $("adm-n-pendente").textContent = itens.filter(function (i) { return i.status === "pendente"; }).length;
    $("adm-n-aprovado").textContent = itens.filter(function (i) { return i.status === "aprovado"; }).length;
    Array.prototype.forEach.call(document.querySelectorAll("[data-filtro]"), function (b) {
      b.className = b.getAttribute("data-filtro") === filtro ? "btn go" : "btn";
    });
    var vis = itens.filter(function (i) { return i.status === filtro; });
    $("adm-lista").innerHTML = vis.length ? vis.map(function (i) {
      var src = "/api/video?id=" + encodeURIComponent(i.id) + (i.status === "pendente" ? "&adm=" + encodeURIComponent(i.previa) : "");
      var data = new Date(i.criado).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      return '<article class="vid adm-item' + (i.video ? "" : " txt") + '">' +
        (i.video ? '<video controls playsinline preload="metadata" src="' + esc(src) + '"></video>' : "") +
        (i.texto ? '<blockquote class="vid-txt">“' + esc(i.texto) + '”</blockquote>' : "") +
        "<p>" + esc(i.nome) + "<span>" + esc(i.perfil || "sem @") + " · " + esc(data) + (i.planoNome ? " · comprou o " + esc(i.planoNome) : "") +
        (i.video ? " · " + (i.tamanho / 1048576).toFixed(1) + " MB" : " · só texto") + "</span></p>" +
        '<div class="adm-acoes">' +
        (i.status === "pendente"
          ? '<button type="button" class="btn go" data-acao="aprovar" data-id="' + esc(i.id) + '">Aprovar</button>'
          : '<button type="button" class="btn" data-acao="ocultar" data-id="' + esc(i.id) + '">Tirar do site</button>') +
        '<button type="button" class="btn" data-acao="apagar" data-id="' + esc(i.id) + '">Apagar</button></div></article>';
    }).join("") : '<p class="pix-dica">' + (filtro === "pendente" ? "Nenhum vídeo esperando aprovação." : "Nenhum vídeo no site ainda.") + "</p>";
  }

  $("adm-login").addEventListener("submit", function (e) {
    e.preventDefault();
    senha = $("adm-senha").value;
    $("adm-msg").textContent = "";
    carregar().then(function () {
      try { sessionStorage.setItem("fc_adm", senha); } catch (err) {}
      $("adm-senha").value = "";
    }).catch(function (err) { $("adm-msg").textContent = err.message; });
  });
  $("adm-sair").addEventListener("click", sair);
  document.addEventListener("click", function (e) {
    var f = e.target.closest("[data-filtro]");
    if (f) { filtro = f.getAttribute("data-filtro"); desenhar(); return; }
    var b = e.target.closest("[data-acao]");
    if (!b) return;
    var acao = b.getAttribute("data-acao"), id = b.getAttribute("data-id");
    if (acao === "apagar" && b.getAttribute("data-certeza") !== "1") {
      b.setAttribute("data-certeza", "1"); b.textContent = "Toque de novo para apagar"; return;
    }
    b.disabled = true;
    chamar({ acao: acao, id: id }).then(carregar).catch(function (err) { $("adm-status").textContent = err.message; b.disabled = false; });
  });

  if (senha) carregar().catch(function () { sair(); });
})();
