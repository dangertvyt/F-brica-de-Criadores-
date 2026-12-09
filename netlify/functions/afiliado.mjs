// Área do afiliado. GET /api/afiliado -> { cupons, vendas, totais }
// Afiliado é quem tem pelo menos um cupom ligado ao seu e-mail (criado pelo administrador).
import { json, env } from "../lib/comum.mjs";
import { lerSessao } from "../lib/conta.mjs";
import { cuponsDoAfiliado, vendasAfiliado, emailDoToken } from "../lib/cupons.mjs";

export default async (req) => {
  // Duas formas de entrar: o link secreto que o administrador manda (?t=...) ou a conta Google do afiliado.
  const t = new URL(req.url).searchParams.get("t");
  let u = null;
  if (t) {
    const email = await emailDoToken(t);
    if (!email) return json({ erro: "Link de acompanhamento inválido. Peça um novo para a Fábrica de Criadores.", linkInvalido: true }, 403);
    u = { email, nome: "", foto: "" };
  } else {
    u = lerSessao(req);
  }
  if (!u) return json({ erro: "Entre com a sua conta Google.", login: true }, 401);
  const cupons = await cuponsDoAfiliado(u.email);
  if (!cupons.length) return json({ erro: "Esta conta ainda não é afiliada da Fábrica de Criadores.", naoAfiliado: true }, 403);
  const vendas = await vendasAfiliado(u.email);
  const site = env("URL") || new URL(req.url).origin;
  const soma = (l, k) => Math.round(l.reduce((a, v) => a + (Number(v[k]) || 0), 0) * 100) / 100;
  return json({
    usuario: { email: u.email, nome: u.nome, foto: u.foto },
    cupons: cupons.map((c) => ({
      codigo: c.codigo, desconto: c.desconto, comissao: c.comissao, usos: c.usos || 0, ativo: c.ativo,
      validade: c.validade || null, link: `${site}/?ref=${encodeURIComponent(c.codigo)}`
    })),
    vendas: vendas.map(({ chave, afiliado, ...v }) => v),
    totais: {
      vendas: vendas.length, faturado: soma(vendas, "valor"), comissao: soma(vendas, "comissao"),
      aReceber: soma(vendas.filter((v) => !v.pago), "comissao"), recebido: soma(vendas.filter((v) => v.pago), "comissao")
    }
  });
};

export const config = { path: "/api/afiliado" };
