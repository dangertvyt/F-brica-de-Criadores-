// Entrega as imagens dos módulos SÓ para quem está logado e comprou o plano.
// GET /api/imagem?id=m1
import { lerSessao, nivelDe, NIVEL } from "../lib/conta.mjs";
import { IMAGENS } from "../conteudo/imagens.mjs";

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  const img = Object.prototype.hasOwnProperty.call(IMAGENS, id) ? IMAGENS[id] : null;
  if (!img) return new Response("Não encontrado", { status: 404 });
  const u = lerSessao(req);
  if (!u) return new Response("Entre com a sua conta", { status: 401 });
  let nivel = 0;
  try { nivel = await nivelDe(u.email); } catch { nivel = 0; }
  if (nivel < NIVEL[img.plano]) return new Response("Plano não liberado", { status: 403 });
  return new Response(Buffer.from(img.dados, "base64"), {
    headers: {
      "content-type": img.tipo,
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff"
    }
  });
};

export const config = { path: "/api/imagem" };
