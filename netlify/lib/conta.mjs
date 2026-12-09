// Contas de clientes: login com Google, sessão segura e registro das compras.
import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { PLANOS, env, assinarCom, confere } from "./comum.mjs";
import { ADMINS } from "./admins.mjs";

const COOKIE = "fc_sessao";
const DIAS = 30;

export function compras() {
  return getStore({ name: "compras", consistency: "strong" });
}

export function hashEmail(email) {
  return createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex");
}

/* ---------- Sessão (cookie assinado, só o servidor lê) ---------- */
export function cookieSessao(usuario) {
  const dados = Buffer.from(JSON.stringify({
    e: usuario.email, n: usuario.nome || "", f: usuario.foto || "",
    x: Date.now() + DIAS * 864e5
  })).toString("base64url");
  const valor = `${dados}.${assinarCom("sessao", dados)}`;
  return `${COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DIAS * 86400}`;
}

export function cookieSair() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function lerSessao(req) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)\\.([A-Za-z0-9_-]+)`).exec(req.headers.get("cookie") || "");
  if (!m || !confere("sessao", m[1], m[2])) return null;
  try {
    const s = JSON.parse(Buffer.from(m[1], "base64url").toString());
    if (!s.e || Date.now() > s.x) return null;
    return { email: s.e, nome: s.n, foto: s.f };
  } catch {
    return null;
  }
}

/* ---------- Google: confere o token de login ---------- */
export async function verificarGoogle(credencial) {
  const clientId = env("GOOGLE_CLIENT_ID");
  if (!clientId || !/^[A-Za-z0-9._-]{20,4000}$/.test(String(credencial || ""))) return null;
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credencial));
  if (!r.ok) return null;
  const t = await r.json();
  const emissorOk = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  const validoAte = Number(t.exp) * 1000;
  if (t.aud !== clientId || !emissorOk || !(validoAte > Date.now())) return null;
  if (t.email_verified !== "true" && t.email_verified !== true) return null;
  return { email: String(t.email).toLowerCase(), nome: String(t.name || "").slice(0, 60), foto: String(t.picture || "") };
}

/* ---------- Compras ---------- */
// Guarda quem pediu o Pix, para ligar a compra à conta quando for aprovada
export async function guardarPedido(idPagamento, email, plano, valor, cupom) {
  await compras().setJSON(`pedido/${idPagamento}`, {
    email: email.toLowerCase(), plano, criado: Date.now(),
    valor: typeof valor === "number" ? valor : PLANOS[plano].valor, cupom: cupom || null
  });
}

// Confere o pagamento na InfinitePay e, se foi pago no valor certo, registra a compra.
// Devolve { estado: "aprovado" | "pendente" | "revisar" | "desconhecido", plano }
export async function registrarSeAprovadoIP({ orderNsu, transactionNsu, slug }) {
  const store = compras();
  const pedido = await store.get(`pedido/${orderNsu}`, { type: "json" });
  if (!pedido || !PLANOS[pedido.plano]) return { estado: "desconhecido" };
  const chave = `cliente/${hashEmail(pedido.email)}/${orderNsu}`;
  if (await store.get(chave)) return { estado: "aprovado", plano: pedido.plano };
  if (!transactionNsu || !slug) return { estado: "pendente", plano: pedido.plano };
  const { conferir } = await import("./infinitepay.mjs");
  const c = await conferir({ orderNsu, transactionNsu, slug });
  if (!c || !c.pago) return { estado: "pendente", plano: pedido.plano };
  // Confere o valor: o link é criado pelo servidor com o preço certo; qualquer valor menor vai para revisão.
  const esperado = Math.round(pedido.valor * 100);
  if (c.valorCentavos === null || c.valorCentavos < esperado - 1) {
    console.error("InfinitePay valor diferente", orderNsu, c.valorCentavos, esperado);
    return { estado: "revisar", plano: pedido.plano };
  }
  await registrarCompra(orderNsu, pedido.plano, { date_approved: new Date().toISOString() }, c.metodo === "credit_card" ? "cartao" : "pix");
  return { estado: "aprovado", plano: pedido.plano };
}

export async function registrarCompra(idPagamento, idPlano, p, origem = "pix") {
  const store = compras();
  const pedido = await store.get(`pedido/${idPagamento}`, { type: "json" });
  const email = pedido?.email || String(p?.payer?.email || "").toLowerCase();
  if (!email) return;
  const chave = `cliente/${hashEmail(email)}/${idPagamento}`;
  if (await store.get(chave)) return; // já registrada
  const valorPago = typeof pedido?.valor === "number" ? pedido.valor : PLANOS[idPlano].valor;
  const data = p?.date_approved || new Date().toISOString();
  await store.setJSON(chave, {
    id: idPagamento, plano: idPlano, nome: PLANOS[idPlano].nome, valor: valorPago,
    data, email, origem, cupom: pedido?.cupom || null
  });
  if (pedido?.cupom) {
    try {
      const { registrarUso } = await import("./cupons.mjs");
      await registrarUso(pedido.cupom, idPagamento, { valor: valorPago, plano: idPlano, data, email });
    } catch (e) { console.error("cupom", e.message); }
  }
}

export async function listarCompras(email) {
  const store = compras();
  const { blobs } = await store.list({ prefix: `cliente/${hashEmail(email)}/` });
  const lista = (await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
  return lista.sort((a, b) => String(b.data).localeCompare(String(a.data)));
}

// Nível de acesso do cliente: 0 nada, 1 Iniciante, 2 Pro, 3 Supremo
export const NIVEL = { start: 1, pro: 2, live: 3 };
export async function nivelDe(email) {
  if (ehAdmin(email)) return 3; // administradores veem todos os painéis
  let nivel = 0;
  for (const c of await listarCompras(email)) nivel = Math.max(nivel, NIVEL[c.plano] || 0);
  return nivel;
}

/* ---------- Administradores ---------- */
// Lista em netlify/lib/admins.mjs, mais os e-mails da variável ADMIN_EMAILS na Netlify (separados por vírgula)
export function listaAdmins() {
  const extra = env("ADMIN_EMAILS").split(",");
  return [...new Set([...ADMINS, ...extra].map((e) => String(e).trim().toLowerCase()).filter((e) => e.includes("@")))];
}
export function ehAdmin(email) {
  return !!email && listaAdmins().includes(String(email).toLowerCase());
}

// Todas as compras (para o painel de administração)
export async function todasCompras() {
  const store = compras();
  const { blobs } = await store.list({ prefix: "cliente/" });
  const lista = await Promise.all(blobs.map(async (b) => {
    const c = await store.get(b.key, { type: "json" });
    if (!c) return null;
    if (!c.email && !String(c.id).startsWith("manual-")) {
      const ped = await store.get(`pedido/${c.id}`, { type: "json" });
      c.email = ped?.email || "";
    }
    return { ...c, chave: b.key };
  }));
  return lista.filter(Boolean).sort((a, b) => String(b.data).localeCompare(String(a.data)));
}

// Liberação manual de um plano (ex.: cliente pagou com outra conta, cortesia, parceiro)
export async function liberarManual(email, idPlano, quem) {
  const id = "manual-" + Date.now().toString(36);
  await compras().setJSON(`cliente/${hashEmail(email)}/${id}`, {
    id, plano: idPlano, nome: PLANOS[idPlano].nome, valor: 0,
    data: new Date().toISOString(), email: email.toLowerCase(), origem: "manual", por: quem
  });
  return id;
}

export async function removerAcesso(chave) {
  if (!/^cliente\/[0-9a-f]{64}\/[A-Za-z0-9-]{1,40}$/.test(chave)) return false;
  await compras().delete(chave);
  return true;
}
