// "Quero ser afiliado": quem está logado pede para virar afiliado, informando o @ do TikTok.
// O e-mail vem da conta Google. O pedido aparece no painel de administração para aprovar.
//   GET  /api/quero-afiliado -> { status: null | "pendente" | "recusado" | "aprovado", afiliado }
//   POST /api/quero-afiliado { tiktok, aceito }
import { json, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao } from "../lib/conta.mjs";
import { cuponsDoAfiliado, lerPedidoAfiliado, salvarPedidoAfiliado, todosPedidosAfiliado } from "../lib/cupons.mjs";

const MAX_PENDENTES = 300;

export default async (req) => {
  if (req.method !== "GET" && !origemOk(req)) return recusarOrigem();
  const u = lerSessao(req);
  if (!u) return json({ erro: "Entre com a sua conta Google para pedir para ser afiliado.", login: true }, 401);
  const afiliado = (await cuponsDoAfiliado(u.email)).length > 0;
  const pedido = await lerPedidoAfiliado(u.email);

  if (req.method === "GET") return json({ afiliado, status: pedido?.status || null });
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);

  if (afiliado) return json({ erro: "Você já é afiliado da Fábrica de Criadores.", afiliado: true }, 400);
  if (pedido?.status === "pendente") return json({ erro: "Seu pedido já foi enviado e está em análise.", status: "pendente" }, 400);
  let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  // @ do TikTok: letras, números, ponto e sublinhado, até 24 caracteres
  const tiktok = String(c.tiktok || "").trim().replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  if (!/^[A-Za-z0-9._]{2,24}$/.test(tiktok)) return json({ erro: "Digite o @ do seu TikTok." }, 400);
  if (c.aceito !== true) return json({ erro: "Marque que você leu as regras do programa." }, 400);
  const pendentes = (await todosPedidosAfiliado()).filter((p) => p.status === "pendente").length;
  if (pendentes >= MAX_PENDENTES) return json({ erro: "Recebemos muitos pedidos agora. Tente de novo em alguns dias." }, 429);

  await salvarPedidoAfiliado({
    email: u.email, nome: String(u.nome || "").slice(0, 80), tiktok: "@" + tiktok.toLowerCase(),
    data: new Date().toISOString(), status: "pendente"
  });
  return json({ ok: true, status: "pendente" });
};

export const config = { path: "/api/quero-afiliado" };
