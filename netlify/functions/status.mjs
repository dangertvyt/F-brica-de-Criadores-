// Confere no Mercado Pago se o Pix foi pago e, se foi, libera o painel do plano.
// Entrada (GET): /api/status?id=123&sig=assinatura
// Saída: { status: "pending" | "approved" | "expired" | "review" | ..., plano }
import { configOk, json, assinaturaValida } from "../lib/comum.mjs";
import { registrarSeAprovado } from "../lib/conta.mjs";

export default async (req) => {
  if (req.method !== "GET") return json({ erro: "Método não permitido." }, 405);
  if (configOk().length) return json({ erro: "O pagamento ainda não foi configurado." }, 503);

  const url = new URL(req.url);
  const id = String(url.searchParams.get("id") || "");
  if (!/^\d{1,20}$/.test(id) || !assinaturaValida(id, url.searchParams.get("sig"))) {
    return json({ erro: "Pagamento não encontrado." }, 404);
  }

  let res;
  try { res = await registrarSeAprovado(id); } catch { return json({ erro: "Não foi possível consultar o pagamento." }, 502); }
  if (!res || !res.idPlano) return json({ erro: "Pagamento não encontrado." }, 404);

  const p = res.p;
  if (p.status === "approved") return json({ status: res.ok ? "approved" : "review", plano: res.idPlano });
  const s = p.status === "cancelled" && p.status_detail === "expired" ? "expired" : String(p.status || "pending");
  return json({ status: s, plano: res.idPlano });
};

export const config = { path: "/api/status" };
