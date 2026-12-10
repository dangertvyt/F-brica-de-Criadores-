// Cria uma cobrança Pix no Mercado Pago para o plano escolhido.
// Precisa estar logado com Google: a compra fica ligada à conta do cliente.
// Entrada (POST JSON): { plano: "start" | "pro" | "live" }
// Saída: { id, sig, qr_code, qr_code_base64, valor, expira }
import { PLANOS, MP_API, env, json, assinar, novoId, expiraEm, configOk, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao, guardarPedido } from "../lib/conta.mjs";
import { validarCupom } from "../lib/cupons.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  if (!origemOk(req)) return recusarOrigem();
  if (configOk().length) return json({ erro: "O pagamento ainda não foi configurado." }, 503);

  const u = lerSessao(req);
  if (!u) return json({ erro: "Entre com a sua conta Google para comprar.", login: true }, 401);

  let corpo;
  try { corpo = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const idPlano = String(corpo?.plano || "");
  const plano = PLANOS[idPlano];
  if (!plano) return json({ erro: "Plano inválido." }, 400);

  // Cupom de desconto (opcional): o valor é sempre calculado aqui no servidor
  let valor = plano.valor, cupom = null;
  if (corpo.cupom) {
    const v = await validarCupom(corpo.cupom, idPlano, u.email);
    if (!v.ok) return json({ erro: v.erro, cupomInvalido: true }, 400);
    valor = v.valor; cupom = v.cupom.codigo;
  }

  const site = env("URL");
  const aviso = /^https:\/\//.test(site) ? `${site}/api/mp-webhook` : undefined;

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
        transaction_amount: valor,
        description: `Fábrica de Criadores - Plano ${plano.nome}${cupom ? " (cupom " + cupom + ")" : ""}`,
        payment_method_id: "pix",
        external_reference: `${idPlano}:${novoId()}`,
        date_of_expiration: expiraEm(30),
        notification_url: aviso,
        payer: { email: u.email }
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

  try { await guardarPedido(String(dados.id), u.email, idPlano, valor, cupom); } catch (e) { console.error("pedido", e.message); }

  return json({
    id: String(dados.id),
    sig: assinar(dados.id),
    plano: idPlano,
    valor,
    cupom,
    qr_code: t.qr_code,
    qr_code_base64: t.qr_code_base64 || "",
    expira: dados.date_of_expiration || null
  });
};

export const config = { path: "/api/pix" };
