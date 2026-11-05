import * as THREE from "three";

let prologueItems = [];
let itemsFoundCount = 0;
let prologuePhase = 0; // 1: Percepção, 2: Precisão, 3: Furtividade
let prologueTargets = [];
let targetsHit = 0;
let beronAlertLevel = 0;
let campGroup = null;
let beronGroup = null;

function createBeron(scene, playerModel) {
  const g = playerModel.clone();
  g.traverse((child) => {
    if (child.isMesh) {
      if (child.material.color.getHex() === 0x2e8b57) {
        child.material = new THREE.MeshStandardMaterial({ color: 0x1a2b1a });
      }
      if (child.material.color.getHex() === 0xdddd00) {
        child.material = new THREE.MeshStandardMaterial({ color: 0x888888 });
      }
    }
  });
  if (g.children) {
    const aljava = g.children.find(
      (c) =>
        c.geometry && c.geometry.type === "BoxGeometry" && c.position.z > 0.1,
    );
    if (aljava) aljava.visible = false; // Oculta aljava do Beron
  }

  g.position.set(0, 0.3, -6);
  g.rotation.y = Math.PI;
  scene.add(g);
  return g;
}

function createCampScene(scene) {
  const g = new THREE.Group();

  const fireGroup = new THREE.Group();
  const logGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.5);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 });
  const log1 = new THREE.Mesh(logGeo, logMat);
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = Math.PI / 4;
  const log2 = new THREE.Mesh(logGeo, logMat);
  log2.rotation.z = Math.PI / 2;
  log2.rotation.y = -Math.PI / 4;
  fireGroup.add(log1, log2);

  const fireLight = new THREE.PointLight(0xffaa00, 8, 15);
  fireLight.position.y = 1;
  fireGroup.add(fireLight);

  g.add(fireGroup);

  const tentGeo = new THREE.ConeGeometry(2.5, 3, 4, 1, true);
  const tentMat = new THREE.MeshStandardMaterial({
    color: 0x8b4513,
    side: THREE.DoubleSide,
  });

  const t1 = new THREE.Mesh(tentGeo, tentMat);
  t1.position.set(-4, 1.5, 2);
  t1.rotation.y = Math.PI / 4;

  const t2 = new THREE.Mesh(tentGeo, tentMat);
  t2.position.set(4, 1.5, 2);
  t2.rotation.y = -Math.PI / 4;

  g.add(t1, t2);

  scene.add(g);
  return g;
}

function createPrologueItems(scene) {
  prologueItems = [];

  const g1 = new THREE.Group();
  const print = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x3e2723 }),
  );
  g1.add(print);
  g1.position.set(-3.5, 0.02, 3);
  g1.userData = {
    name: "Rastro Pesado",
    thought:
      "Esta bota tem reforço de metal... não é de um Ranger. Alguém esteve vigiando o acampamento.",
  };
  scene.add(g1);
  prologueItems.push(g1);

  const g2 = new THREE.Group();
  const fruit = new THREE.Mesh(
    new THREE.SphereGeometry(0.1),
    new THREE.MeshStandardMaterial({ color: 0xff0000 }),
  );
  g2.add(fruit);
  g2.position.set(3.5, 0.1, 3);
  g2.userData = {
    name: "Pano Rasgado",
    thought:
      "Um pedaço de capa escura. O tecido é de boa qualidade, típico da capital. O que alguém de Araluen faria aqui?",
  };
  scene.add(g2);
  prologueItems.push(g2);

  const g3 = new THREE.Group();
  const mark = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.5, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xdeb887 }),
  );
  mark.rotation.y = Math.PI / 4;
  g3.add(mark);
  g3.position.set(0, 1.5, -6);
  g3.userData = {
    name: "Sinal na Árvore",
    thought:
      "Beron viu este símbolo antes de sairmos. Ele ficou pálido e não disse uma palavra.",
  };
  scene.add(g3);
  prologueItems.push(g3);

  prologueItems.forEach((item) => {
    const l = new THREE.PointLight(0x00ffff, 1, 3);
    l.position.y = 0.2;
    item.add(l);
  });
}

function createTargets(scene, playerPos) {
  prologueTargets = [];
  const positions = [
    { x: -8, y: 2, z: -15 },
    { x: 8, y: 3, z: -18 },
    { x: 0, y: 4, z: -22 },
  ];

  positions.forEach((pos) => {
    const g = new THREE.Group();
    const targetMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xdeb887 }),
    );
    targetMesh.rotation.x = Math.PI / 2;
    const ringRed = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.05, 2, 16),
      new THREE.MeshBasicMaterial({ color: 0xff0000 }),
    );
    const ringWhite = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.05, 2, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    g.add(targetMesh, ringRed, ringWhite);
    g.position.set(pos.x, pos.y, pos.z);
    g.lookAt(playerPos);
    g.userData = { isTarget: true, hit: false };
    scene.add(g);
    prologueTargets.push(g);
  });
  return prologueTargets;
}

