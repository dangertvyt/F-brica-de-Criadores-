// Aviso automático da InfinitePay quando um pagamento é aprovado.
// O aviso não vem assinado, então o site SEMPRE confere na InfinitePay antes de liberar.
import { json } from "../lib/comum.mjs";
import { registrarSeAprovadoIP } from "../lib/conta.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  let d; try { d = await req.json(); } catch { return json({ erro: "inválido" }, 400); }
  const orderNsu = String(d?.order_nsu || ""), transactionNsu = String(d?.transaction_nsu || ""), slug = String(d?.invoice_slug || d?.slug || "");
  if (!/^fc[a-z0-9]{8,30}$/.test(orderNsu)) return json({ ok: true, ignorado: true }); // não é um pedido deste site
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(transactionNsu) || !/^[A-Za-z0-9_-]{1,80}$/.test(slug)) return json({ erro: "inválido" }, 400);
  try {
    const r = await registrarSeAprovadoIP({ orderNsu, transactionNsu, slug });
    // pendente: responde erro para a InfinitePay tentar de novo daqui a pouco
    if (r.estado === "pendente") return json({ ok: false }, 400);
    return json({ ok: true });
  } catch (e) {
    console.error("ip-webhook", e.message);
    return json({ ok: false }, 500);
  }
};

export const config = { path: "/api/ip-webhook" };
