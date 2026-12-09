// Confere um cupom antes de gerar o Pix. POST /api/cupom { codigo, plano } -> { ok, codigo, desconto, valor }
import { PLANOS, json, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao } from "../lib/conta.mjs";
import { validarCupom } from "../lib/cupons.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  if (!origemOk(req)) return recusarOrigem();
  let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const u = lerSessao(req);
  const v = await validarCupom(c.codigo, String(c.plano || ""), u?.email);
  if (!v.ok) return json({ erro: v.erro }, 400);
  return json({ ok: true, codigo: v.cupom.codigo, desconto: v.cupom.desconto, valor: v.valor, original: PLANOS[c.plano].valor });
};

export const config = { path: "/api/cupom" };
