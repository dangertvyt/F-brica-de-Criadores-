// Área do cliente com login Google.
//   GET  /api/sessao  -> { googleClientId, logado, usuario?, compras? }
//   POST /api/login   { credential }  (token do botão "Entrar com Google")
//   POST /api/logout
import { PLANOS, env, json, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao, cookieSessao, cookieSair, verificarGoogle, listarCompras, ehAdmin } from "../lib/conta.mjs";
import { cuponsDoAfiliado } from "../lib/cupons.mjs";

function comCookie(resposta, cookie) {
  resposta.headers.append("set-cookie", cookie);
  return resposta;
}

export default async (req) => {
  const acao = new URL(req.url).pathname.split("/").pop();
  if (req.method !== "GET" && !origemOk(req)) return recusarOrigem();

  if (acao === "sessao" && req.method === "GET") {
    const base = { googleClientId: env("GOOGLE_CLIENT_ID") || null };
    const u = lerSessao(req);
    if (!u) return json({ ...base, logado: false });
    let lista = [];
    try { lista = await listarCompras(u.email); } catch (e) { console.error("compras", e.message); }
    const comprasCliente = lista.map((c) => {
      const link = env(PLANOS[c.plano]?.produto || "");
      return { plano: c.plano, nome: c.nome, valor: c.valor, data: c.data, download: /^https:\/\//i.test(link) ? link : null };
    });
    let afiliado = false;
    try { afiliado = (await cuponsDoAfiliado(u.email)).length > 0; } catch { afiliado = false; }
    return json({ ...base, logado: true, usuario: u, compras: comprasCliente, admin: ehAdmin(u.email), afiliado });
  }

  if (acao === "login" && req.method === "POST") {
    if (!env("GOOGLE_CLIENT_ID") || env("SITE_SECRET").length < 24) return json({ erro: "Login ainda não configurado." }, 503);
    let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
    let usuario = null;
    try { usuario = await verificarGoogle(c.credential); } catch { usuario = null; }
    if (!usuario) return json({ erro: "Não foi possível entrar com o Google. Tente de novo." }, 401);
    return comCookie(json({ ok: true, usuario }), cookieSessao(usuario));
  }

  if (acao === "logout" && req.method === "POST") {
    return comCookie(json({ ok: true }), cookieSair());
  }

  return json({ erro: "Não encontrado." }, 404);
};

export const config = { path: ["/api/sessao", "/api/login", "/api/logout"] };
