// Desativado: o pagamento voltou para o Mercado Pago (pix.mjs, status.mjs, mp-webhook.mjs).
// Este arquivo fica só para substituir a versão da InfinitePay no GitHub.
export default async () => new Response(JSON.stringify({ erro: "Este endereço foi desativado." }), { status: 410, headers: { "Content-Type": "application/json" } });
export const config = { path: "/api/ip-webhook" };
