// Cupons de desconto e afiliados.
// Um cupom pode ser só de desconto, ou pertencer a um afiliado (que ganha comissão nas vendas com ele).
import { getStore } from "@netlify/blobs";
import { PLANOS } from "./comum.mjs";
import { hashEmail } from "./conta.mjs";

// Link secreto para o afiliado acompanhar as vendas sem precisar entrar com o Google.
export async function tokenAfiliado(email) {
  const { assinarCom } = await import("./comum.mjs");
  const e = String(email).trim().toLowerCase();
  return Buffer.from(e).toString("base64url") + "." + assinarCom("afl", e).slice(0, 32);
}
export async function emailDoToken(t) {
  const { assinarCom } = await import("./comum.mjs");
  const m = /^([A-Za-z0-9_-]{4,200})\.([A-Za-z0-9_-]{32})$/.exec(String(t || ""));
  if (!m) return null;
  let e; try { e = Buffer.from(m[1], "base64url").toString("utf8"); } catch { return null; }
  const { timingSafeEqual } = await import("node:crypto");
  const a = Buffer.from(assinarCom("afl", e).slice(0, 32)), b = Buffer.from(m[2]);
  return a.length === b.length && timingSafeEqual(a, b) ? e : null;
}
export async function linkAcompanhar(site, email) {
  return `${site}/afiliado.html?t=${await tokenAfiliado(email)}`;
}

export function cuponsStore() {
  return getStore({ name: "cupons", consistency: "strong" });
}

export function normalizarCodigo(c) {
  return String(c || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);
}

export function precoComDesconto(valor, desconto) {
  const d = Math.min(90, Math.max(0, Number(desconto) || 0));
  return Math.round(valor * (100 - d)) / 100;
}

export async function lerCupom(codigo) {
  const c = normalizarCodigo(codigo);
  if (!c) return null;
  return cuponsStore().get(`cupom/${c}`, { type: "json" });
}

export async function todosCupons() {
  const s = cuponsStore();
  const { blobs } = await s.list({ prefix: "cupom/" });
  const l = (await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })))).filter(Boolean);
  return l.sort((a, b) => (b.criado || 0) - (a.criado || 0));
}

// Confere se o cupom vale para este plano e este cliente. Devolve { ok, erro, cupom, valor }
export async function validarCupom(codigo, idPlano, emailCliente) {
  const plano = PLANOS[idPlano];
  if (!plano) return { ok: false, erro: "Plano inválido." };
  const cupom = await lerCupom(codigo);
  if (!cupom || !cupom.ativo) return { ok: false, erro: "Cupom inválido ou desativado." };
  if (cupom.validade && Date.now() > new Date(cupom.validade + "T23:59:59-03:00").getTime()) return { ok: false, erro: "Este cupom expirou." };
  if (cupom.limite && (cupom.usos || 0) >= cupom.limite) return { ok: false, erro: "Este cupom já atingiu o limite de usos." };
  if (Array.isArray(cupom.planos) && cupom.planos.length && !cupom.planos.includes(idPlano)) return { ok: false, erro: "Este cupom não vale para este plano." };
  if (cupom.afiliado && emailCliente && cupom.afiliado === String(emailCliente).toLowerCase()) return { ok: false, erro: "Você não pode usar o seu próprio cupom de afiliado." };
  return { ok: true, cupom, valor: precoComDesconto(plano.valor, cupom.desconto) };
}

// Registra o uso do cupom e a venda do afiliado (chamado quando o Pix é aprovado)
export async function registrarUso(codigo, idPagamento, dados) {
  const s = cuponsStore();
  const cupom = await lerCupom(codigo);
  if (!cupom) return;
  const marca = `uso/${cupom.codigo}/${idPagamento}`;
  if (await s.get(marca)) return; // já contado
  await s.setJSON(marca, { em: Date.now() });
  cupom.usos = (cupom.usos || 0) + 1;
  await s.setJSON(`cupom/${cupom.codigo}`, cupom);
  if (cupom.afiliado) {
    const comissao = Math.round(dados.valor * (Number(cupom.comissao) || 0)) / 100;
    await s.setJSON(`afiliado/${hashEmail(cupom.afiliado)}/${idPagamento}`, {
      id: idPagamento, afiliado: cupom.afiliado, codigo: cupom.codigo, plano: dados.plano, nomePlano: PLANOS[dados.plano]?.nome || "",
      valor: dados.valor, comissao, pago: false, data: dados.data, cliente: mascararEmail(dados.email)
    });
  }
}

export function mascararEmail(e) {
  const [u, d] = String(e || "").split("@");
  if (!d) return "";
  return (u.slice(0, 2) + "***@" + d);
}

export async function vendasAfiliado(email) {
  const s = cuponsStore();
  const { blobs } = await s.list({ prefix: `afiliado/${hashEmail(email)}/` });
  const l = (await Promise.all(blobs.map(async (b) => ({ ...(await s.get(b.key, { type: "json" })), chave: b.key })))).filter((x) => x.id);
  return l.sort((a, b) => String(b.data).localeCompare(String(a.data)));
}

export async function todasVendasAfiliados() {
  const s = cuponsStore();
  const { blobs } = await s.list({ prefix: "afiliado/" });
  return (await Promise.all(blobs.map(async (b) => ({ ...(await s.get(b.key, { type: "json" })), chave: b.key })))).filter((x) => x.id);
}

export async function marcarPago(emailAfiliado) {
  const s = cuponsStore();
  const l = await vendasAfiliado(emailAfiliado);
  let n = 0;
  for (const v of l) {
    if (v.pago) continue;
    const { chave, ...dados } = v;
    await s.setJSON(chave, { ...dados, pago: true, pagoEm: new Date().toISOString() });
    n++;
  }
  return n;
}

export async function cuponsDoAfiliado(email) {
  return (await todosCupons()).filter((c) => c.afiliado === String(email).toLowerCase());
}