export function setupPrologue(ctx) {
  prologuePhase = 1;
  itemsFoundCount = 0;
  targetsHit = 0;

  ctx.scene.fog.color.setHex(0x1a1a1a);
  ctx.scene.background = new THREE.Color(0x1a1a1a);
  ctx.scene.fog.density = 0.01;

  campGroup = createCampScene(ctx.scene);
  beronGroup = createBeron(ctx.scene, ctx.player);
  beronGroup.position.set(1, 0.3, -1.5);
  beronGroup.rotation.y = -Math.PI / 4;

  createPrologueItems(ctx.scene);

  setTimeout(() => {
    ctx.startDialogue([
      {
        name: "Beron",
        text: "Will, o ar mudou. Há algo nesta floresta que não deveria estar aqui.",
      },
      {
        name: "Beron",
        text: "Antes de avançarmos para o Bosque do Silêncio, prove que seus olhos ainda veem o que os outros ignoram.",
      },
    ]);
    ctx.adicionarEntradaDiario(
      "Ato I: Percepção",
      `Beron quer que eu 'ouça' o mundo. Devo encontrar 3 pistas no acampamento usando meu instinto.<br><br>Dica: Procure por brilhos azuis.`,
    );
  }, 2000);
}

export function handlePrologueInteraction(ctx) {
  if (prologuePhase === 1) {
    for (let i = prologueItems.length - 1; i >= 0; i--) {
      const item = prologueItems[i];
      if (ctx.player.position.distanceTo(item.position) < 3) {
        ctx.scene.remove(item);
        prologueItems.splice(i, 1);
        itemsFoundCount++;
        ctx.tocarSom("pista");

        const leg = document.getElementById("legenda");
        leg.innerHTML = `${item.userData.name}<br><span style="font-size:20px; font-style:italic; color:#ccc">"${item.userData.thought}"</span>`;
        leg.style.display = "block";
        setTimeout(() => (leg.style.display = "none"), 4000);

        if (itemsFoundCount === 3) {
          setTimeout(() => startActII(ctx), 2000);
        }
        break;
      }
    }
  }
}

function startActII(ctx) {
  prologuePhase = 2;
  ctx.unlockBow();

  beronGroup.position.set(0, 0.3, -2);
  beronGroup.rotation.y = Math.PI;

  createTargets(ctx.scene, ctx.player.position);

  ctx.startDialogue([
    {
      name: "Beron",
      text: "Nada mal. Mas olhos atentos não valem nada sem mãos firmes.",
    },
    {
      name: "Beron",
      text: "Vê aqueles alvos? Acerte os três. Lembre-se: segurar a corda cansa o braço.",
    },
  ]);
  ctx.adicionarEntradaDiario(
    "Ato II: Precisão",
    "Devo acertar 3 alvos de palha. O Vigor afeta minha mira.",
  );
}

export function checkTargetHit(ctx, arrowMesh) {
  if (prologuePhase !== 2) return false;

  for (let i = 0; i < prologueTargets.length; i++) {
    const t = prologueTargets[i];
    if (
      t.userData.isTarget &&
      !t.userData.hit &&
      arrowMesh.position.distanceTo(t.position) < 0.8
    ) {
      t.userData.hit = true;
      ctx.tocarSom("impacto");
      t.children.forEach((c) => {
        if (c.material && c.material.color) c.material.color.setHex(0x00ff00);
      }); // Fica verde
      targetsHit++;
      if (targetsHit === 3) {
        setTimeout(() => startActIII(ctx), 1000);
      }
      return true; // Acertou
    }
  }
  return false;
}

function startActIII(ctx) {
  prologuePhase = 3;
  prologueTargets.forEach((t) => ctx.scene.remove(t));

  beronGroup.position.set(0, 0.3, -25);
  beronGroup.rotation.y = 0;

  ctx.player.position.set(0, 0.3, 0);
  ctx.player.lookAt(0, 0.3, -25);

  ctx.startDialogue([
    {
      name: "Beron",
      text: "Aquele que nos caça conhece nossas técnicas. Se ele ouvir seus passos, você estará morto antes de puxar a corda.",
    },
    { name: "Beron", text: "Use [CTRL] para se agachar e mover em silêncio." },
  ]);

  document.getElementById("beron-alert-container").style.display = "block";
  ctx.adicionarEntradaDiario(
    "Ato III: Furtividade",
    "Aproxime-se de Beron sem ser detectado. Agache [CTRL] para reduzir o ruído.",
  );
}

export function updatePrologue(ctx) {
  if (prologuePhase === 3) {
    const dist = ctx.player.position.distanceTo(beronGroup.position);
    const speed = ctx.isMoving ? (ctx.isCrouching ? 0.5 : 1.0) : 0;

    if (speed > 0.6 && dist < 15) beronAlertLevel += 2;
    else if (speed > 0 && dist < 10) beronAlertLevel += 0.5;
    else beronAlertLevel -= 0.5;

    beronAlertLevel = Math.max(0, Math.min(100, beronAlertLevel));
    document.getElementById("beron-alert-fill").style.width =
      beronAlertLevel + "%";

    if (beronAlertLevel >= 100) {
      ctx.tocarSom("sem-municao");
      ctx.player.position.set(0, 0.3, 0);
      beronAlertLevel = 0;
      ctx.startDialogue([
        {
          name: "Beron",
          text: "Muito barulhento! Você pisou em galhos secos. Tente de novo, mais devagar.",
        },
      ]);
    }

    if (dist < 2 && beronAlertLevel < 100) {
      prologuePhase = 4;
      document.getElementById("beron-alert-container").style.display = "none";

      const leg = document.getElementById("legenda");
      if (leg) {
        leg.innerText =
          "Beron: 'Chega de jogos. Vamos entrar no Bosque. Não se afaste de mim.'";
        leg.style.display = "block";
      }

      ctx.scene.remove(beronGroup);
      ctx.scene.remove(campGroup);
      prologueItems.forEach((i) => ctx.scene.remove(i));
      ctx.transitionToForest(); // Gatilho para Fase 1
    }
  }
}
