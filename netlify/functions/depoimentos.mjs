// Lista pública dos depoimentos APROVADOS (só de clientes que compraram).
// GET /api/depoimentos -> [{ id, nome, perfil, texto, planoNome, video }]
import { json } from "../lib/comum.mjs";
import { loja, todasMetas } from "../lib/depo.mjs";

export default async () => {
  try {
    const metas = await todasMetas(loja());
    const lista = metas.filter((m) => m.status === "aprovado").slice(0, 30).map((m) => ({
      id: m.id, nome: m.nome, perfil: m.perfil || "", texto: m.texto || "",
      planoNome: m.planoNome || "", video: m.video !== false && m.partes > 0
    }));
    return new Response(JSON.stringify(lista), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  } catch {
    return json([]);
  }
};

export const config = { path: "/api/depoimentos" };
