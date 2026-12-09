// Painel de administração. Só entra quem está logado com uma conta Google da lista de administradores
// (netlify/lib/admins.mjs ou variável ADMIN_EMAILS).
// POST /api/admin { acao, ... }
//   resumo                       -> números gerais
//   vendas                       -> lista de compras
//   liberar  { email, plano }    -> libera um plano manualmente
//   remover  { chave }           -> tira um acesso
//   cupons | salvarCupom | alternarCupom -> cupons de desconto
//   afiliados | pagarAfiliado { email }  -> comissões dos afiliados
//   pedidosAfiliado | recusarAfiliado { email } -> pedidos de "Quero ser afiliado"
//   saques | pagarSaque | recusarSaque { email, id } -> pedidos de pagamento dos afiliados
//   apagarCupom { codigo } | apagarAfiliado { email } -> remover de vez
//   conversas | chat { email } | enviarChat { email, texto } -> conversa com cada afiliado
// O afiliado (não administrador) só pode: resumo (das vendas dele), pedirSaque { tipoPix, chavePix },
// chat e enviarChat { texto } (só a conversa dele).
//   listar                       -> depoimentos
//   aprovar | ocultar | apagar { id } -> moderação de depoimentos
import { PLANOS, json, assinarCom, origemOk, recusarOrigem } from "../lib/comum.mjs";
import { lerSessao, ehAdmin, todasCompras, liberarManual, removerAcesso } from "../lib/conta.mjs";
import { loja, idValido, lerMeta, todasMetas, apagar } from "../lib/depo.mjs";
import { cuponsStore, normalizarCodigo, lerCupom, todosCupons, todasVendasAfiliados, marcarPago, linkAcompanhar, cuponsDoAfiliado, vendasAfiliado, todosPedidosAfiliado, fecharPedidoAfiliado, saquesDe, todosSaques, pedirSaque, fecharSaque, TIPOS_PIX, apagarCupom, apagarAfiliado } from "../lib/cupons.mjs";
import { env } from "../lib/comum.mjs";
import { mensagens, enviar, marcarLidas, todasInfos, lerInfo } from "../lib/chat.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  if (!origemOk(req)) return recusarOrigem();
  const u = lerSessao(req);
  if (!u) return json({ erro: "Entre com a sua conta Google.", login: true }, 401);
  if (!ehAdmin(u.email)) {
    // Afiliado: entra no painel, mas só vê o Resumo com as vendas feitas com os cupons dele.
    let corpo = {}; try { corpo = await req.json(); } catch { /* vazio */ }
    const ehAfiliado = (await cuponsDoAfiliado(u.email)).length > 0;
    if (ehAfiliado && corpo.acao === "resumo") return json(await resumoAfiliado(u.email));
    if (ehAfiliado && corpo.acao === "chat") {
      const l = await mensagens(u.email);
      await marcarLidas(u.email, "afiliado");
      return json(l.map((m) => ({ id: m.id, de: m.de, texto: m.texto, data: m.data })));
    }
    if (ehAfiliado && corpo.acao === "enviarChat") {
      const r = await enviar(u.email, "afiliado", u.email, corpo.texto);
      return r.erro ? json({ erro: r.erro }, 400) : json({ ok: true });
    }
    if (ehAfiliado && corpo.acao === "pedirSaque") {
      const r = await pedirSaque(u.email, String(corpo.tipoPix || ""), corpo.chavePix);
      return r.erro ? json({ erro: r.erro }, 400) : json({ ok: true, valor: r.saque.valor });
    }
    return json({ erro: "Esta conta não tem acesso de administrador." }, 403);
  }

  let c; try { c = await req.json(); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const store = loja();

  if (c.acao === "resumo") {
    const [vendas, metas] = await Promise.all([todasCompras(), todasMetas(store)]);
    const porPlano = {};
    for (const id of Object.keys(PLANOS)) porPlano[id] = { nome: PLANOS[id].nome, vendas: 0, receita: 0, manuais: 0 };
    const clientes = new Set();
    const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    let receitaHoje = 0, vendasHoje = 0;
    for (const v of vendas) {
      const p = porPlano[v.plano]; if (!p) continue;
      if (v.origem === "manual") { p.manuais++; continue; }
      p.vendas++; p.receita += Number(v.valor) || 0;
      if (v.email) clientes.add(v.email);
      const dia = new Date(new Date(v.data).getTime() - 3 * 3600000).toISOString().slice(0, 10);
      if (dia === hoje) { vendasHoje++; receitaHoje += Number(v.valor) || 0; }
    }
    const receita = Object.values(porPlano).reduce((a, p) => a + p.receita, 0);
    return json({
      receita, vendas: Object.values(porPlano).reduce((a, p) => a + p.vendas, 0), clientes: clientes.size,
      receitaHoje, vendasHoje, porPlano,
      depoimentosPendentes: metas.filter((m) => m.status === "pendente").length,
      pedidosAfiliado: (await todosPedidosAfiliado()).filter((p) => p.status === "pendente").length
        + (await todosSaques()).filter((x) => x.status === "pendente").length,
      chatNaoLidas: (await todasInfos()).reduce((a, i) => a + (i.naoLidasAdmin || 0), 0),
      admin: u.email
    });
  }

  if (c.acao === "vendas") {
    const vendas = await todasCompras();
    return json(vendas.slice(0, 300).map((v) => ({
      chave: v.chave, data: v.data, email: v.email || "", plano: v.plano, nome: v.nome,
      valor: v.valor, origem: v.origem || "pix", id: v.id, por: v.por || ""
    })));
  }

  if (c.acao === "liberar") {
    const email = String(c.email || "").trim().toLowerCase();
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ erro: "Digite um e-mail válido." }, 400);
    if (!PLANOS[c.plano]) return json({ erro: "Escolha um plano." }, 400);
    await liberarManual(email, c.plano, u.email);
    return json({ ok: true });
  }

  if (c.acao === "remover") {
    const ok = await removerAcesso(String(c.chave || ""));
    return ok ? json({ ok: true }) : json({ erro: "Acesso não encontrado." }, 404);
  }

  if (c.acao === "cupons") {
    return json(await todosCupons());
  }

  if (c.acao === "salvarCupom") {
    const codigo = normalizarCodigo(c.codigo);
    if (codigo.length < 3) return json({ erro: "O código precisa ter pelo menos 3 letras ou números." }, 400);
    const desconto = Math.round(Number(c.desconto));
    if (!(desconto >= 0 && desconto <= 90)) return json({ erro: "O desconto vai de 0% a 90%." }, 400);
    const afiliado = String(c.afiliado || "").trim().toLowerCase();
    if (afiliado && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(afiliado)) return json({ erro: "E-mail do afiliado inválido." }, 400);
    const comissao = afiliado ? Math.round(Number(c.comissao) || 0) : 0;
    if (!(comissao >= 0 && comissao <= 90)) return json({ erro: "A comissão vai de 0% a 90%." }, 400);
    if (!desconto && !afiliado) return json({ erro: "Coloque um desconto ou um afiliado." }, 400);
    const planos = (Array.isArray(c.planos) ? c.planos : []).filter((p) => PLANOS[p]);
    const validade = /^\d{4}-\d{2}-\d{2}$/.test(String(c.validade || "")) ? c.validade : null;
    const limite = Number(c.limite) > 0 ? Math.round(Number(c.limite)) : null;
    const antigo = await lerCupom(codigo);
    if (antigo && !c.editar) return json({ erro: "Já existe um cupom com esse código." }, 400);
    await cuponsStore().setJSON(`cupom/${codigo}`, {
      codigo, desconto, comissao, afiliado: afiliado || null, planos, validade, limite,
      usos: antigo?.usos || 0, ativo: true, criado: antigo?.criado || Date.now(), por: u.email
    });
    if (afiliado) await fecharPedidoAfiliado(afiliado, "aprovado", u.email).catch(() => {});
    const site = env("URL") || new URL(req.url).origin;
    return json({ ok: true, codigo, acompanhar: afiliado ? await linkAcompanhar(site, afiliado) : null });
  }

  if (c.acao === "alternarCupom") {
    const cupom = await lerCupom(c.codigo);
    if (!cupom) return json({ erro: "Cupom não encontrado." }, 404);
    cupom.ativo = !cupom.ativo;
    await cuponsStore().setJSON(`cupom/${cupom.codigo}`, cupom);
    return json({ ok: true, ativo: cupom.ativo });
  }

  if (c.acao === "apagarCupom") {
    return (await apagarCupom(c.codigo)) ? json({ ok: true }) : json({ erro: "Cupom não encontrado." }, 404);
  }

  if (c.acao === "apagarAfiliado") {
    const email = String(c.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ erro: "Afiliado inválido." }, 400);
    await apagarAfiliado(email);
    return json({ ok: true });
  }

  if (c.acao === "conversas") {
    // todos os afiliados (com ou sem mensagens), com o nome do cupom e as não lidas
    const [cupons, infos] = await Promise.all([todosCupons(), todasInfos()]);
    const mapa = {};
    for (const cp of cupons) if (cp.afiliado) (mapa[cp.afiliado] ||= { email: cp.afiliado, codigos: [] }).codigos.push(cp.codigo);
    for (const i of infos) if (i.email) Object.assign((mapa[i.email] ||= { email: i.email, codigos: [] }), { ultima: i.ultima, ultimoTexto: i.ultimoTexto, ultimoDe: i.ultimoDe, naoLidas: i.naoLidasAdmin || 0 });
    return json(Object.values(mapa).sort((a, b) => (b.naoLidas || 0) - (a.naoLidas || 0) || String(b.ultima || "").localeCompare(String(a.ultima || ""))));
  }

  if (c.acao === "chat" || c.acao === "enviarChat") {
    const email = String(c.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ erro: "Afiliado inválido." }, 400);
    if (c.acao === "enviarChat") {
      const r = await enviar(email, "admin", u.email, c.texto);
      if (r.erro) return json({ erro: r.erro }, 400);
    }
    const l = await mensagens(email);
    await marcarLidas(email, "admin");
    return json(l.map((m) => ({ id: m.id, de: m.de, autor: m.autor, texto: m.texto, data: m.data })));
  }

  if (c.acao === "saques") {
    const pend = (await todosSaques()).filter((x) => x.status === "pendente");
    return json(pend.map(({ vendas, ...x }) => ({ ...x, tipoNome: TIPOS_PIX[x.tipoPix] || x.tipoPix, nVendas: (vendas || []).length })));
  }

  if (c.acao === "pagarSaque" || c.acao === "recusarSaque") {
    const r = await fecharSaque(String(c.email || ""), String(c.id || ""), c.acao === "pagarSaque" ? "pago" : "recusado", u.email);
    return r ? json({ ok: true }) : json({ erro: "Pedido de pagamento não encontrado ou já resolvido." }, 404);
  }

  if (c.acao === "pedidosAfiliado") {
    return json((await todosPedidosAfiliado()).filter((p) => p.status === "pendente"));
  }

  if (c.acao === "recusarAfiliado") {
    const ok = await fecharPedidoAfiliado(String(c.email || "").trim().toLowerCase(), "recusado", u.email);
    return ok ? json({ ok: true }) : json({ erro: "Pedido não encontrado." }, 404);
  }

  if (c.acao === "afiliados") {
    const [vendas, cupons] = await Promise.all([todasVendasAfiliados(), todosCupons()]);
    const mapa = {};
    for (const cp of cupons) {
      if (!cp.afiliado) continue;
      mapa[cp.afiliado] ||= { email: cp.afiliado, codigos: [], vendas: 0, faturado: 0, comissao: 0, aReceber: 0 };
      mapa[cp.afiliado].codigos.push(cp.codigo);
    }
    for (const v of vendas) {
      const a = mapa[v.afiliado] ||= { email: v.afiliado, codigos: [], vendas: 0, faturado: 0, comissao: 0, aReceber: 0 };
      a.vendas++; a.faturado += v.valor || 0; a.comissao += v.comissao || 0; if (!v.pago) a.aReceber += v.comissao || 0;
    }
    const r2 = (n) => Math.round(n * 100) / 100;
    const site = env("URL") || new URL(req.url).origin;
    const lista = await Promise.all(Object.values(mapa).map(async (a) => ({ ...a, faturado: r2(a.faturado), comissao: r2(a.comissao), aReceber: r2(a.aReceber), acompanhar: await linkAcompanhar(site, a.email) })));
    return json(lista.sort((x, y) => y.aReceber - x.aReceber || y.vendas - x.vendas));
  }

  if (c.acao === "pagarAfiliado") {
    const email = String(c.email || "").trim().toLowerCase();
    if (!email) return json({ erro: "Afiliado inválido." }, 400);
    const n = await marcarPago(email);
    return json({ ok: true, marcadas: n });
  }

  if (c.acao === "listar") {
    const metas = await todasMetas(store);
    const velhos = metas.filter((m) => m.status === "enviando" && Date.now() - m.criado > 864e5);
    await Promise.all(velhos.map((m) => apagar(store, m)));
    return json(metas.filter((m) => m.status !== "enviando").map((m) => ({
      id: m.id, nome: m.nome, perfil: m.perfil, status: m.status, criado: m.criado,
      tamanho: m.tamanho, texto: m.texto || "", planoNome: m.planoNome || "",
      video: m.video !== false && m.partes > 0, previa: assinarCom("adm", m.id)
    })));
  }

  const id = String(c.id || "");
  if (!idValido(id)) return json({ erro: "Depoimento não encontrado." }, 404);
  const meta = await lerMeta(store, id);
  if (!meta || meta.status === "enviando") return json({ erro: "Depoimento não encontrado." }, 404);
  if (c.acao === "aprovar") { meta.status = "aprovado"; await store.setJSON(`meta/${id}`, meta); return json({ ok: true }); }
  if (c.acao === "ocultar") { meta.status = "pendente"; await store.setJSON(`meta/${id}`, meta); return json({ ok: true }); }
  if (c.acao === "apagar") { await apagar(store, meta); return json({ ok: true }); }
  return json({ erro: "Ação inválida." }, 400);
};

