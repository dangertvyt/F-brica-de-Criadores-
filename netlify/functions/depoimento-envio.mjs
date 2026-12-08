// Recebe depoimentos SÓ de quem está logado e comprou algum plano.
//   POST /api/depoimento/texto     { texto, perfil, autorizo }                 (só texto)
//   POST /api/depoimento/iniciar   { texto?, perfil, tipo, tamanho, autorizo } (com vídeo) -> { id, token, partes, parte }
//   PUT  /api/depoimento/parte?id=&token=&n=   (corpo = pedaço do vídeo)
//   POST /api/depoimento/finalizar { id, token }
// Tudo fica "pendente" até ser aprovado na página de administração.
import { PLANOS, json, assinarCom, confere, novoId, configOk, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao, listarCompras, hashEmail, NIVEL } from "../lib/conta.mjs";
import { loja, idValido, limpar, lerMeta, todasMetas, PARTE, MAX_BYTES, MAX_PENDENTES, TIPOS } from "../lib/depo.mjs";

const MAX_POR_CLIENTE = 3;

// Confere login e compra; devolve os dados do cliente ou uma resposta de erro
async function cliente(req) {
  const u = lerSessao(req);
  if (!u) return { erro: json({ erro: "Entre com a conta Google da sua compra para enviar um depoimento.", login: true }, 401) };
  const compras = await listarCompras(u.email);
  if (!compras.length) return { erro: json({ erro: "Só quem comprou um plano da Fábrica de Criadores pode enviar depoimento.", semCompra: true }, 403) };
  const melhor = compras.reduce((a, c) => (NIVEL[c.plano] || 0) > (NIVEL[a.plano] || 0) ? c : a, compras[0]);
  return { u, plano: melhor.plano, quem: hashEmail(u.email) };
}

async function podeEnviar(store, quem) {
  const metas = await todasMetas(store);
  if (metas.filter((m) => m.status !== "aprovado").length >= MAX_PENDENTES) return "Recebemos muitos depoimentos agora. Tente de novo mais tarde.";
  if (metas.filter((m) => m.quem === quem && m.status !== "aprovado").length >= MAX_POR_CLIENTE) return "Você já tem depoimentos esperando aprovação. Aguarde a análise para enviar outro.";
  return null;
}

function base(c, corpo) {
  return {
    nome: limpar(c.u.nome || c.u.email.split("@")[0], 40),
    perfil: limpar(corpo.perfil, 40),
    texto: limpar(corpo.texto, 600),
    plano: c.plano,
    planoNome: PLANOS[c.plano]?.nome || "",
    quem: c.quem,
    criado: Date.now()
  };
}

export default async (req) => {
  if (configOk().includes("SITE_SECRET")) return json({ erro: "Envio de depoimentos ainda não configurado." }, 503);
  if (!origemOk(req)) return recusarOrigem();
  const url = new URL(req.url);
  const acao = url.pathname.split("/").pop();
  const store = loja();

  if ((acao === "texto" || acao === "iniciar") && req.method === "POST") {
    const c = await cliente(req);
    if (c.erro) return c.erro;
    let corpo; try { corpo = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
    if (corpo.autorizo !== true) return json({ erro: "Marque a autorização para publicar o depoimento." }, 400);
    const bloqueio = await podeEnviar(store, c.quem);
    if (bloqueio) return json({ erro: bloqueio }, 429);
    const dados = base(c, corpo);
    const id = novoId();

    if (acao === "texto") {
      if (dados.texto.length < 20) return json({ erro: "Escreva pelo menos uma frase contando a sua experiência." }, 400);
      await store.setJSON(`meta/${id}`, { id, ...dados, video: false, partes: 0, tamanho: 0, status: "pendente" });
      return json({ ok: true });
    }

    const tipo = String(corpo.tipo || "");
    const tamanho = Number(corpo.tamanho);
    if (!TIPOS.includes(tipo)) return json({ erro: "Envie um vídeo em MP4, MOV ou WEBM." }, 400);
    if (!(tamanho > 0) || tamanho > MAX_BYTES) return json({ erro: "O vídeo pode ter no máximo 60 MB." }, 400);
    const partes = Math.ceil(tamanho / PARTE);
    await store.setJSON(`meta/${id}`, { id, ...dados, video: true, tipo, tamanho, partes, status: "enviando" });
    return json({ id, token: assinarCom("up", id), partes, parte: PARTE });
  }

  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";

  if (acao === "parte" && req.method === "PUT") {
    if (!idValido(id) || !confere("up", id, token)) return json({ erro: "Envio inválido." }, 403);
    const meta = await lerMeta(store, id);
    if (!meta || meta.status !== "enviando") return json({ erro: "Envio inválido." }, 403);
    const n = Number(url.searchParams.get("n"));
    if (!Number.isInteger(n) || n < 0 || n >= meta.partes) return json({ erro: "Parte inválida." }, 400);
    const dados = await req.arrayBuffer();
    const esperado = n === meta.partes - 1 ? meta.tamanho - PARTE * (meta.partes - 1) : PARTE;
    if (dados.byteLength !== esperado) return json({ erro: "Parte com tamanho errado." }, 400);
    await store.set(`parte/${id}/${n}`, dados);
    return json({ ok: true });
  }

  if (acao === "finalizar" && req.method === "POST") {
    let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
    const fid = String(c.id || "");
    if (!idValido(fid) || !confere("up", fid, c.token)) return json({ erro: "Envio inválido." }, 403);
    const meta = await lerMeta(store, fid);
    if (!meta || meta.status !== "enviando") return json({ erro: "Envio inválido." }, 403);
    const { blobs } = await store.list({ prefix: `parte/${fid}/` });
    if (blobs.length !== meta.partes) return json({ erro: "O vídeo não chegou inteiro. Tente enviar de novo." }, 400);
    meta.status = "pendente";
    await store.setJSON(`meta/${fid}`, meta);
    return json({ ok: true });
  }

  return json({ erro: "Não encontrado." }, 404);
};

export const config = { path: ["/api/depoimento/texto", "/api/depoimento/iniciar", "/api/depoimento/parte", "/api/depoimento/finalizar"] };
