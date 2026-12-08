// Entrega um vídeo de depoimento em pedaços (o navegador pede por partes).
// GET /api/video?id=...            -> só vídeos aprovados
// GET /api/video?id=...&adm=...    -> prévia para o administrador (vídeos pendentes)
import { confere } from "../lib/comum.mjs";
import { loja, idValido, lerMeta, PARTE } from "../lib/depo.mjs";

export default async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  if (!idValido(id)) return new Response("Não encontrado", { status: 404 });
  const store = loja();
  const meta = await lerMeta(store, id);
  const admin = confere("adm", id, url.searchParams.get("adm"));
  if (!meta || (meta.status !== "aprovado" && !(admin && meta.status === "pendente"))) {
    return new Response("Não encontrado", { status: 404 });
  }

  const total = meta.tamanho;
  let inicio = 0, fim = total - 1;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (m) {
    if (m[1] === "" && m[2] !== "") { inicio = Math.max(0, total - Number(m[2])); }
    else { inicio = Number(m[1] || 0); if (m[2] !== "") fim = Math.min(Number(m[2]), total - 1); }
  }
  if (inicio >= total || inicio > fim) {
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } });
  }

  // Responde no máximo até o fim da parte onde o pedido começa
  const n = Math.floor(inicio / PARTE);
  const fimParte = Math.min((n + 1) * PARTE, total) - 1;
  fim = Math.min(fim, fimParte);
  const buf = await store.get(`parte/${id}/${n}`, { type: "arrayBuffer" });
  if (!buf) return new Response("Não encontrado", { status: 404 });
  const pedaco = buf.slice(inicio - n * PARTE, fim - n * PARTE + 1);

  return new Response(pedaco, {
    status: 206,
    headers: {
      "content-type": meta.tipo,
      "content-length": String(pedaco.byteLength),
      "content-range": `bytes ${inicio}-${fim}/${total}`,
      "accept-ranges": "bytes",
      "cache-control": meta.status === "aprovado" ? "public, max-age=86400" : "private, no-store",
      "x-content-type-options": "nosniff"
    }
  });
};

export const config = { path: "/api/video" };
