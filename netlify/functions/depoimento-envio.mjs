// Recebe um depoimento em vídeo enviado pelo cliente, em três passos:
//   POST /api/depoimento/iniciar   { nome, perfil, tipo, tamanho, autorizo }  -> { id, token, partes, parte }
//   PUT  /api/depoimento/parte?id=&token=&n=   (corpo = pedaço do vídeo)
//   POST /api/depoimento/finalizar { id, token }
// O vídeo fica "pendente" até ser aprovado na página de administração.
import { json, assinarCom, confere, novoId, configOk } from "../lib/comum.mjs";
import { loja, idValido, limpar, lerMeta, todasMetas, PARTE, MAX_BYTES, MAX_PENDENTES, TIPOS } from "../lib/depo.mjs";

export default async (req) => {
  if (configOk().includes("SITE_SECRET")) return json({ erro: "Envio de depoimentos ainda não configurado." }, 503);
  const url = new URL(req.url);
  const acao = url.pathname.split("/").pop();
  const store = loja();

  if (acao === "iniciar" && req.method === "POST") {
    let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
    const nome = limpar(c.nome, 40);
    const perfil = limpar(c.perfil, 40);
    const tipo = String(c.tipo || "");
    const tamanho = Number(c.tamanho);
    if (!nome) return json({ erro: "Escreva o seu nome." }, 400);
    if (c.autorizo !== true) return json({ erro: "Marque a autorização para publicar o vídeo." }, 400);
    if (!TIPOS.includes(tipo)) return json({ erro: "Envie um vídeo em MP4, MOV ou WEBM." }, 400);
    if (!(tamanho > 0) || tamanho > MAX_BYTES) return json({ erro: "O vídeo pode ter no máximo 60 MB." }, 400);

    const metas = await todasMetas(store);
    if (metas.filter((m) => m.status !== "aprovado").length >= MAX_PENDENTES) {
      return json({ erro: "Recebemos muitos vídeos agora. Tente de novo mais tarde." }, 429);
    }

    const id = novoId();
    const partes = Math.ceil(tamanho / PARTE);
    await store.setJSON(`meta/${id}`, { id, nome, perfil, tipo, tamanho, partes, status: "enviando", criado: Date.now() });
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

export const config = { path: ["/api/depoimento/iniciar", "/api/depoimento/parte", "/api/depoimento/finalizar"] };
