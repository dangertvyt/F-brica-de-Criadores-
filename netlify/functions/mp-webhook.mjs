// Desativado: o pagamento agora é pela InfinitePay (checkout.mjs, confirmar.mjs, ip-webhook.mjs).
// Este arquivo fica só para substituir a versão antiga do Mercado Pago no GitHub.
export default async () => new Response(JSON.stringify({ erro: "Este endereço foi desativado." }), { status: 410, headers: { "Content-Type": "application/json" } });
export const config = { path: "/api/mp-webhook" };
