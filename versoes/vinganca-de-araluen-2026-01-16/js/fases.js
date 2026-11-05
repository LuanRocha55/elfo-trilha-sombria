window.Mundo = {
  faseAtual: 1,
  dados: {
    1: {
      nome: "O Bosque do Silêncio",
      heroi: "ranger",
      corFog: 0x1a2e1a, // Verde escuro floresta
      corChao: 0x0a1a0a,
      obstaculos: "arvores",
      pistas: [
        {
          id: 1,
          tipo: "fogueira",
          x: 15,
          z: -15,
          msg: "A fogueira ainda fumega. Há uma caneca de chá entornada, o líquido ainda não secou totalmente.",
          pensam: "Eles não foram atacados durante o sono... viram algo se aproximar. Mas não houve luta aqui.",
        },
        {
          id: 2,
          tipo: "escudo",
          x: -20,
          z: -35,
          msg: "Um escudo oficial da infantaria. Está intacto, sem arranhões de garras ou dentes.",
          pensam: "Um soldado só larga seu escudo sem lutar se a esperança acabar... ou se a ordem vier de alguém que ele é obrigado a obedecer.",
        },
        {
          id: 3,
          tipo: "arvore",
          x: 10,
          z: -55,
          msg: "Marcas profundas na casca da árvore. Símbolos de contagem militar organizados em colunas.",
          pensam: "Goblins são caóticos. Esses entalhes mostram disciplina. Alguém está transformando monstros em um exército profissional.",
        },
        {
          id: 4,
          tipo: "flecha",
          x: -12,
          z: -75,
          msg: "Flecha de haste negra com penas de corvo. O peso e o equilíbrio são perfeitos.",
          pensam: "Eu conheço este estilo... Apenas os arqueiros de elite do Sul usam esse tipo de pena. O traidor está caçando.",
        },
        {
          id: 5,
          tipo: "selo",
          x: 0,
          z: -95,
          msg: "O selo real de Araluen, amassado propositalmente. Há marcas de polegar no metal.",
          pensam: "Isso é um desafio. O traidor deixou isso para que eu soubesse que ele sabe que eu estou aqui.",
        },
      ],
    },
    2: {
      nome: "Desfiladeiro de Pedras",
      heroi: "lukas",
      corFog: 0x2c2c2c, // Cinzento rochoso
      corChao: 0x1a1a1a,
      obstaculos: "rochas",
      pistas: [
        {
          x: 0,
          z: -30,
          msg: "Escudo quebrado.",
          pensam: "Pertence à guarda real.",
        },
      ],
    },
    3: {
      nome: "Sombras do Trono",
      heroi: "alyss",
      corFog: 0x050505, // Quase preto (Biblioteca)
      corChao: 0x000000,
      obstaculos: "estantes",
      pistas: [
        {
          x: 15,
          z: -10,
          msg: "Diário do Rei.",
          pensam: "Ele sabia da traição.",
        },
      ],
    },
  },
};
