/*
  CONFIGURAÇÃO DO SITE (o que aparece na tela). É só editar este arquivo.

  Os dados do Mercado Pago e os links dos produtos NÃO ficam aqui: eles ficam
  escondidos nas configurações da Netlify (veja o LEIA-ME.txt).

  - whatsapp: só números, com 55 + DDD + número (ex.: "5511999999999").
    Vazio = o botão de ajuda leva para o TikTok.
  - tiktok: o @ do TikTok da Fábrica, sem o @ (ex.: "fabricadecriadores").
    Vazio = os links do TikTok ficam escondidos.

  DEPOIMENTOS EM VÍDEO:
  - Coloque os vídeos (formato .mp4, em pé) na pasta "videos" e liste aqui embaixo.
    Exemplo: { video: "videos/maria.mp4", nome: "Maria", perfil: "@maria", capa: "videos/maria.jpg" }
    "capa" é opcional (uma foto que aparece antes do play).
    Enquanto a lista estiver vazia, a seção mostra "depoimentos em breve".
    Use só vídeos reais, enviados por clientes que autorizaram a publicação.

  PLANOS:
  - preco: o texto do preço que aparece no plano.
  - de: o preço "de" riscado que aparece acima (ex.: "de R$ 34,99 por R$ 24,99").
    Apague a linha "de" para não mostrar o preço riscado.
    ATENÇÃO: o valor cobrado de verdade está em netlify/lib/comum.mjs.
    Se mudar um preço, mude nos dois lugares.
*/
window.SITE_CONFIG = {
  whatsapp: "",
  tiktok: "fabricadecriadores_ofc",
  depoimentos: [],
  planos: [
    {
      id: "start",
      nome: "Criador Iniciante",
      de: "R$ 34,99",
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
      de: "R$ 59,99",
      preco: "R$ 49,99",
      para: "Código 100K: para quem quer sair dos 10 mil e escalar até os 100 mil.",
      itens: [
        "Tudo do Criador Iniciante",
        "Formatos próprios e séries que viram maratona",
        "Método A.R.C. de viralização em massa",
        "SEO de busca e perfil que converte visitas em seguidores",
        "Rotina de escala com teste de ganchos e lives"
      ]
    },
    {
      id: "live",
      nome: "Criador Supremo",
      de: "R$ 139,99",
      preco: "R$ 99,99",
      para: "A Bíblia Suprema: do zero aos 100 mil, lives que vendem e TikTok Shop.",
      itens: [
        "Tudo do Criador Iniciante e do Criador Pro",
        "Engenharia de algoritmo e SEO oculto",
        "TikTok Shop: como vendedor e como afiliado",
        "Lives que viralizam e vendem: o ciclo de 15 minutos",
        "O gatilho dos comentários para viralizar"
      ]
    }
  ]
};
