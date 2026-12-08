// Administração dos depoimentos. POST /api/admin { senha, acao: "listar" | "aprovar" | "ocultar" | "apagar", id }
import { json, assinarCom, senhaAdminOk } from "../lib/comum.mjs";
import { loja, idValido, lerMeta, todasMetas, apagar } from "../lib/depo.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  if (!senhaAdminOk(c.senha)) {
    await new Promise((r) => setTimeout(r, 800)); // atrasa tentativas de adivinhar a senha
    return json({ erro: "Senha incorreta." }, 401);
  }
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
