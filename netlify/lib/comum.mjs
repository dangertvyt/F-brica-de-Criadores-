// Fábrica de Criadores — regras de venda que rodam SÓ no servidor (Netlify).
// Os preços cobrados de verdade são os daqui. Se mudar um preço, mude aqui
// e também em js/config.js (que só serve para mostrar o preço na tela).
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

export const PLANOS = {
  start: { nome: "Criador Iniciante", valor: 24.99, produto: "PRODUTO_START" },
  pro:   { nome: "Criador Pro",   valor: 49.99, produto: "PRODUTO_PRO" },
  live:  { nome: "Criador Supremo",  valor: 99.99, produto: "PRODUTO_LIVE" }
};

export const MP_API = "https://api.mercadopago.com";

export function env(nome) {
  const v = process.env[nome];
  return typeof v === "string" ? v.trim() : "";
}

export function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

// Assinatura que prova que o id do pagamento foi criado por este site.
// Sem ela, ninguém consegue consultar pagamentos de outras pessoas.
export function assinar(id) {
  const segredo = env("SITE_SECRET");
  if (segredo.length < 24) throw new Error("SITE_SECRET ausente ou curto");
  return createHmac("sha256", segredo).update("pix:" + String(id)).digest("base64url");
}

export function assinaturaValida(id, sig) {
  try {
    const esperado = Buffer.from(assinar(id));
    const recebido = Buffer.from(String(sig || ""));
    return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
  } catch {
    return false;
  }
}

// Assinatura genérica (envio de depoimento, prévia do administrador)
export function assinarCom(prefixo, id) {
  const segredo = env("SITE_SECRET");
  if (segredo.length < 24) throw new Error("SITE_SECRET ausente ou curto");
  return createHmac("sha256", segredo).update(prefixo + ":" + String(id)).digest("base64url");
}

export function confere(prefixo, id, sig) {
  try {
    const a = Buffer.from(assinarCom(prefixo, id));
    const b = Buffer.from(String(sig || ""));
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function senhaAdminOk(senha) {
  const certa = env("ADMIN_SENHA");
  if (certa.length < 8) return false;
  const a = createHmac("sha256", "adm").update(certa).digest();
  const b = createHmac("sha256", "adm").update(String(senha || "")).digest();
  return timingSafeEqual(a, b);
}

export function novoId() {
  return randomUUID();
}

// Data de expiração no formato que o Mercado Pago aceita (horário de Brasília)
export function expiraEm(minutos) {
  const d = new Date(Date.now() + minutos * 60000 - 3 * 3600000);
  const p = (n, t = 2) => String(n).padStart(t, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.000-03:00`;
}

export function configOk() {
  const faltando = ["MP_ACCESS_TOKEN", "SITE_SECRET"].filter((n) => !env(n));
  return faltando;
}

// Bloqueia pedidos que vêm de OUTROS sites (proteção contra CSRF).
// O navegador sempre informa a origem em POST/PUT; se ela não for este site, recusa.
export function origemOk(req) {
  const origem = req.headers.get("origin");
  if (!origem) return true;
  try {
    return new URL(origem).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

export function recusarOrigem() {
  return json({ erro: "Pedido recusado." }, 403);
}
