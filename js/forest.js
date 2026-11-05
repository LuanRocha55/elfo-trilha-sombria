import * as THREE from "three";

export function createClues(scene) {
  const pObjetosData = [
    {
      pos: [0, 0.1, -40],
      titulo: "Acampamento Destruído",
      desc: "Restos de uma fogueira apagada com terra e pedaços de um manto rasgado.",
      thought:
        "Eles não tiveram tempo de apagar o fogo corretamente. O medo foi mais rápido que o protocolo de ocultação.",
      journal:
        "Analisei as cinzas: ainda estavam mornas. Quem quer que estivesse aqui, partiu há menos de uma hora. O tecido rasgado é de lã élfica, tingido com as cores da nossa ordem, mas manchado de sangue seco. Não houve luta prolongada, apenas uma fuga desesperada. Eles apagaram o fogo com terra úmida para evitar a fumaça, um erro de novato ou um ato de puro pânico. Os rastros de botas pesadas seguem para o norte, esmagando a vegetação sem cuidado.<br><br><span style='color:#d4af37'>Nota: O som de passos atrai atenção na mata. Mova-se devagar perto de inimigos.</span>",
      create: () => {
        const g = new THREE.Group();
        const logMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
        const l1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 0.6),
          logMat,
        );
        l1.rotation.z = Math.PI / 2;
        l1.rotation.y = Math.PI / 4;
        const l2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 0.6),
          logMat,
        );
        l2.rotation.z = Math.PI / 2;
        l2.rotation.y = -Math.PI / 4;
        const cloth = new THREE.Mesh(
          new THREE.PlaneGeometry(0.4, 0.4),
          new THREE.MeshStandardMaterial({
            color: 0x556b2f,
            side: THREE.DoubleSide,
          }),
        );
        cloth.rotation.x = -Math.PI / 2;
        cloth.position.set(0.3, 0.02, 0);
        g.add(l1, l2, cloth);
        return g;
      },
    },
    {
      pos: [-35, 0.2, -110],
      titulo: "Pegadas Tortuosas",
      desc: "Marcas de pés pequenos e garras no barro úmido.",
      thought:
        "Goblins. Pequenos, barulhentos e cruéis. Se estão aqui, o bando maior não deve estar longe.",
      journal:
        "As pegadas são inconfundíveis: três dedos, garras curvas e calcanhar fundo. Goblins batedores da tribo da Montanha de Ferro. Eles não viajam sozinhos; onde há um rastro, há uma emboscada. O padrão das pegadas sugere que estavam correndo em ziguezague, provavelmente perseguindo algo... ou alguém. O barro revirado indica que passaram por aqui recentemente, talvez atraídos pelo cheiro da fogueira.<br><br><span style='color:#d4af37'>Nota: Goblins são ágeis mas frágeis. Ataques rápidos com a adaga podem interromper seus movimentos antes que revidem.</span>",
      create: () => {
        const g = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: 0x211910 });
        const p1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8),
          mat,
        );
        p1.position.set(0, 0, 0);
        const p2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8),
          mat,
        );
        p2.position.set(0.3, 0, 0.4);
        const p3 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8),
          mat,
        );
        p3.position.set(-0.2, 0, 0.8);
        g.add(p1, p2, p3);
        return g;
      },
    },
    {
      pos: [40, 0.5, -190],
      titulo: "O Arco do Mentor",
      desc: "Um arco longo de madeira de teixo, caído sob uma raiz.",
      thought:
        "Este arco... pertencia ao Halt. Ele nunca o deixaria para trás voluntariamente. A floresta acaba de ficar muito mais perigosa.",
      journal:
        "Reconheci a madeira de teixo envernizada assim que a vi. É o arco do Mestre Beron (Halt). A corda está intacta, mas há um arranhão profundo na empunhadura, como se tivesse sido arrancado de suas mãos à força. Encontrá-lo aqui, abandonado sob uma raiz como lixo, confirma meus piores medos. Um Ranger nunca abandona sua arma principal. Ele foi levado, e quem o levou não teme nossa retaliação.<br><br><span style='color:#d4af37'>Nota: Tiros na cabeça causam dano crítico massivo. A precisão é vital para economizar flechas.</span>",
      create: () => {
        const g = new THREE.Group();
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-0.6, 0, 0),
          new THREE.Vector3(0, 0.3, 0),
          new THREE.Vector3(0.6, 0, 0),
        );
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 8, 0.03, 6, false),
          new THREE.MeshStandardMaterial({ color: 0x5c4033 }),
        );
        g.add(tube);
        return g;
      },
    },
    {
      pos: [-45, 0.5, -280],
      titulo: "Mapa em Couro",
      desc: "Um pedaço de couro com um desenho rudimentar de oito círculos ao redor de uma luz.",
      thought:
        "O Círculo de Pedras. É para lá que todos os rastros levam. Algo está sendo invocado no coração da floresta.",
      journal:
        "O couro é de pele humana, curtido de forma grosseira. O desenho, feito com carvão e sangue, mostra o Círculo de Pedras Ancestrais no coração da floresta. Oito monólitos cercando uma luz central. Há anotações em uma língua gutural que não consigo ler, mas a intenção é clara: é um mapa de convergência. Todas as patrulhas inimigas estão sendo direcionadas para lá. O que quer que estejam planejando, vai acontecer no centro daquele círculo.<br><br><span style='color:#d4af37'>Nota: O caminho à frente está vigiado. Use as árvores como cobertura para evitar flechas de longa distância.</span>",
      create: () => {
        const g = new THREE.Group();
        const map = new THREE.Mesh(
          new THREE.PlaneGeometry(0.6, 0.4),
          new THREE.MeshStandardMaterial({
            color: 0x8b4513,
            side: THREE.DoubleSide,
          }),
        );
        map.rotation.x = -Math.PI / 2;
        map.rotation.z = 0.2;
        g.add(map);
        return g;
      },
    },
    {
      pos: [30, 1.5, -360],
      titulo: "A Flecha Negra",
      desc: "Uma flecha de penas escuras cravada profundamente em um tronco.",
      thought:
        "Orcs. Eles estão atirando para matar, não para caçar. Preciso usar as árvores como escudo.",
      journal:
        "A haste é de madeira negra, pesada e oleosa. As penas são de corvo. Esta não é uma flecha comum; é munição de guerra dos Orcs de Elite de Gorlan. Ela penetrou quase dez centímetros em um carvalho centenário. Se atingisse um homem, atravessaria cota de malha e osso sem desacelerar. A presença de arqueiros desse calibre significa que não estamos lidando com um bando desorganizado, mas com uma força militar avançada.<br><br><span style='color:#d4af37'>Nota: As Flechas Negras causam dano superior e perfuram armaduras. Guarde-as para alvos resistentes como o Boss.</span>",
      create: () => {
        const g = new THREE.Group();
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.8),
          new THREE.MeshStandardMaterial({ color: 0x111111 }),
        );
        shaft.rotation.z = Math.PI / 2;
        const feather = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.02, 0.1),
          new THREE.MeshStandardMaterial({ color: 0x000000 }),
        );
        feather.position.x = 0.4;
        g.add(shaft, feather);
        return g;
      },
    },
    {
      pos: [0, 0.2, -440],
      titulo: "Ossos de Lobo",
      desc: "Carcaças de lobos com marcas de mordidas que nenhum animal comum faria.",
      thought:
        "O 'Gritador' não tolera concorrência. Ele está limpando a floresta... restamos apenas eu e ele.",
      journal:
        "Estes lobos não morreram de causas naturais. Foram estraçalhados. As marcas de mordida nos ossos são grandes demais para qualquer predador nativo desta floresta. O 'Gritador', o Guardião do Selo, não tolera concorrência em seu território. Ele está sistematicamente eliminando qualquer outra criatura que possa ameaçar seu domínio ou roubar sua caça. A floresta está ficando silenciosa porque ele está comendo tudo o que faz barulho.<br><br><span style='color:#d4af37'>Nota: Lobos corrompidos atacam em bando e tentam flanquear. Esquivar para os lados quebra a formação deles.</span>",
      create: () => {
        const g = new THREE.Group();
        const boneMat = new THREE.MeshStandardMaterial({ color: 0xdddddd });
        const rib1 = new THREE.Mesh(
          new THREE.TorusGeometry(0.2, 0.02, 4, 6, Math.PI),
          boneMat,
        );
        rib1.rotation.x = -Math.PI / 2;
        const rib2 = rib1.clone();
        rib2.position.z = 0.15;
        g.add(rib1, rib2);
        return g;
      },
    },
    {
      pos: [-25, 0.5, -520],
      titulo: "Capuz de Camuflagem",
      desc: "Um capuz que parece pulsar entre o cinza e o verde.",
      thought:
        "Com este capuz, eu me torno a floresta. Agora sou eu quem dita as regras do jogo.",
      journal:
        "Encontrei-o preso em um espinheiro, vibrando com uma magia residual. É um Manto das Sombras, tecido pelos antigos tecelões de Araluen. As fibras mudam de cor conforme a luz, mesclando-se perfeitamente com a folhagem. Ao vesti-lo, sinto minha silhueta se dissolver. Não é apenas camuflagem visual; ele abafa o som e o cheiro. Com isso, deixo de ser a presa e me torno o predador fantasma.<br><br><span style='color:#d4af37'>Nota: Ficar imóvel ativa a invisibilidade. Use isso para planejar ataques surpresa (Backstab) com dano crítico garantido.</span>",
      create: () => {
        const g = new THREE.Group();
        const cape = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1.5, 4, 4),
          new THREE.MeshStandardMaterial({
            color: 0x225522,
            side: THREE.DoubleSide,
          }),
        );
        cape.rotation.x = -Math.PI / 2;
        const pos = cape.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.random() * 0.2);
        cape.geometry.computeVertexNormals();
        g.add(cape);
        return g;
      },
    },
    {
      pos: [0, 2.2, -600],
      titulo: "O Selo Quebrado",
      desc: "Um pedestal com o selo quebrado de Araluen. Há marcas de ferramentas de ferreiro nas pedras, não marcas de garras.",
      thought:
        "Isso não foi um acidente da natureza. Alguém forçou a abertura deste selo. Alguém que conhece a nossa magia. Beron não sumiu... ele foi caçado por um dos nossos.",
      journal:
        "O pedestal central está rachado ao meio. Não por força bruta ou erosão, mas por cinzéis de precisão e magia profana. As runas de proteção foram invertidas, transformando a prisão em um portal. Alguém sabia exatamente onde golpear a pedra para quebrar o selo de Araluen. Isso confirma a traição. O Guardião não escapou; ele foi solto para guardar este local e impedir que qualquer um descobrisse a verdade sobre o destino de Beron.<br><br><span style='color:#d4af37'>Nota: O Guardião é brutal, mas lento. Ele fica vulnerável por alguns segundos após seus ataques pesados de salto. Espere a abertura.</span>",
      create: () => {
        const g = new THREE.Group();
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.5),
          new THREE.MeshStandardMaterial({
            color: 0x800080,
            emissive: 0x400040,
          }),
        );
        g.add(crystal);
        return g;
      },
    },
  ];

  return pObjetosData.map((p, index) => {
    const mesh = p.create();
    mesh.position.set(...p.pos);
    scene.add(mesh);
    const luz = new THREE.PointLight(0xffff00, 20, 15);
    luz.position.copy(mesh.position).add(new THREE.Vector3(0, 1, 0));
    scene.add(luz);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.5, 60, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffff00,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    beacon.position.copy(mesh.position).add(new THREE.Vector3(0, 30, 0));
    scene.add(beacon);

    const dot = document.createElement("div");
    dot.className = "minimap-dot";
    dot.style.backgroundColor = "#ffff00";
    dot.style.width = "5px";
    dot.style.height = "5px";
    document.getElementById("minimap").appendChild(dot);

    return {
      mesh,
      luz,
      beacon,
      data: p,
      achada: false,
      revealed: false,
      originalY: p.pos[1],
      dot,
    };
  });
}

