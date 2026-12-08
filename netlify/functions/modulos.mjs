// Entrega os módulos do painel SÓ para quem está logado e comprou.
// GET /api/modulos -> { usuario, planos: [{ id, nome, liberado, modulos: [{ id, titulo, html? }] }] }
// Criador Pro libera também o Iniciante; Criador Supremo libera tudo.
import { PLANOS, json } from "../lib/comum.mjs";
import { lerSessao, listarCompras } from "../lib/conta.mjs";
import { CONTEUDO } from "../conteudo/modulos.mjs";

const NIVEL = { start: 1, pro: 2, live: 3 };

export default async (req) => {
  const u = lerSessao(req);
  if (!u) return json({ erro: "Entre com a sua conta Google." }, 401);

  let nivel = 0;
  try {
    for (const c of await listarCompras(u.email)) nivel = Math.max(nivel, NIVEL[c.plano] || 0);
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
  return json({ usuario: { email: u.email, nome: u.nome, foto: u.foto }, nivel, planos });
};

export const config = { path: "/api/modulos" };
