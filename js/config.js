/*
  CONFIGURAÇÃO DO SITE (o que aparece na tela). É só editar este arquivo.

  Os dados do Mercado Pago e os links dos produtos NÃO ficam aqui: eles ficam
  escondidos nas configurações da Netlify (veja o LEIA-ME.txt).

  - whatsapp: só números, com 55 + DDD + número (ex.: "5511999999999").
    Vazio = o botão de suporte leva para o Instagram.

  DEPOIMENTOS EM VÍDEO:
  - Coloque os vídeos (formato .mp4, em pé) na pasta "videos" e liste aqui embaixo.
    Exemplo: { video: "videos/maria.mp4", nome: "Maria", perfil: "@maria", capa: "videos/maria.jpg" }
    "capa" é opcional (uma foto que aparece antes do play).
    Enquanto a lista estiver vazia, a seção mostra "depoimentos em breve".
    Use só vídeos reais, enviados por clientes que autorizaram a publicação.

  PLANOS:
  - preco: o texto do preço que aparece no plano.
    ATENÇÃO: o valor cobrado de verdade está em netlify/lib/comum.mjs.
    Se mudar um preço, mude nos dois lugares.
*/
window.SITE_CONFIG = {
  whatsapp: "",
  instagram: "fabricadecriadores",
  depoimentos: [],
  planos: [
    {
      id: "start",
      nome: "Criador Iniciante",
      preco: "R$ 24,99",
      para: "Para quem está travado nas 200 visualizações.",
      itens: [
        "Guia de ganchos para os 3 primeiros segundos",
        "Checklist de retenção",
        "Ideias de humor, memes e áudios em alta"
      ]
    },
    {
      id: "pro",
      nome: "Criador Pro",
      destaque: true,
      preco: "R$ 49,99",
      para: "Gancho, retenção e conversão funcionando juntos.",
      itens: [
        "Tudo do Criador Iniciante",
        "Roteiros curtos prontos para gravar",
        "Testes de variações de roteiro",
        "Leitura de métricas: retenção, compartilhamentos e conversão"
      ]
    },
    {
      id: "live",
      nome: "Criador Supremo",
      preco: "R$ 99,99",
      para: "Para quem quer transformar lives em comunidade.",
      itens: [
        "Tudo do Criador Pro",
        "“Seguir” como micro-evento na live",
        "Dinâmicas com comentários e presentes",
        "Plano de consistência e identidade própria"
      ]
    }
  ]
};
