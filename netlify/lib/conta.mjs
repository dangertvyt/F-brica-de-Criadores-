// Contas de clientes: login com Google, sessão segura e registro das compras.
import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { PLANOS, MP_API, env, assinarCom, confere } from "./comum.mjs";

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
export async function guardarPedido(idPagamento, email, plano) {
  await compras().setJSON(`pedido/${idPagamento}`, { email: email.toLowerCase(), plano, criado: Date.now() });
}

// Confere o pagamento no Mercado Pago e, se aprovado no valor certo, registra a compra
export async function registrarSeAprovado(idPagamento) {
  const r = await fetch(`${MP_API}/v1/payments/${idPagamento}`, {
    headers: { "Authorization": `Bearer ${env("MP_ACCESS_TOKEN")}` }
  });
  if (!r.ok) return null;
  const p = await r.json();
  const idPlano = String(p.external_reference || "").split(":")[0];
  const plano = PLANOS[idPlano];
  if (!plano || p.status !== "approved" || p.payment_method_id !== "pix") return { p, idPlano, ok: false };
  if (Math.abs(Number(p.transaction_amount) - plano.valor) >= 0.005) return { p, idPlano, ok: false };
  await registrarCompra(String(p.id), idPlano, p);
  return { p, idPlano, ok: true };
}

export async function registrarCompra(idPagamento, idPlano, p) {
  const store = compras();
  const pedido = await store.get(`pedido/${idPagamento}`, { type: "json" });
  const email = pedido?.email || String(p?.payer?.email || "").toLowerCase();
  if (!email) return;
  const chave = `cliente/${hashEmail(email)}/${idPagamento}`;
  if (await store.get(chave)) return; // já registrada
  await store.setJSON(chave, {
    id: idPagamento, plano: idPlano, nome: PLANOS[idPlano].nome, valor: PLANOS[idPlano].valor,
    data: p?.date_approved || new Date().toISOString()
  });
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
  let nivel = 0;
  for (const c of await listarCompras(email)) nivel = Math.max(nivel, NIVEL[c.plano] || 0);
  return nivel;
}
