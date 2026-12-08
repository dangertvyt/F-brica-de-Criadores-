// Confere no Mercado Pago se o Pix foi pago e, se foi, libera o link do produto.
// Entrada (GET): /api/status?id=123&sig=assinatura
// Saída: { status: "pending" | "approved" | "expired" | ..., plano, download? }
import { PLANOS, MP_API, env, json, assinaturaValida, configOk } from "../lib/comum.mjs";

export default async (req) => {
  if (req.method !== "GET") return json({ erro: "Método não permitido." }, 405);
  if (configOk().length) return json({ erro: "O pagamento ainda não foi configurado." }, 503);

  const url = new URL(req.url);
  const id = String(url.searchParams.get("id") || "");
  const sig = url.searchParams.get("sig");
  if (!/^\d{1,20}$/.test(id) || !assinaturaValida(id, sig)) {
    return json({ erro: "Pagamento não encontrado." }, 404);
  }

  let r, p;
  try {
    r = await fetch(`${MP_API}/v1/payments/${id}`, {
      headers: { "Authorization": `Bearer ${env("MP_ACCESS_TOKEN")}` }
    });
    p = await r.json();
  } catch {
    return json({ erro: "Não foi possível consultar o pagamento." }, 502);
  }
  if (!r.ok) return json({ erro: "Pagamento não encontrado." }, 404);

  const idPlano = String(p.external_reference || "").split(":")[0];
  const plano = PLANOS[idPlano];
  if (!plano) return json({ erro: "Pagamento não encontrado." }, 404);

  if (p.status === "approved") {
    // Confere se foi pago o valor certo do plano, em Pix
    const valorOk = Math.abs(Number(p.transaction_amount) - plano.valor) < 0.005;
    if (!valorOk || p.payment_method_id !== "pix") {
      return json({ status: "review", plano: idPlano });
    }
    const download = env(plano.produto);
    if (!/^https:\/\//i.test(download)) {
      return json({ status: "approved", plano: idPlano, download: null });
    }
    return json({ status: "approved", plano: idPlano, download });
  }

  const s = p.status === "cancelled" && p.status_detail === "expired" ? "expired" : String(p.status || "pending");
  return json({ status: s, plano: idPlano });
};

export const config = { path: "/api/status" };
