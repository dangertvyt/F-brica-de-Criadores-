// Cria o pagamento na InfinitePay (Pix ou cartão) para o plano escolhido.
// Precisa estar logado com Google: a compra fica ligada à conta do cliente.
// Entrada (POST JSON): { plano: "start" | "pro" | "live", cupom? }
// Saída: { url, pedido, valor } -> o navegador abre a página de pagamento da InfinitePay
import { randomBytes } from "node:crypto";
import { PLANOS, env, json, configOk, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao, guardarPedido } from "../lib/conta.mjs";
import { validarCupom } from "../lib/cupons.mjs";
import { criarLink } from "../lib/infinitepay.mjs";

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

  // Cupom (opcional): o valor é sempre calculado aqui no servidor
  let valor = plano.valor, cupom = null;
  if (corpo.cupom) {
    const v = await validarCupom(corpo.cupom, idPlano, u.email);
    if (!v.ok) return json({ erro: v.erro, cupomInvalido: true }, 400);
    valor = v.valor; cupom = v.cupom.codigo;
  }
  if (valor < 1) return json({ erro: "O valor mínimo de pagamento é R$ 1,00." }, 400);

  const site = (env("URL") || new URL(req.url).origin).replace(/\/$/, "");
  const pedido = "fc" + Date.now().toString(36) + randomBytes(5).toString("hex");
  try { await guardarPedido(pedido, u.email, idPlano, valor, cupom); }
  catch (e) { console.error("pedido", e.message); return json({ erro: "Não foi possível iniciar o pagamento. Tente de novo." }, 500); }

  const url = await criarLink({
    orderNsu: pedido, valorCentavos: Math.round(valor * 100),
    descricao: `Fábrica de Criadores - ${plano.nome}${cupom ? " (cupom " + cupom + ")" : ""}`,
    email: u.email, nome: u.nome, site
  });
  if (!url) return json({ erro: "Não foi possível abrir o pagamento agora. Tente de novo em instantes." }, 502);
  return json({ url, pedido, plano: idPlano, valor, cupom });
};

export const config = { path: "/api/checkout" };
