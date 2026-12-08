// Administração dos depoimentos. POST /api/admin { senha, acao: "listar" | "aprovar" | "ocultar" | "apagar", id }
import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { json, assinarCom, senhaAdminOk, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { loja, idValido, lerMeta, todasMetas, apagar } from "../lib/depo.mjs";

// Trava contra quem tenta adivinhar a senha: 8 erros em 15 minutos bloqueiam aquele endereço por 15 minutos.
const MAX_ERROS = 8, JANELA = 15 * 60 * 1000;

export default async (req, context) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  if (!origemOk(req)) return recusarOrigem();

  const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "desconhecido";
  const chave = "adm-erros/" + createHash("sha256").update(ip).digest("hex").slice(0, 32);
  const seg = getStore({ name: "seguranca", consistency: "strong" });
  let tent = null;
  try { tent = await seg.get(chave, { type: "json" }); } catch { tent = null; }
  if (tent && Date.now() - tent.desde > JANELA) tent = null;
  if (tent && tent.n >= MAX_ERROS) return json({ erro: "Muitas tentativas. Espere 15 minutos e tente de novo." }, 429);

  let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  if (!senhaAdminOk(c.senha)) {
    const novo = tent ? { n: tent.n + 1, desde: tent.desde } : { n: 1, desde: Date.now() };
    try { await seg.setJSON(chave, novo); } catch { /* segue mesmo sem registrar */ }
    await new Promise((r) => setTimeout(r, 800)); // atrasa tentativas de adivinhar a senha
    return json({ erro: "Senha incorreta." }, 401);
  }
  if (tent) { try { await seg.delete(chave); } catch { /* ok */ } }
  const store = loja();

  if (c.acao === "listar") {
    const metas = await todasMetas(store);
    // Envios que ficaram pela metade há mais de 1 dia são apagados
    const velhos = metas.filter((m) => m.status === "enviando" && Date.now() - m.criado > 864e5);
    await Promise.all(velhos.map((m) => apagar(store, m)));
    return json(metas.filter((m) => m.status !== "enviando").map((m) => ({
      id: m.id, nome: m.nome, perfil: m.perfil, status: m.status, criado: m.criado,
      tamanho: m.tamanho, texto: m.texto || "", planoNome: m.planoNome || "",
      video: m.video !== false && m.partes > 0, previa: assinarCom("adm", m.id)
    })));
  }

  const id = String(c.id || "");
  if (!idValido(id)) return json({ erro: "Depoimento não encontrado." }, 404);
  const meta = await lerMeta(store, id);
  if (!meta || meta.status === "enviando") return json({ erro: "Depoimento não encontrado." }, 404);

  if (c.acao === "aprovar") { meta.status = "aprovado"; await store.setJSON(`meta/${id}`, meta); return json({ ok: true }); }
  if (c.acao === "ocultar") { meta.status = "pendente"; await store.setJSON(`meta/${id}`, meta); return json({ ok: true }); }
  if (c.acao === "apagar") { await apagar(store, meta); return json({ ok: true }); }
  return json({ erro: "Ação inválida." }, 400);
};

export const config = { path: "/api/admin" };
