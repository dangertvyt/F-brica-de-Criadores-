(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function reais(v) { return "R$ " + (Number(v) || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function dataBR(iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
  }
  function fora(h, p, btn, href) {
    $("af-carregando").hidden = true; $("af-fora").hidden = false;
    if (h) { $("af-fora-h").textContent = h; $("af-fora-p").textContent = p; $("af-fora-btn").textContent = btn; $("af-fora-btn").href = href; }
  }

  var token = new URLSearchParams(location.search).get("t") || "";
  fetch("/api/afiliado" + (token ? "?t=" + encodeURIComponent(token) : "")).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (d) {
      if (r.status === 401) { fora(); return; }
      if (r.status === 403 && d.linkInvalido) { fora("Link inválido", d.erro, "Voltar ao site", "/"); return; }
      if (r.status === 403) { fora("Esta conta ainda não é afiliada", "Fale com a Fábrica de Criadores para receber seu cupom de afiliado. Ele fica ligado ao e-mail desta conta Google.", "Voltar ao site", "/"); return; }
      if (!r.ok) throw new Error(d.erro);
      mostrar(d);
    });
  }).catch(function () { fora("Não deu para carregar", "Confira sua internet e recarregue a página.", "Recarregar", "afiliado.html"); });

  function mostrar(d) {
    $("af-carregando").hidden = true; $("af").hidden = false; $("af-user").hidden = false;
    $("af-email").textContent = d.usuario.email;
    var nome = (d.usuario.nome || "").split(" ")[0];
    if (nome) $("af-ola").textContent = "Olá, " + nome + "! Suas indicações";
    var t = d.totais;
    $("k-receber").textContent = reais(t.aReceber);
    $("k-recebido").textContent = reais(t.recebido) + " já recebido";
    $("k-vendas").textContent = t.vendas;
    $("k-faturado").textContent = reais(t.faturado) + " em vendas";
    $("k-comissao").textContent = reais(t.comissao);

    $("af-cupons").innerHTML = d.cupons.map(function (c, i) {
      return '<div class="af-cupom' + (c.ativo ? "" : " off") + '"><div class="af-cupom-topo"><b class="codigo">' + esc(c.codigo) + "</b>" +
        (c.ativo ? '<span class="tag-pix">Ativo</span>' : '<span class="tag-man">Pausado</span>') + "</div>" +
        "<p>" + (c.desconto > 0 ? c.desconto + "% de desconto para quem compra · " : "") + c.comissao + "% de comissão para você · " + c.usos + (c.usos === 1 ? " uso" : " usos") +
        (c.validade ? " · vale até " + esc(c.validade.split("-").reverse().join("/")) : "") + "</p>" +
        '<div class="af-link"><input type="text" readonly id="af-link-' + i + '" value="' + esc(c.link) + '" aria-label="Link do cupom ' + esc(c.codigo) + '">' +
        '<button type="button" class="btn go mini" data-copiar="af-link-' + i + '">Copiar link</button></div></div>';
    }).join("");

    $("af-vendas").innerHTML = d.vendas.length ? d.vendas.map(function (v) {
      return "<tr><td>" + esc(dataBR(v.data)) + "</td><td>" + esc(v.nomePlano || v.plano) + "</td><td>" + esc(v.cliente || "") + "</td>" +
        '<td class="num">' + reais(v.valor) + '</td><td class="num"><b>' + reais(v.comissao) + "</b></td><td>" +
        (v.pago ? '<span class="tag-pix">Pago</span>' : '<span class="tag-man">A receber</span>') + "</td></tr>";
    }).join("") : '<tr><td colspan="6" class="vazio">Nenhuma venda ainda. Divulgue seu link!</td></tr>';
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copiar]");
    if (!b) return;
    var campo = $(b.getAttribute("data-copiar"));
    function ok() { b.textContent = "Copiado!"; setTimeout(function () { b.textContent = "Copiar link"; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(ok, function () { campo.select(); });
    else { campo.select(); try { document.execCommand("copy"); ok(); } catch (er) { /* usuário copia à mão */ } }
  });
})();
