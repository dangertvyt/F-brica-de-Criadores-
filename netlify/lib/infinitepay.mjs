// Checkout da InfinitePay: cria o link de pagamento (Pix ou cartão) e confere se foi pago.
// Documentação: https://www.infinitepay.io/checkout-documentacao
// Variáveis na Netlify:
//   INFINITEPAY_HANDLE  sua InfiniteTag, sem o "$" (padrão: fabricadecriadores)
//   INFINITEPAY_API_KEY opcional (só para opções extras do checkout)
import { env } from "./comum.mjs";

const BASES = ["https://api.checkout.infinitepay.io", "https://api.infinitepay.io/invoices/public/checkout"];

export function handle() {
  return String(env("INFINITEPAY_HANDLE") || "fabricadecriadores").trim().replace(/^\$/, "");
}

async function chamar(caminho, corpo) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (env("INFINITEPAY_API_KEY")) headers["X-Api-Key"] = env("INFINITEPAY_API_KEY");
  let ultimo = null;
  for (const base of BASES) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(base + caminho, { method: "POST", headers, body: JSON.stringify(corpo), signal: ctl.signal });
      const d = await r.json().catch(() => ({}));
      if (r.status === 404) { ultimo = { status: 404, d }; continue; } // tenta o outro endereço
      return { status: r.status, ok: r.ok, d };
    } catch (e) {
      ultimo = { status: 0, d: { erro: e.message } };
    } finally { clearTimeout(t); }
  }
  return { ok: false, ...ultimo };
}

// Cria o link de pagamento. valorCentavos: inteiro (R$ 24,99 = 2499)
export async function criarLink({ orderNsu, valorCentavos, descricao, email, nome, site }) {
  const corpo = {
    handle: handle(),
    order_nsu: orderNsu,
    items: [{ quantity: 1, price: valorCentavos, description: descricao }],
    redirect_url: `${site}/?pagamento=retorno`,
    webhook_url: `${site}/api/ip-webhook`,
    customer: { name: String(nome || "").slice(0, 100) || undefined, email }
  };
  const r = await chamar("/links", corpo);
  const url = r.d?.url || r.d?.payment_url || r.d?.link || r.d?.checkout_url;
  if (!r.ok || !/^https:\/\//.test(String(url || ""))) {
    console.error("InfinitePay links", r.status, JSON.stringify(r.d).slice(0, 300));
    return null;
  }
  return String(url);
}

// Pergunta à InfinitePay se o pagamento foi feito. Devolve { pago, valorCentavos, metodo }
export async function conferir({ orderNsu, transactionNsu, slug }) {
  const r = await chamar("/payment_check", { handle: handle(), order_nsu: orderNsu, transaction_nsu: transactionNsu, slug });
  if (!r.ok) { console.error("InfinitePay payment_check", r.status, JSON.stringify(r.d).slice(0, 300)); return null; }
  const d = r.d || {};
  const valor = Number(d.amount ?? d.paid_amount);
  return { pago: d.success !== false && d.paid === true, valorCentavos: Number.isFinite(valor) ? valor : null, metodo: String(d.capture_method || "") };
}