export function setupForest(ctx) {
  // Reset Atmosfera
  ctx.scene.fog.color.setHex(0x010301);
  ctx.scene.background.setHex(0x010301);
  ctx.scene.fog.density = 0.02;

  // Reset Player
  ctx.player.position.set(0, 0.3, 0);
  ctx.lockBow();

  // Revela Pista 1
  const p1 = ctx.pObjetos[0];
  if (p1) {
    p1.revealed = true;
    p1.mesh.visible = true;
    p1.luz.visible = true;
    p1.beacon.visible = true;
    p1.dot.style.display = "block";
  }

  ctx.startDialogue([
    {
      name: "Beron",
      text: "Você está pronto para o que a floresta esconde, Will.",
    },
    {
      name: "Beron",
      text: "Uma flecha pode errar, um rastro pode ser falso, mas o instinto de um Ranger é sua única verdade.",
    },
    { name: "Beron", text: "Tome isto: A Insígnia de Aprendiz de Prata." },
  ]);

  setTimeout(() => {
    const flash = document.getElementById("flash-overlay");
    if (flash) {
      flash.style.backgroundColor = "black";
      flash.style.opacity = "1";
      flash.style.transition = "opacity 2s";

      setTimeout(() => {
        ctx.adicionarEntradaDiario(
          "O Bosque do Silêncio",
          "Beron partiu. Estou por conta própria. Devo investigar o acampamento destruído à frente.",
        );
        ctx.tocarSom("pista");
        flash.style.opacity = "0";
        setTimeout(() => (flash.style.backgroundColor = "white"), 2000);
      }, 2500);
    }
  }, 5000);
}
