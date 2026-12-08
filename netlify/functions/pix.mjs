// Cria uma cobrança Pix no Mercado Pago para o plano escolhido.
// Entrada (POST JSON): { plano: "start" | "pro" | "live", email: "cliente@email.com" }
// Saída: { id, sig, qr_code, qr_code_base64, valor, expira }
import { PLANOS, MP_API, env, json, assinar, novoId, expiraEm, configOk } from "../lib/comum.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);

  const faltando = configOk();
  if (faltando.length) return json({ erro: "O pagamento ainda não foi configurado." }, 503);

  let corpo;
  try { corpo = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }

  const plano = PLANOS[String(corpo?.plano || "")];
  if (!plano) return json({ erro: "Plano inválido." }, 400);

  const email = String(corpo?.email || "").trim().toLowerCase();
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ erro: "Digite um e-mail válido." }, 400);
  }

  const idPlano = String(corpo.plano);
  const referencia = `${idPlano}:${novoId()}`;

  let r, dados;
  try {
    r = await fetch(`${MP_API}/v1/payments`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env("MP_ACCESS_TOKEN")}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": novoId()
      },
      body: JSON.stringify({
        transaction_amount: plano.valor,
        description: `Fábrica de Criadores - Plano ${plano.nome}`,
        payment_method_id: "pix",
        external_reference: referencia,
        date_of_expiration: expiraEm(30),
        payer: { email }
      })
    });
    dados = await r.json();
  } catch {
    return json({ erro: "Não foi possível falar com o Mercado Pago. Tente de novo." }, 502);
  }

  const t = dados?.point_of_interaction?.transaction_data;
  if (!r.ok || !dados?.id || !t?.qr_code) {
    console.error("Erro Mercado Pago", r.status, dados?.message || dados?.error || "");
    return json({ erro: "Não foi possível gerar o Pix agora. Tente de novo em instantes." }, 502);
  }

  return json({
    id: String(dados.id),
    sig: assinar(dados.id),
    plano: idPlano,
    valor: plano.valor,
    qr_code: t.qr_code,
    qr_code_base64: t.qr_code_base64 || "",
    expira: dados.date_of_expiration || null
  });
};

export const config = { path: "/api/pix" };
