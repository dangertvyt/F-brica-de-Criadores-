// Entrega os módulos do painel SÓ para quem está logado e comprou.
// GET /api/modulos -> { usuario, planos: [{ id, nome, liberado, modulos: [{ id, titulo, html? }] }] }
// Criador Pro libera também o Iniciante; Criador Supremo libera tudo.
import { PLANOS, json } from "../lib/comum.mjs";
import { lerSessao, nivelDe, NIVEL, ehAdmin } from "../lib/conta.mjs";
import { CONTEUDO } from "../conteudo/modulos.mjs";
import { cuponsDoAfiliado } from "../lib/cupons.mjs";

export default async (req) => {
  const u = lerSessao(req);
  if (!u) return json({ erro: "Entre com a sua conta Google." }, 401);

  let nivel = 0;
  try {
    nivel = await nivelDe(u.email);
  } catch (e) {
    console.error("compras", e.message);
  }

  const planos = Object.keys(NIVEL).map((id) => {
    const liberado = nivel >= NIVEL[id];
    return {
      id, nome: PLANOS[id].nome, liberado,
      modulos: (CONTEUDO[id] || []).map((m) => liberado ? { id: m.id, titulo: m.titulo, html: m.html } : { id: m.id, titulo: m.titulo })
    };
  });
  let afiliado = false;
  try { afiliado = (await cuponsDoAfiliado(u.email)).length > 0; } catch { afiliado = false; }
  return json({ usuario: { email: u.email, nome: u.nome, foto: u.foto }, nivel, planos, admin: ehAdmin(u.email), afiliado });
};

export const config = { path: "/api/modulos" };
