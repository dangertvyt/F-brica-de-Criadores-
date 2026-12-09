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
  var vendas = [], depos = [], filtro = "pendente";

  function chamar(corpo) {
    return fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (r.status === 401 || r.status === 403) { fora(r.status === 403); throw new Error(d.erro || "Sem acesso."); }
          if (!r.ok) throw new Error(d.erro || "Algo deu errado.");
          return d;
        });
      });
  }
  function fora(semPermissao) {
    $("adm-carregando").hidden = true; $("adm").hidden = true; $("adm-fora").hidden = false;
    if (semPermissao) {
      $("adm-fora-h").textContent = "Sem acesso de administrador";
      $("adm-fora-p").textContent = "Esta conta Google não está na lista de administradores. Entre com a conta certa.";
      $("adm-fora-btn").textContent = "Voltar ao site"; $("adm-fora-btn").href = "/";
    }
  }
  function status(t) { $("adm-status").textContent = t || ""; }

  /* ---------- Abas ---------- */
  var abas = ["resumo", "vendas", "cupons", "afiliados", "chat", "depo"];
  function abrirAba(a) {
    abas.forEach(function (x) {
      $("aba-" + x).hidden = x !== a;
      var b = document.querySelector('[data-aba="' + x + '"]');
      b.classList.toggle("ativa", x === a); b.setAttribute("aria-selected", String(x === a));
    });
    if (a === "vendas") carregarVendas();
    if (a === "depo") carregarDepos();
    if (a === "resumo") carregarResumo();
    if (a === "cupons") carregarCupons();
    if (a === "afiliados") { carregarSaques(); carregarPedidos(); carregarAfiliados(); }
    if (a === "chat") carregarConversas(); else pararChat();
  }

  /* ---------- Resumo ---------- */
  function carregarResumo() {
    return chamar({ acao: "resumo" }).then(function (d) {
      $("adm-carregando").hidden = true; $("adm").hidden = false; $("adm-user").hidden = false;
      $("adm-email").textContent = d.admin;
      $("k-receita").textContent = reais(d.receita);
      $("k-vendas").textContent = d.vendas + (d.vendas === 1 ? " venda" : " vendas");
      $("k-hoje").textContent = reais(d.receitaHoje);
      $("k-hoje-n").textContent = d.vendasHoje + (d.vendasHoje === 1 ? " venda hoje" : " vendas hoje");
      if (d.modo === "afiliado") { resumoAfiliado(d); desenharBarras(d); return; }
      $("k-clientes").textContent = d.clientes;
      $("k-depo").textContent = d.depoimentosPendentes;
      var b = $("badge-depo"); b.hidden = !d.depoimentosPendentes; b.textContent = d.depoimentosPendentes;
      var ba = $("badge-af"); ba.hidden = !d.pedidosAfiliado; ba.textContent = d.pedidosAfiliado;
      var bc = $("badge-chat"); bc.hidden = !d.chatNaoLidas; bc.textContent = d.chatNaoLidas;
      desenharBarras(d);
    });
  }
  function desenharBarras(d) {
      var planos = Object.keys(d.porPlano).map(function (k) { return d.porPlano[k]; });
      var max = Math.max.apply(null, planos.map(function (p) { return p.receita; }).concat([1]));
      $("barras").innerHTML = planos.map(function (p) {
        return '<div class="barra"><div class="barra-top"><b>' + esc(p.nome) + "</b><span>" + reais(p.receita) + " · " + p.vendas + (p.vendas === 1 ? " venda" : " vendas") +
          (p.manuais ? " · " + p.manuais + (p.manuais === 1 ? " liberado à mão" : " liberados à mão") : "") + '</span></div><div class="barra-trilho"><i data-w="' + Math.round(p.receita / max * 100) + '"></i></div></div>';
      }).join("");
      Array.prototype.forEach.call($("barras").querySelectorAll("[data-w]"), function (i) { i.style.width = i.getAttribute("data-w") + "%"; });
  }

  function resumoAfiliado(d) {
    document.querySelector(".abas").hidden = true;
    document.querySelector(".adm-topo .kick").textContent = "Afiliado";
    document.querySelector(".adm-topo h1").textContent = "Resumo das suas vendas";
    $("kl-receita").textContent = "Total vendido com seu cupom";
    $("kl-clientes").textContent = "Sua comissão"; $("k-clientes").textContent = reais(d.comissao); $("ks-clientes").textContent = "desde o início";
    $("kl-depo").textContent = "A receber"; $("k-depo").textContent = reais(d.aReceber); $("ks-depo").textContent = reais(d.comissao - d.aReceber) + " já recebido";
    $("af-resumo").hidden = false;
    desenharSaque(d);
    iniciarChatAfiliado(d);
    $("af-resumo-lista").innerHTML = d.lista.length ? d.lista.map(function (v) {
      return "<tr><td>" + esc(dataBR(v.data)) + "</td><td>" + esc(v.nomePlano || "") + "</td><td>" + esc(v.cliente || "") + "</td><td>" + esc(v.codigo || "") + "</td>" +
        '<td class="num">' + reais(v.valor) + '</td><td class="num"><b>' + reais(v.comissao) + "</b></td><td>" +
        (v.pago ? '<span class="tag-pix">Pago</span>' : '<span class="tag-man">A receber</span>') + "</td></tr>";
    }).join("") : '<tr><td colspan="7" class="vazio">Nenhuma venda ainda. Divulgue seu cupom!</td></tr>';
  }

  var nomeStatus = { pendente: "aguardando pagamento", pago: "pago", recusado: "recusado" };
  function desenharSaque(d) {
    var saques = d.saques || [], pend = saques.filter(function (x) { return x.status === "pendente"; })[0];
    $("saque-pedir").hidden = !!pend || !(d.aReceber > 0);
    $("saque-btn").textContent = "Solicitar " + reais(d.aReceber);
    $("saque-info").textContent = pend ? "Você pediu " + reais(pend.valor) + " em " + dataBR(pend.data) + " para a chave " + pend.tipoPix + " " + pend.chavePix + ". Aguardando o pagamento da Fábrica."
      : (d.aReceber > 0 ? "" : "Quando você tiver comissão a receber, o botão para pedir o pagamento aparece aqui.");
    $("saque-hist").innerHTML = saques.filter(function (x) { return x.status !== "pendente"; }).map(function (x) {
      return "<li>" + esc(dataBR(x.data)) + " · " + reais(x.valor) + " · <b>" + esc(nomeStatus[x.status] || x.status) + "</b></li>";
    }).join("");
  }
  $("saque-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("saque-msg"), btn = $("saque-btn"), chave = $("saque-chave").value.trim();
    if (!chave) { msg.className = "msg"; msg.textContent = "Digite a sua chave Pix."; return; }
    if (btn.getAttribute("data-certeza") !== "1") { btn.setAttribute("data-certeza", "1"); btn.textContent = "Confirmar: a chave está certa"; msg.className = "msg"; msg.textContent = "Confira a chave Pix antes de confirmar."; return; }
    btn.disabled = true; msg.textContent = "Enviando...";
    chamar({ acao: "pedirSaque", tipoPix: $("saque-tipo").value, chavePix: chave }).then(function (r) {
      msg.className = "msg ok"; msg.textContent = "Pedido de " + reais(r.valor) + " enviado! Você recebe o Pix assim que a Fábrica pagar.";
      btn.disabled = false; btn.removeAttribute("data-certeza"); $("saque-chave").value = "";
      return carregarResumo();
    }).catch(function (er) { msg.className = "msg"; msg.textContent = er.message; btn.disabled = false; btn.removeAttribute("data-certeza"); });
  });
  $("saque-chave").addEventListener("input", function () { var b = $("saque-btn"); if (b.getAttribute("data-certeza")) { b.removeAttribute("data-certeza"); b.textContent = "Solicitar pagamento"; } });

  /* ---------- Conversas ---------- */
  function desenharMsgs(caixa, lista, eu, vazio) {
    var noFim = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 60;
    caixa.innerHTML = lista.length ? lista.map(function (m) {
      return '<div class="bolha ' + (m.de === eu ? "minha" : "dele") + '"><p>' + esc(m.texto) + "</p><small>" +
        (m.de === "admin" ? "Fábrica" : "Afiliado") + " · " + esc(dataBR(m.data)) + "</small></div>";
    }).join("") : '<p class="chat-vazio">' + esc(vazio) + "</p>";
    if (noFim || caixa.getAttribute("data-primeira") !== "0") { caixa.scrollTop = caixa.scrollHeight; caixa.setAttribute("data-primeira", "0"); }
  }
  var convAtual = null, convTimer = null, convs = [];
  function pararChat() { if (convTimer) { clearInterval(convTimer); convTimer = null; } }
  function nomeConv(c) { return (c.codigos && c.codigos[0]) || c.email.split("@")[0]; }
  function carregarConversas() {
    return chamar({ acao: "conversas" }).then(function (l) {
      convs = l;
      var total = l.reduce(function (a, c) { return a + (c.naoLidas || 0); }, 0);
      var bc = $("badge-chat"); bc.hidden = !total; bc.textContent = total;
      $("conv-lista").innerHTML = l.length ? l.map(function (c) {
        return '<button type="button" role="listitem" class="conv-item' + (c.email === convAtual ? " ativa" : "") + '" data-conv="' + esc(c.email) + '"><b>' + esc(nomeConv(c)) +
          (c.naoLidas ? ' <span class="badge">' + c.naoLidas + "</span>" : "") + "</b><small>" + esc(c.email) + "</small>" +
          (c.ultimoTexto ? '<span class="conv-prev">' + (c.ultimoDe === "admin" ? "Você: " : "") + esc(c.ultimoTexto) + "</span>" : "") + "</button>";
      }).join("") : '<p class="chat-vazio">Nenhum afiliado ainda.</p>';
      if (!convTimer) convTimer = setInterval(function () { if (!document.hidden) { carregarConversas(); if (convAtual) lerConversa(); } }, 7000);
    }).catch(function (e) { status(e.message); });
  }
  function lerConversa() {
    var em = convAtual;
    return chamar({ acao: "chat", email: em }).then(function (l) { if (em === convAtual) desenharMsgs($("conv-msgs"), l, "admin", "Nenhuma mensagem ainda. Mande a primeira!"); });
  }
  function abrirConversa(email) {
    convAtual = email; $("conv-msgs").setAttribute("data-primeira", "1"); $("conv-msgs").innerHTML = "";
    var c = convs.filter(function (x) { return x.email === email; })[0] || { email: email, codigos: [] };
    $("conv-titulo").innerHTML = "<b>" + esc(nomeConv(c)) + "</b> <small>" + esc(email) + "</small>";
    $("conv-form").hidden = false;
    Array.prototype.forEach.call(document.querySelectorAll(".conv-item"), function (b) { b.classList.toggle("ativa", b.getAttribute("data-conv") === email); });
    lerConversa().then(carregarConversas);
    if (window.matchMedia("(max-width:760px)").matches) $("conv-titulo").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function enviarComEnter(area, form) {
    area.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit")); } });
  }
  $("conv-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var t = $("conv-texto").value.trim(); if (!t || !convAtual) return;
    var em = convAtual; $("conv-texto").value = "";
    chamar({ acao: "enviarChat", email: em, texto: t }).then(function (l) {
      if (em === convAtual) { $("conv-msgs").setAttribute("data-primeira", "1"); desenharMsgs($("conv-msgs"), l, "admin", ""); }
      carregarConversas();
    }).catch(function (er) { status(er.message); $("conv-texto").value = t; });
  });
  enviarComEnter($("conv-texto"), $("conv-form"));

  /* chat do afiliado */
  var afTimer = null;
  function lerChatAfiliado() {
    return chamar({ acao: "chat" }).then(function (l) {
      desenharMsgs($("af-chat-msgs"), l, "afiliado", "Mande uma mensagem para a equipe da Fábrica. A resposta aparece aqui.");
      $("af-chat-badge").hidden = true;
    });
  }
  function iniciarChatAfiliado(d) {
    var b = $("af-chat-badge"); b.hidden = !d.chatNaoLidas; b.textContent = d.chatNaoLidas;
    $("af-chat-msgs").setAttribute("data-primeira", "1");
    lerChatAfiliado();
    if (!afTimer) afTimer = setInterval(function () { if (!document.hidden) lerChatAfiliado().catch(function () {}); }, 8000);
  }
  $("af-chat-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var t = $("af-chat-texto").value.trim(), msg = $("af-chat-msg"); if (!t) return;
    $("af-chat-texto").value = ""; msg.textContent = "";
    chamar({ acao: "enviarChat", texto: t }).then(function () { $("af-chat-msgs").setAttribute("data-primeira", "1"); return lerChatAfiliado(); })
      .catch(function (er) { msg.textContent = er.message; $("af-chat-texto").value = t; });
  });
  enviarComEnter($("af-chat-texto"), $("af-chat-form"));

  /* ---------- Vendas ---------- */
  function carregarVendas() {
    status("Carregando vendas...");
    return chamar({ acao: "vendas" }).then(function (l) { vendas = l; status(""); desenharVendas(); }).catch(function (e) { status(e.message); });
  }
  function desenharVendas() {
    var q = $("busca").value.trim().toLowerCase();
    var lista = vendas.filter(function (v) { return !q || (v.email || "").indexOf(q) >= 0; });
    $("vendas").innerHTML = lista.length ? lista.map(function (v) {
      return "<tr><td>" + esc(dataBR(v.data)) + "</td><td class=\"quebra\">" + esc(v.email || "sem e-mail") + "</td><td>" + esc(v.nome) + "</td>" +
        "<td class=\"num\">" + (v.origem === "manual" ? "—" : reais(v.valor)) + "</td>" +
        "<td>" + (v.origem === "manual" ? '<span class="tag-man">Manual</span>' : (v.origem === "cartao" ? '<span class="tag-pix">Cartão</span>' : '<span class="tag-pix">Pix</span>')) + "</td>" +
        '<td><button type="button" class="btn mini" data-remover="' + esc(v.chave) + '">Remover acesso</button></td></tr>';
    }).join("") : '<tr><td colspan="6" class="vazio">' + (q ? "Nenhuma venda com esse e-mail." : "Nenhuma venda ainda.") + "</td></tr>";
  }
  $("busca").addEventListener("input", desenharVendas);
  $("lib-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = $("lib-email").value.trim(), plano = $("lib-plano").value, msg = $("lib-msg");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = "Digite um e-mail válido."; return; }
    msg.textContent = "Liberando...";
    chamar({ acao: "liberar", email: email, plano: plano }).then(function () {
      msg.textContent = "Pronto! O plano foi liberado para " + email + ".";
      $("lib-email").value = ""; carregarVendas();
    }).catch(function (er) { msg.className = "msg"; msg.textContent = er.message; });
  });

  /* ---------- Cupons ---------- */
  var NOMES = { start: "Iniciante", pro: "Pro", live: "Supremo" };
  function carregarCupons() {
    status("Carregando cupons...");
    return chamar({ acao: "cupons" }).then(function (l) {
      status("");
      $("cupons").innerHTML = l.length ? l.map(function (c) {
        var planos = (c.planos && c.planos.length && c.planos.length < 3) ? c.planos.map(function (p) { return NOMES[p]; }).join(", ") : "todos";
        return "<tr><td><b class=\"codigo\">" + esc(c.codigo) + "</b><br><small>" + esc(planos) + "</small></td><td class=\"num\">" + c.desconto + "%</td>" +
          "<td class=\"num\">" + (c.usos || 0) + (c.limite ? " / " + c.limite : "") + "</td><td>" + (c.validade ? esc(c.validade.split("-").reverse().join("/")) : "—") + "</td>" +
          "<td class=\"quebra\">" + (c.afiliado ? esc(c.afiliado) + "<br><small>" + c.comissao + "% de comissão</small>" : "—") + "</td>" +
          "<td>" + (c.ativo ? '<span class="tag-pix">Ativo</span>' : '<span class="tag-man">Desativado</span>') + "</td>" +
          '<td class="acoes"><button type="button" class="btn mini" data-alternar="' + esc(c.codigo) + '">' + (c.ativo ? "Desativar" : "Ativar") + '</button> <button type="button" class="btn mini perigo" data-apagar-cupom="' + esc(c.codigo) + '">Remover</button></td></tr>';
      }).join("") : '<tr><td colspan="7" class="vazio">Nenhum cupom ainda.</td></tr>';
    }).catch(function (e) { status(e.message); });
  }
  $("cup-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("cup-msg");
    var planos = Array.prototype.map.call(document.querySelectorAll(".cup-planos input:checked"), function (i) { return i.value; });
    if (!planos.length) { msg.textContent = "Marque pelo menos um plano."; return; }
    if ($("cup-desconto").value.trim() === "") { msg.textContent = "Escolha o desconto do cupom."; $("cup-desconto").focus(); return; }
    if ($("cup-afiliado").value.trim() && $("cup-comissao").value.trim() === "") { msg.textContent = "Escolha a comissão do afiliado."; $("cup-comissao").focus(); return; }
    var dados = { acao: "salvarCupom", codigo: $("cup-codigo").value, desconto: $("cup-desconto").value, validade: $("cup-validade").value,
      limite: $("cup-limite").value, afiliado: $("cup-afiliado").value, comissao: $("cup-comissao").value, planos: planos.length === 3 ? [] : planos };
    msg.textContent = "Criando...";
    chamar(dados).then(function (d) {
      msg.className = "msg ok"; msg.textContent = "Cupom " + d.codigo + " criado!" + ($("cup-afiliado").value ? " Link do afiliado: " + location.origin + "/?ref=" + d.codigo : "");
      $("cup-codigo").value = ""; $("cup-afiliado").value = ""; $("cup-limite").value = ""; $("cup-validade").value = "";
      carregarCupons();
    }).catch(function (er) { msg.className = "msg"; msg.textContent = er.message; });
  });

  /* ---------- Afiliados ---------- */
  function gerarCodigo(base) {
    var nome = String(base || "").split("@")[0].normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 8);
    var letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = "";
    var a = new Uint32Array(4); crypto.getRandomValues(a);
    for (var i = 0; i < 4; i++) r += letras[a[i] % letras.length];
    return (nome || "FABRICA") + r;
  }
  $("cup-gerar").addEventListener("click", function () { $("cup-codigo").value = gerarCodigo($("cup-afiliado").value); });
  $("af-gerar").addEventListener("click", function () { $("af-codigo").value = gerarCodigo($("af-email-novo").value); });
  function carregarSaques() {
    return chamar({ acao: "saques" }).then(function (l) {
      $("saques-box").hidden = !l.length;
      $("saques").innerHTML = l.map(function (x) {
        return "<tr><td>" + esc(dataBR(x.data)) + "</td><td class=\"quebra\">" + esc(x.email) + "<br><small>" + x.nVendas + (x.nVendas === 1 ? " venda" : " vendas") + "</small></td>" +
          '<td class="num"><b>' + reais(x.valor) + "</b></td>" +
          '<td class="quebra"><small>' + esc(x.tipoNome) + '</small><br><span class="af-link"><input type="text" readonly id="pix-' + esc(x.id) + '" value="' + esc(x.chavePix) + '" aria-label="Chave Pix"><button type="button" class="btn mini" data-copiar="pix-' + esc(x.id) + '">Copiar</button></span></td>' +
          '<td class="acoes"><button type="button" class="btn go mini" data-pagou="' + esc(x.email) + '" data-sid="' + esc(x.id) + '">Já paguei</button> ' +
          '<button type="button" class="btn mini" data-negar="' + esc(x.email) + '" data-sid="' + esc(x.id) + '">Recusar</button></td></tr>';
      }).join("");
    }).catch(function (e) { status(e.message); });
  }
  function carregarPedidos() {
    return chamar({ acao: "pedidosAfiliado" }).then(function (l) {
      $("pedidos-box").hidden = !l.length;
      $("pedidos").innerHTML = l.map(function (p) {
        var arroba = String(p.tiktok || "").replace(/^@/, "");
        return "<tr><td>" + esc(dataBR(p.data)) + "</td><td class=\"quebra\">" + esc(p.nome || "") + "<br><small>" + esc(p.email) + "</small></td>" +
          '<td><a href="https://www.tiktok.com/@' + encodeURIComponent(arroba) + '" target="_blank" rel="noopener noreferrer">' + esc(p.tiktok || "") + "</a></td>" +
          '<td class="acoes"><button type="button" class="btn go mini" data-aprovar="' + esc(p.email) + '" data-tiktok="' + esc(arroba) + '">Aprovar</button> ' +
          '<button type="button" class="btn mini" data-recusar="' + esc(p.email) + '">Recusar</button></td></tr>';
      }).join("");
    }).catch(function (e) { status(e.message); });
  }
  function mostrarLinks(codigo, acompanhar) {
    var box = $("af-links"); box.hidden = false;
    $("af-link-venda").value = location.origin + "/?ref=" + codigo;
    $("af-link-acomp").value = acompanhar || "";
  }
  // Desconto e comissão não têm valor pronto: a equipe escolhe a cada afiliado
  function faltaPorcentagem(msg) {
    var d = $("af-desconto").value.trim(), c = $("af-comissao").value.trim();
    if (d === "" || c === "") {
      msg.className = "msg"; msg.textContent = "Escolha o desconto para quem compra e a comissão do afiliado (pode ser 0).";
      (d === "" ? $("af-desconto") : $("af-comissao")).focus(); return true;
    }
    return false;
  }
  $("af-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("af-msg"), email = $("af-email-novo").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Digite o e-mail do afiliado."; return; }
    if (faltaPorcentagem(msg)) return;
    if (!$("af-codigo").value.trim()) $("af-codigo").value = gerarCodigo(email);
    msg.textContent = "Adicionando...";
    chamar({ acao: "salvarCupom", codigo: $("af-codigo").value, desconto: $("af-desconto").value, comissao: $("af-comissao").value, afiliado: email, planos: [] })
      .then(function (d) {
        msg.className = "msg ok"; msg.textContent = "Afiliado adicionado com o cupom " + d.codigo + ". Mande para ele os dois links abaixo.";
        mostrarLinks(d.codigo, d.acompanhar);
        $("af-email-novo").value = ""; $("af-codigo").value = "";
        carregarAfiliados();
      }).catch(function (er) { msg.className = "msg"; msg.textContent = er.message; });
  });
  function carregarAfiliados() {
    status("Carregando afiliados...");
    return chamar({ acao: "afiliados" }).then(function (l) {
      status("");
      $("afiliados").innerHTML = l.length ? l.map(function (a) {
        return "<tr><td class=\"quebra\">" + esc(a.email) + "</td><td>" + esc(a.codigos.join(", ") || "—") + "</td><td class=\"num\">" + a.vendas + "</td>" +
          "<td class=\"num\">" + reais(a.faturado) + "</td><td class=\"num\">" + reais(a.comissao) + "</td><td class=\"num\"><b>" + reais(a.aReceber) + "</b></td>" +
          '<td class="acoes"><button type="button" class="btn mini" data-conversar="' + esc(a.email) + '">Chat</button> <button type="button" class="btn mini" data-links="' + esc(a.acompanhar) + '" data-codigo="' + esc(a.codigos[0] || "") + '">Links</button> <button type="button" class="btn mini" data-mais="' + esc(a.email) + '">+ Cupom</button>' +
          (a.aReceber > 0 ? ' <button type="button" class="btn mini" data-pagar="' + esc(a.email) + '">Marcar como pago</button>' : "") +
          ' <button type="button" class="btn mini perigo" data-apagar-afiliado="' + esc(a.email) + '" data-areceber="' + a.aReceber + '">Remover</button></td></tr>';
      }).join("") : '<tr><td colspan="7" class="vazio">Nenhum afiliado ainda. Adicione um acima ou aprove um pedido.</td></tr>';
    }).catch(function (e) { status(e.message); });
  }

  /* ---------- Depoimentos ---------- */
  function carregarDepos() {
    status("Carregando depoimentos...");
    return chamar({ acao: "listar" }).then(function (l) { depos = l; status(""); desenharDepos(); }).catch(function (e) { status(e.message); });
  }
  function desenharDepos() {
    $("adm-n-pendente").textContent = depos.filter(function (i) { return i.status === "pendente"; }).length;
    $("adm-n-aprovado").textContent = depos.filter(function (i) { return i.status === "aprovado"; }).length;
    Array.prototype.forEach.call(document.querySelectorAll("[data-filtro]"), function (b) {
      b.className = b.getAttribute("data-filtro") === filtro ? "btn go" : "btn";
    });
    var vis = depos.filter(function (i) { return i.status === filtro; });
    $("adm-lista").innerHTML = vis.length ? vis.map(function (i) {
      var src = "/api/video?id=" + encodeURIComponent(i.id) + (i.status === "pendente" ? "&adm=" + encodeURIComponent(i.previa) : "");
      return '<article class="vid adm-item' + (i.video ? "" : " txt") + '">' +
        (i.video ? '<video controls playsinline preload="metadata" src="' + esc(src) + '"></video>' : "") +
        (i.texto ? '<blockquote class="vid-txt">“' + esc(i.texto) + "”</blockquote>" : "") +
        "<p>" + esc(i.nome) + "<span>" + esc(i.perfil || "sem @") + " · " + esc(dataBR(i.criado)) + (i.planoNome ? " · comprou o " + esc(i.planoNome) : "") +
        (i.video ? " · " + (i.tamanho / 1048576).toFixed(1) + " MB" : " · só texto") + "</span></p>" +
        '<div class="adm-acoes">' +
        (i.status === "pendente"
          ? '<button type="button" class="btn go" data-acao="aprovar" data-id="' + esc(i.id) + '">Aprovar</button>'
          : '<button type="button" class="btn" data-acao="ocultar" data-id="' + esc(i.id) + '">Tirar do site</button>') +
        '<button type="button" class="btn" data-acao="apagar" data-id="' + esc(i.id) + '">Apagar</button></div></article>';
    }).join("") : '<p class="pix-dica">' + (filtro === "pendente" ? "Nenhum depoimento esperando aprovação." : "Nenhum depoimento no site ainda.") + "</p>";
  }

  /* ---------- Cliques ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-aba]");
    if (a) { abrirAba(a.getAttribute("data-aba")); return; }
    var f = e.target.closest("[data-filtro]");
    if (f) { filtro = f.getAttribute("data-filtro"); desenharDepos(); return; }
    var alt = e.target.closest("[data-alternar]");
    if (alt) { alt.disabled = true; chamar({ acao: "alternarCupom", codigo: alt.getAttribute("data-alternar") }).then(carregarCupons).catch(function (er) { status(er.message); alt.disabled = false; }); return; }
    var cv = e.target.closest("[data-conversar]");
    if (cv) { abrirAba("chat"); abrirConversa(cv.getAttribute("data-conversar")); return; }
    var ci = e.target.closest("[data-conv]");
    if (ci) { abrirConversa(ci.getAttribute("data-conv")); return; }
    var rc = e.target.closest("[data-apagar-cupom]");
    if (rc) {
      if (rc.getAttribute("data-certeza") !== "1") { rc.setAttribute("data-certeza", "1"); rc.textContent = "Confirmar remoção"; return; }
      rc.disabled = true;
      chamar({ acao: "apagarCupom", codigo: rc.getAttribute("data-apagar-cupom") }).then(carregarCupons).catch(function (er) { status(er.message); rc.disabled = false; });
      return;
    }
    var ra = e.target.closest("[data-apagar-afiliado]");
    if (ra) {
      if (ra.getAttribute("data-certeza") !== "1") {
        var deve = +ra.getAttribute("data-areceber");
        ra.setAttribute("data-certeza", "1");
        ra.textContent = deve > 0 ? "Confirmar (deve " + reais(deve) + ")" : "Confirmar remoção";
        return;
      }
      ra.disabled = true;
      chamar({ acao: "apagarAfiliado", email: ra.getAttribute("data-apagar-afiliado") }).then(function () { carregarAfiliados(); carregarSaques(); carregarPedidos(); })
        .catch(function (er) { status(er.message); ra.disabled = false; });
      return;
    }
    var sq = e.target.closest("[data-pagou],[data-negar]");
    if (sq) {
      if (sq.getAttribute("data-certeza") !== "1") { sq.setAttribute("data-certeza", "1"); sq.textContent = sq.hasAttribute("data-pagou") ? "Confirmar: já mandei o Pix" : "Confirmar recusa"; return; }
      sq.disabled = true;
      var pagou = sq.hasAttribute("data-pagou");
      chamar({ acao: pagou ? "pagarSaque" : "recusarSaque", email: sq.getAttribute(pagou ? "data-pagou" : "data-negar"), id: sq.getAttribute("data-sid") })
        .then(function () { carregarSaques(); carregarAfiliados(); }).catch(function (er) { status(er.message); sq.disabled = false; });
      return;
    }
    var apr = e.target.closest("[data-aprovar]");
    if (apr) {
      if (faltaPorcentagem($("af-msg"))) { $("af-form").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      apr.disabled = true;
      var em = apr.getAttribute("data-aprovar");
      var cod = gerarCodigo(apr.getAttribute("data-tiktok") || em);
      chamar({ acao: "salvarCupom", codigo: cod, desconto: $("af-desconto").value, comissao: $("af-comissao").value, afiliado: em, planos: [] })
        .then(function (d) {
          var msg = $("af-msg"); msg.className = "msg ok";
          msg.textContent = "Aprovado! " + em + " agora é afiliado com o cupom " + d.codigo + ". Mande os links abaixo para ele.";
          mostrarLinks(d.codigo, d.acompanhar); $("af-links").scrollIntoView({ behavior: "smooth", block: "center" });
          carregarPedidos(); carregarAfiliados();
        }).catch(function (er) { status(er.message); apr.disabled = false; });
      return;
    }
    var rec = e.target.closest("[data-recusar]");
    if (rec) {
      if (rec.getAttribute("data-certeza") !== "1") { rec.setAttribute("data-certeza", "1"); rec.textContent = "Confirmar"; return; }
      rec.disabled = true;
      chamar({ acao: "recusarAfiliado", email: rec.getAttribute("data-recusar") }).then(carregarPedidos).catch(function (er) { status(er.message); rec.disabled = false; });
      return;
    }
    var lk = e.target.closest("[data-links]");
    if (lk) { mostrarLinks(lk.getAttribute("data-codigo"), lk.getAttribute("data-links")); $("af-msg").textContent = ""; $("af-links").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    var cp = e.target.closest("[data-copiar]");
    if (cp) {
      var campo = $(cp.getAttribute("data-copiar")), txt = cp.textContent;
      var ok = function () { cp.textContent = "Copiado!"; setTimeout(function () { cp.textContent = txt; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(campo.value).then(ok, function () { campo.select(); });
      else { campo.select(); try { document.execCommand("copy"); ok(); } catch (er) { /* copia à mão */ } }
      return;
    }
    var mais = e.target.closest("[data-mais]");
    if (mais) {
      $("af-email-novo").value = mais.getAttribute("data-mais"); $("af-codigo").value = gerarCodigo(mais.getAttribute("data-mais"));
      $("af-form").scrollIntoView({ behavior: "smooth", block: "start" }); $("af-codigo").focus(); return;
    }
    var pg = e.target.closest("[data-pagar]");
    if (pg) {
      if (pg.getAttribute("data-certeza") !== "1") { pg.setAttribute("data-certeza", "1"); pg.textContent = "Confirmar: já paguei"; return; }
      pg.disabled = true;
      chamar({ acao: "pagarAfiliado", email: pg.getAttribute("data-pagar") }).then(carregarAfiliados).catch(function (er) { status(er.message); pg.disabled = false; });
      return;
    }
    var rm = e.target.closest("[data-remover]");
    if (rm) {
      if (rm.getAttribute("data-certeza") !== "1") { rm.setAttribute("data-certeza", "1"); rm.textContent = "Confirmar remoção"; return; }
      rm.disabled = true;
      chamar({ acao: "remover", chave: rm.getAttribute("data-remover") }).then(carregarVendas).catch(function (er) { status(er.message); rm.disabled = false; });
      return;
    }
    var b = e.target.closest("[data-acao]");
    if (!b) return;
    var acao = b.getAttribute("data-acao"), id = b.getAttribute("data-id");
    if (acao === "apagar" && b.getAttribute("data-certeza") !== "1") {
      b.setAttribute("data-certeza", "1"); b.textContent = "Toque de novo para apagar"; return;
    }
    b.disabled = true;
    chamar({ acao: acao, id: id }).then(carregarDepos).catch(function (er) { status(er.message); b.disabled = false; });
  });

  carregarResumo().catch(function () {});
})();
