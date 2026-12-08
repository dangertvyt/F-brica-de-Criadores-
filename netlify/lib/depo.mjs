// Depoimentos em vídeo guardados no armazenamento da própria Netlify (Netlify Blobs).
// O vídeo é enviado em partes de 3 MB e servido em partes, para caber nos limites das funções.
import { getStore } from "@netlify/blobs";

export const PARTE = 3 * 1024 * 1024;          // 3 MB por parte
export const MAX_BYTES = 60 * 1024 * 1024;     // até 60 MB por vídeo
export const MAX_PENDENTES = 30;               // trava contra spam
export const TIPOS = ["video/mp4", "video/quicktime", "video/webm"];

export function loja() {
  return getStore({ name: "depoimentos", consistency: "strong" });
}

export function idValido(id) {
  return /^[0-9a-f-]{36}$/.test(String(id || ""));
}

export function limpar(txt, max) {
  return String(txt || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
}

export async function lerMeta(store, id) {
  return store.get(`meta/${id}`, { type: "json" });
}

export async function todasMetas(store) {
  const { blobs } = await store.list({ prefix: "meta/" });
  const metas = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
  return metas.filter(Boolean).sort((a, b) => (b.criado || 0) - (a.criado || 0));
}

export async function apagar(store, meta) {
  const total = meta.partes || 0;
  await Promise.all(Array.from({ length: total }, (_, n) => store.delete(`parte/${meta.id}/${n}`)));
  await store.delete(`meta/${meta.id}`);
}
