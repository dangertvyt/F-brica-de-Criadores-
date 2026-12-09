// Quando o cliente volta da InfinitePay, o site confere aqui se o pagamento caiu e libera o plano.
// Entrada (POST JSON): { order_nsu, transaction_nsu?, slug? }
// Saída: { status: "approved" | "pending" | "review", plano }
import { json, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { registrarSeAprovadoIP } from "../lib/conta.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  if (!origemOk(req)) return recusarOrigem();
  let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const orderNsu = String(c.order_nsu || ""), transactionNsu = String(c.transaction_nsu || ""), slug = String(c.slug || "");
  if (!/^fc[a-z0-9]{8,30}$/.test(orderNsu)) return json({ erro: "Pedido não encontrado." }, 404);
  if (transactionNsu && !/^[A-Za-z0-9_-]{1,80}$/.test(transactionNsu)) return json({ erro: "Pedido inválido." }, 400);
  if (slug && !/^[A-Za-z0-9_-]{1,80}$/.test(slug)) return json({ erro: "Pedido inválido." }, 400);
  let r;
  try { r = await registrarSeAprovadoIP({ orderNsu, transactionNsu, slug }); }
  catch (e) { console.error("confirmar", e.message); return json({ erro: "Não foi possível consultar o pagamento." }, 502); }
  if (r.estado === "desconhecido") return json({ erro: "Pedido não encontrado." }, 404);
  const status = { aprovado: "approved", pendente: "pending", revisar: "review" }[r.estado];
  return json({ status, plano: r.plano });
};

export const config = { path: "/api/confirmar" };