async function resumoAfiliado(email) {
  const vendas = await vendasAfiliado(email);
  const porPlano = {};
  for (const id of Object.keys(PLANOS)) porPlano[id] = { nome: PLANOS[id].nome, vendas: 0, receita: 0, manuais: 0 };
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  let receita = 0, receitaHoje = 0, vendasHoje = 0, comissao = 0, aReceber = 0;
  for (const v of vendas) {
    const valor = Number(v.valor) || 0, com = Number(v.comissao) || 0;
    receita += valor; comissao += com; if (!v.pago) aReceber += com;
    if (porPlano[v.plano]) { porPlano[v.plano].vendas++; porPlano[v.plano].receita += valor; }
    const dia = new Date(new Date(v.data).getTime() - 3 * 3600000).toISOString().slice(0, 10);
    if (dia === hoje) { vendasHoje++; receitaHoje += valor; }
  }
  const r2 = (n) => Math.round(n * 100) / 100;
  return {
    modo: "afiliado", admin: email, receita: r2(receita), vendas: vendas.length, receitaHoje: r2(receitaHoje), vendasHoje,
    comissao: r2(comissao), aReceber: r2(aReceber), porPlano,
    chatNaoLidas: (await lerInfo(email)).naoLidasAfiliado || 0,
    saques: (await saquesDe(email)).slice(0, 10).map((x) => ({ id: x.id, valor: x.valor, data: x.data, status: x.status, tipoPix: TIPOS_PIX[x.tipoPix] || x.tipoPix, chavePix: x.chavePix })),
    lista: vendas.slice(0, 100).map((v) => ({ data: v.data, nomePlano: v.nomePlano, cliente: v.cliente, valor: v.valor, comissao: v.comissao, pago: !!v.pago, codigo: v.codigo }))
  };
}

export const config = { path: "/api/admin" };
