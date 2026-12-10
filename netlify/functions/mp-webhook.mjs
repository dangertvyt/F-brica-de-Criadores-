// Aviso automático do Mercado Pago quando um pagamento muda de situação.
// Garante que a compra fique registrada na conta do cliente mesmo se ele fechar a página.
// Por segurança, nada do aviso é confiado: o pagamento é sempre consultado de novo no Mercado Pago.
import { json, configOk } from "../lib/comum.mjs";
import { registrarSeAprovado } from "../lib/conta.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ ok: true });
  if (configOk().length) return json({ ok: true });
  const url = new URL(req.url);
  let corpo = {};
  try { corpo = await req.json(); } catch { /* alguns avisos vêm só na URL */ }
  const tipo = corpo.type || corpo.topic || url.searchParams.get("type") || url.searchParams.get("topic");
  const id = String(corpo?.data?.id || url.searchParams.get("data.id") || url.searchParams.get("id") || "");
  if (tipo === "payment" && /^\d{1,20}$/.test(id)) {
    try { await registrarSeAprovado(id); } catch (e) { console.error("webhook", e.message); }
  }
  return json({ ok: true });
};

export const config = { path: "/api/mp-webhook" };
