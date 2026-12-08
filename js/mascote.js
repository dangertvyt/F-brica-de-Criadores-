/* Fabi, o mascote da Fábrica de Criadores.
   Fala frases ligadas à parte do site que a pessoa está vendo e abre um mini chat com respostas prontas.
   Para mudar as falas, edite FALAS e RESPOSTAS abaixo. */
(function () {
  "use strict";
  var raiz = document.getElementById("fabi");
  if (!raiz) return;

  var FALAS = {
    inicio: ["Oi! Eu sou a Fabi. Travado nas 200 visualizações? Bora destravar!", "Quer crescer no TikTok de verdade? Eu te mostro o caminho."],
    apresentacao: ["O segredo não é postar mais. É prender a atenção nos 3 primeiros segundos.", "Gancho, retenção e conversão: é assim que visualização vira seguidor."],
    "como-funciona": ["É rapidinho: entra com o Google, paga no Pix e o seu painel abre na hora."],
    metodo: ["São 9 peças. Qual delas está faltando no seu perfil?", "Dica rápida: nunca comece um vídeo com “oi, gente”."],
    lives: ["Já pensou em fazer o “seguir” virar um evento na sua live?"],
    planos: ["O Criador Pro é o mais escolhido: leva o Iniciante junto!", "Quer tudo? O Criador Supremo abre os três painéis, com TikTok Shop e lives que vendem."],
    depoimentos: ["Já é aluno? Conta pra gente como foi, por escrito ou em vídeo!"],
    duvidas: ["Ficou alguma dúvida? Toca em mim que eu te ajudo."]
  };

  var RESPOSTAS = {
    crescer: {
      txt: "Então você está no lugar certo! Comece pelo Criador Iniciante: nicho, perfil, vídeo que prende e o plano dos 0 aos 10 mil.",
      acoes: [["Ver os planos", "#planos"], ["Como funciona", "#como-funciona"]]
    },
    planos: {
      txt: "São três: Criador Iniciante (0 a 10 mil), Criador Pro (10 mil a 100 mil, com o Iniciante junto) e Criador Supremo (tudo, mais TikTok Shop e lives que vendem).",
      acoes: [["Comparar os planos", "#planos"]]
    },
    acesso: {
      txt: "Você entra com a sua conta Google, paga no Pix e o painel do seu plano abre na hora, em qualquer aparelho.",
      acoes: [["Entrar agora", "#entrar"], ["Ver os planos", "#planos"]]
    },
    garantia: {
      txt: "Você tem 7 dias para desistir e pedir o dinheiro de volta. Mas ó: nenhuma estratégia garante viralizar. O método aumenta muito as suas chances.",
      acoes: [["Ler as dúvidas", "#duvidas"]]
    },
    aluno: {
      txt: "Que bom te ver de novo! Toca em Meu painel, no topo, e continue de onde parou.",
      acoes: [["Abrir meu painel", "painel.html"]]
    }
  };
  var OPCOES = [["crescer", "Quero crescer no TikTok"], ["planos", "Qual plano é pra mim?"], ["acesso", "Como recebo o acesso?"], ["garantia", "E se eu não gostar?"], ["aluno", "Já sou aluno"]];

  var balao = document.getElementById("fabi-balao");
  var texto = document.getElementById("fabi-texto");
  var chat = document.getElementById("fabi-chat");
  var msgs = document.getElementById("fabi-msgs");
  var opcoesEl = document.getElementById("fabi-opcoes");
  var botao = document.getElementById("fabi-btn");
  var calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var falou = {}, falas = 0, timerEscrever = null, timerSumir = null, secaoAtual = "inicio";

  function guardar(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function ler(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  var silenciado = ler("fabi_quieta") === "1";

  function falar(frase) {
    if (silenciado || !chat.hidden) return;
    clearTimeout(timerEscrever); clearTimeout(timerSumir);
    balao.hidden = false;
    raiz.classList.add("falando");
    if (calmo) { texto.textContent = frase; fim(); return; }
    var i = 0; texto.textContent = "";
    (function letra() {
      texto.textContent = frase.slice(0, ++i);
      if (i < frase.length) timerEscrever = setTimeout(letra, 28); else fim();
    })();
    function fim() {
      raiz.classList.remove("falando");
      timerSumir = setTimeout(function () { balao.hidden = true; }, 7000);
    }
  }

  function falarDaSecao(id) {
    var lista = FALAS[id];
    if (!lista || falas >= 6) return;
    var n = falou[id] || 0;
    if (n >= lista.length) return;
    falou[id] = n + 1; falas++;
    falar(lista[n]);
  }

  // Observa qual parte do site está na tela
  var ids = Object.keys(FALAS);
  if ("IntersectionObserver" in window) {
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting && e.target.id !== secaoAtual) {
          secaoAtual = e.target.id;
          setTimeout(function () { if (secaoAtual === e.target.id) falarDaSecao(e.target.id); }, 1200);
        }
      });
    }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
    ids.forEach(function (id) { var el = document.getElementById(id); if (el) obs.observe(el); });
  }
  setTimeout(function () { falarDaSecao("inicio"); }, 2500);

  /* ---------- Mini chat ---------- */
  function bolha(txt, minha) {
    var p = document.createElement("p");
    p.className = minha ? "eu" : "de-fabi";
    p.textContent = txt;
    msgs.appendChild(p);
    msgs.scrollTop = msgs.scrollHeight;
  }
  function desenharOpcoes() {
    opcoesEl.innerHTML = "";
    OPCOES.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "fabi-op"; b.textContent = o[1];
      b.setAttribute("data-r", o[0]);
      opcoesEl.appendChild(b);
    });
  }
  function responder(chave, rotulo) {
    var r = RESPOSTAS[chave]; if (!r) return;
    bolha(rotulo, true);
    raiz.classList.add("falando");
    setTimeout(function () {
      raiz.classList.remove("falando");
      bolha(r.txt, false);
      var acoes = document.createElement("div");
      acoes.className = "fabi-acoes";
      var conta = document.getElementById("conta-btn");
      var logado = conta && conta.getAttribute("href") === "painel.html";
      r.acoes.forEach(function (a) {
        if (a[1] === "#entrar" && logado) a = ["Abrir meu painel", "painel.html"];
        var l = document.createElement("a");
        l.className = "btn go"; l.textContent = a[0]; l.href = a[1];
        if (a[1] === "#entrar") l.setAttribute("data-entrar", "");
        l.addEventListener("click", function () { if (a[1].charAt(0) === "#") fecharChat(); });
        acoes.appendChild(l);
      });
      msgs.appendChild(acoes);
      msgs.scrollTop = msgs.scrollHeight;
    }, calmo ? 0 : 600);
  }
  function abrirChat() {
    clearTimeout(timerEscrever); clearTimeout(timerSumir);
    balao.hidden = true; chat.hidden = false;
    botao.setAttribute("aria-expanded", "true");
    if (!msgs.childElementCount) {
      bolha("Oi! Eu sou a Fabi, da Fábrica de Criadores. Como posso te ajudar?", false);
      desenharOpcoes();
    }
  }
  function fecharChat() {
    chat.hidden = true;
    botao.setAttribute("aria-expanded", "false");
  }
  botao.addEventListener("click", function () { if (chat.hidden) abrirChat(); else fecharChat(); });
  balao.addEventListener("click", function (e) { if (!e.target.closest("#fabi-x")) abrirChat(); });
  document.getElementById("fabi-x").addEventListener("click", function (e) {
    e.stopPropagation();
    balao.hidden = true; silenciado = true; guardar("fabi_quieta", "1");
  });
  document.getElementById("fabi-fechar").addEventListener("click", fecharChat);
  opcoesEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-r]"); if (b) responder(b.getAttribute("data-r"), b.textContent);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !chat.hidden) fecharChat(); });
})();
