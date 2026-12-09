// Conversa entre a Fábrica (administradores) e cada afiliado, dentro do site.
// chat/<hash do e-mail>/<tempo>-<sorteio>: { id, de: "admin" | "afiliado", autor, texto, data }
// chatInfo/<hash do e-mail>: { email, ultima, ultimoTexto, naoLidasAdmin, naoLidasAfiliado }
import { randomBytes } from "node:crypto";
import { cuponsStore } from "./cupons.mjs";
import { hashEmail } from "./conta.mjs";

const MAX_TEXTO = 800;
const MAX_POR_HORA = 40;

export function limparTexto(t) {
  return String(t || "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXTO);
}
export async function lerInfo(email) {
  return (await cuponsStore().get(`chatInfo/${hashEmail(email)}`, { type: "json" })) || { email, naoLidasAdmin: 0, naoLidasAfiliado: 0 };
}
export async function todasInfos() {
  const st = cuponsStore();
  const { blobs } = await st.list({ prefix: "chatInfo/" });
  return (await Promise.all(blobs.map((b) => st.get(b.key, { type: "json" })))).filter(Boolean);
}
export async function mensagens(email, limite = 150) {
  const st = cuponsStore();
  const { blobs } = await st.list({ prefix: `chat/${hashEmail(email)}/` });
  const chaves = blobs.map((b) => b.key).sort().slice(-limite);
  return (await Promise.all(chaves.map((k) => st.get(k, { type: "json" })))).filter(Boolean);
}
export async function enviar(email, de, autor, texto) {
  const e = String(email).trim().toLowerCase();
  const t = limparTexto(texto);
  if (!t) return { erro: "Escreva uma mensagem." };
  if (de === "afiliado") {
    const umaHora = Date.now() - 3600000;
    const recentes = (await mensagens(e, 60)).filter((m) => m.de === "afiliado" && Date.parse(m.data) > umaHora).length;
    if (recentes >= MAX_POR_HORA) return { erro: "Você mandou muitas mensagens seguidas. Espere um pouco." };
  }
  const agora = Date.now();
  const id = String(agora).padStart(15, "0") + "-" + randomBytes(3).toString("hex");
  const msg = { id, de, autor, texto: t, data: new Date(agora).toISOString() };
  const st = cuponsStore();
  await st.setJSON(`chat/${hashEmail(e)}/${id}`, msg);
  const info = await lerInfo(e);
  await st.setJSON(`chatInfo/${hashEmail(e)}`, {
    ...info, email: e, ultima: msg.data, ultimoTexto: t.slice(0, 80), ultimoDe: de,
    naoLidasAdmin: de === "afiliado" ? (info.naoLidasAdmin || 0) + 1 : (info.naoLidasAdmin || 0),
    naoLidasAfiliado: de === "admin" ? (info.naoLidasAfiliado || 0) + 1 : (info.naoLidasAfiliado || 0)
  });
  return { ok: true, msg };
}
export async function marcarLidas(email, quem) {
  const info = await lerInfo(email);
  const campo = quem === "admin" ? "naoLidasAdmin" : "naoLidasAfiliado";
  if (!info[campo]) return;
  await cuponsStore().setJSON(`chatInfo/${hashEmail(email)}`, { ...info, email: String(email).toLowerCase(), [campo]: 0 });
}
