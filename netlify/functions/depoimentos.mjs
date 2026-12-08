// Lista pública dos depoimentos APROVADOS.  GET /api/depoimentos -> [{ id, nome, perfil }]
import { json } from "../lib/comum.mjs";
import { loja, todasMetas } from "../lib/depo.mjs";

export default async () => {
  try {
    const metas = await todasMetas(loja());
    const lista = metas.filter((m) => m.status === "aprovado").slice(0, 24)
      .map((m) => ({ id: m.id, nome: m.nome, perfil: m.perfil || "" }));
    return new Response(JSON.stringify(lista), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  } catch {
    return json([]);
  }
};

export const config = { path: "/api/depoimentos" };
