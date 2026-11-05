import * as THREE from "three";

// --- MOTOR DE ÁUDIO SINTÉTICO (MANTIDO) ---
const sfxCtx = new (window.AudioContext || window.webkitAudioContext)();

// Banco de Sons Realistas (Buffers)
const bibliotecaSons = {
    passo: { url: 'assets/passo.mp3', buffer: null },
    pista: { url: 'assets/sounds/pista.mp3', buffer: null },
    sussurro: { url: 'assets/sounds/sussurro.mp3', buffer: null },
    tiro: { url: 'assets/sounds/tiro.mp3', buffer: null }
};

// Função para carregar os arquivos reais
const carregarSonsReais = async () => {
    for (const key in bibliotecaSons) {
        try {
            const response = await fetch(bibliotecaSons[key].url);
            const arrayBuffer = await response.arrayBuffer();
            bibliotecaSons[key].buffer = await sfxCtx.decodeAudioData(arrayBuffer);
        } catch (e) {
            console.warn(`Arquivo de som não encontrado: ${bibliotecaSons[key].url}. Crie a pasta assets/sounds/ e adicione o arquivo.`);
        }
    }
};

const tocarSom = (tipo, mult = 1) => {
  if (sfxCtx.state === "suspended") sfxCtx.resume();
  
  const som = bibliotecaSons[tipo];
  if (som && som.buffer) {
    const source = sfxCtx.createBufferSource();
    source.buffer = som.buffer;
    const gain = sfxCtx.createGain();
    
    // Variação de Pitch (Tom) para realismo orgânico
    // Isso faz com que cada passo ou tiro soe levemente diferente do anterior
    source.playbackRate.value = 0.9 + Math.random() * 0.2; 
    
    gain.gain.value = mult;
    source.connect(gain);
    gain.connect(sfxCtx.destination);
    source.start(0);
  }
};
window.tocarSom = tocarSom;

const Engine = {
  scene: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  ),
  renderer: new THREE.WebGLRenderer({
    canvas: document.getElementById("gameCanvas"),
    antialias: true,
  }),
  gameStarted: false,
  teclas: {},
  clock: new THREE.Clock(), // Para calcular Delta Time (dt)
  
  // Estado do Jogador (Dinâmico)
  playerState: {
    vida: 100,
    stamina: 100,
    flechas: 0,
    isAiming: false,
    isCrouching: false,
    isStealth: false,
    idleTime: 0,
    detectability: 1.0, // 1.0 = Visível, 0.5 = Difícil de ver
    noise: 1.0,          // 1.0 = Barulhento, 0.2 = Silencioso
    lastWhisperTime: 0,
    lastEyeSpawn: 0
  },
  projectiles: [], // Lista de flechas voando
  particles: [], // Sistema de partículas (Fumaça, etc)

  init: function () {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.camera.rotation.order = "YXZ"; // Corrige o "caos" (impede rotação lateral indesejada)
    this.setupListeners();

    // Inicia o carregamento dos sons reais
    carregarSonsReais();

    // Adiciona a câmera à cena para que luzes presas a ela funcionem
    this.scene.add(this.camera);

    this.loop();
  },

  setupListeners: function () {
    window.addEventListener("keydown", (e) => (this.teclas[e.code] = true));
    window.addEventListener("keyup", (e) => (this.teclas[e.code] = false));

    // Mecânica de Arco: Segurar para Mirar, Soltar para Atirar
    document.addEventListener("mousedown", (e) => {
        if (this.gameStarted && e.button === 0) this.playerState.isAiming = true;
    });
    
    document.addEventListener("mouseup", (e) => {
        if (this.gameStarted && e.button === 0) {
            if (this.playerState.isAiming) this.atirar();
            this.playerState.isAiming = false;
        }
    });

    document.addEventListener("click", () => {
      if (this.gameStarted) document.body.requestPointerLock();
    });

    document.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement) {
        this.camera.rotation.y -= e.movementX * 0.002;
        this.camera.rotation.x -= e.movementY * 0.002;
        this.camera.rotation.x = Math.max(
          -Math.PI / 2,
          Math.min(Math.PI / 2, this.camera.rotation.x)
        );
      }
    });
  },

  iniciarJogo: function () {
    if (sfxCtx.state === "suspended") sfxCtx.resume();
    this.gameStarted = true;
    document.getElementById("menu-inicial").classList.add("hidden");
    document.getElementById("hud-jogo").classList.remove("hidden");
    
    // Carregar status do personagem selecionado
    const heroi = window.Personagens[window.Mundo.dados[window.Mundo.faseAtual].heroi];
    this.playerState.vida = heroi.vida;
    this.playerState.stamina = heroi.stamina;
    this.playerState.flechas = heroi.flechas;
    
    this.carregarFase();
  },

  carregarFase: function () {
    const fase = window.Mundo.dados[window.Mundo.faseAtual];
    // Reseta o relógio para evitar saltos de delta time
    this.clock.getDelta();

    // LIMPEZA CORRETA: Remove apenas objetos que não são a Câmera
    const objectsToRemove = [];
    this.scene.traverse((object) => {
      if (object !== this.scene && object !== this.camera) {
        objectsToRemove.push(object);
      }
    });
    objectsToRemove.forEach((obj) => this.scene.remove(obj));

    // ILUMINAÇÃO REESTRUTURADA
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5); // Aumentada a luz
    this.scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 1, 50);
    this.camera.add(pointLight); // Luz que segue o jogador (Lanterna)

    // ATMOSFERA
    this.scene.fog = new THREE.FogExp2(fase.corFog, 0.06);
    this.renderer.setClearColor(fase.corFog);

    // CHÃO
    const floorGeo = new THREE.PlaneGeometry(200, 200);
    const floorMat = new THREE.MeshStandardMaterial({
      color: fase.corChao || 0x1a2e1a,
      roughness: 0.8,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // CENÁRIO
    this.gerarObstaculos(fase);
    this.spawnPistas(fase.pistas);

    // POSIÇÃO INICIAL
    this.camera.position.set(0, 1.7, 10);
    this.camera.rotation.set(0, 0, 0); // Reseta a visão
    document.getElementById("nome-fase").innerText = fase.nome;
  },

  gerarObstaculos: function (fase) {
    // Criando árvores mais "Ranger" (Cilindros e cones)
    for (let i = 0; i < 150; i++) {
      const group = new THREE.Group();
      group.userData = { isObstacle: true, radius: 0.8 }; // Define como obstáculo físico

      // Tronco
      const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 4);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2817 });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);

      // Folhagem (Cone)
      const leafGeo = new THREE.ConeGeometry(1.5, 4, 8);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x1a331a });
      const leaves = new THREE.Mesh(leafGeo, leafMat);
      leaves.position.y = 3;

      group.add(trunk);
      group.add(leaves);

      group.position.set(
        (Math.random() - 0.5) * 120,
        2,
        (Math.random() - 0.5) * 120
      );

      // Lógica de Spawn Inteligente:
      // 1. Longe do início (0,0)
      // 2. Longe das pistas (para não bloquear a visão)
      let posicaoValida = group.position.length() > 10;

      if (fase.pistas) {
        fase.pistas.forEach(p => {
            const dist = Math.hypot(group.position.x - p.x, group.position.z - p.z);
            if (dist < 5) posicaoValida = false;
        });
      }

      if (posicaoValida) this.scene.add(group);
    }

    // Adicionando Verticalidade (Rochas e Troncos caídos)
    for(let i=0; i<30; i++) {
        const geo = new THREE.DodecahedronGeometry(Math.random() * 1.5 + 0.5);
        const mat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.9 });
        const rock = new THREE.Mesh(geo, mat);
        rock.position.set((Math.random()-0.5)*100, 0.5, (Math.random()-0.5)*100);
        rock.userData = { isObstacle: true, radius: 1.2 }; // Define como obstáculo físico
        rock.scale.set(1, 0.6, 1); // Achatada
        rock.rotation.set(Math.random(), Math.random(), Math.random());
        this.scene.add(rock);
    }
  },

  spawnPistas: function (pistas) {
    pistas.forEach((p) => {
      const group = new THREE.Group();
      group.position.set(p.x, 0, p.z);
      group.userData = { isPista: true, ...p }; // Garante que o grupo seja identificável
      
      // Hitbox invisível para interação (Raycast)
      const hitGeo = new THREE.BoxGeometry(2, 2, 2);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitbox = new THREE.Mesh(hitGeo, hitMat);
      hitbox.userData = { isPista: true, ...p };
      hitbox.position.y = 1;
      group.add(hitbox);

      // Construção do Cenário baseado no TIPO
      if (p.tipo === "fogueira") {
          // Pedras
          for(let i=0; i<8; i++) {
              const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3), new THREE.MeshStandardMaterial({color: 0x555555}));
              rock.position.set(Math.cos(i)*0.6, 0.15, Math.sin(i)*0.6);
              group.add(rock);
          }
          // Brasas (Luz)
          const light = new THREE.PointLight(0xff4500, 1, 5);
          light.position.y = 0.5;
          group.add(light);
          // Emissor de Fumaça (Marcador para o update)
          group.userData.hasSmoke = true;
          
          // Caneca tombada
          const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2), new THREE.MeshStandardMaterial({color: 0x888888}));
          mug.rotation.z = Math.PI / 1.8;
          mug.position.set(0.8, 0.1, 0);
          group.add(mug);
      }
      else if (p.tipo === "escudo") {
          // Escudo
          const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 8), new THREE.MeshStandardMaterial({color: 0x2244aa}));
          shield.rotation.x = Math.PI / 2;
          shield.rotation.z = Math.PI / 6;
          shield.position.set(0, 0.6, 0);
          group.add(shield);
          // Luz Dourada Fraca
          const light = new THREE.PointLight(0xffd700, 0.5, 3);
          light.position.set(0, 0.6, 0.2);
          group.add(light);
      }
      else if (p.tipo === "arvore") {
          // Árvore Morta
          const tree = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 5), new THREE.MeshStandardMaterial({color: 0x444444}));
          tree.position.y = 2.5;
          group.add(tree);
          // Entalhes Brilhantes
          const cuts = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), new THREE.MeshStandardMaterial({color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.5}));
          cuts.position.y = 1.5;
          cuts.scale.set(1.1, 1, 1.1); // Levemente maior que o tronco
          group.add(cuts);
      }
      else if (p.tipo === "flecha") {
          // Árvore base
          const tree = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 6), new THREE.MeshStandardMaterial({color: 0x3d2817}));
          tree.position.y = 3;
          group.add(tree);
          // Flecha no alto
          const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8), new THREE.MeshStandardMaterial({color: 0x000000}));
          arrow.rotation.z = Math.PI / 2;
          arrow.position.set(0.2, 2.5, 0); // 2.5m de altura
          group.add(arrow);
          // Penas
          const feather = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.2), new THREE.MeshStandardMaterial({color: 0x111111}));
          feather.position.set(0.6, 2.5, 0);
          group.add(feather);
      }
      else if (p.tipo === "selo") {
          // Selo no chão
          const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05), new THREE.MeshStandardMaterial({color: 0xc0c0c0, roughness: 0.2, metalness: 0.8}));
          seal.position.y = 0.05;
          group.add(seal);
          // Luz reflexiva
          const light = new THREE.PointLight(0xffffff, 0.8, 2);
          light.position.y = 0.5;
          group.add(light);
      }

      this.scene.add(group);
    });
  },

  atirar: function() {
    // Verifica munição e stamina mínima para puxar a corda
    if (this.playerState.flechas > 0 && this.playerState.stamina > 5) {
        this.playerState.flechas--;
        window.tocarSom("pista"); // Som temporário de disparo (pode ajustar depois)
        
        // 1. Criar o modelo visual da flecha
        const geo = new THREE.CylinderGeometry(0.03, 0.03, 1);
        geo.rotateX(-Math.PI / 2); // Aponta para frente
        const mat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
        const arrow = new THREE.Mesh(geo, mat);
        
        const group = new THREE.Group();
        group.add(arrow);
        group.position.copy(this.camera.position);
        group.quaternion.copy(this.camera.quaternion);
        group.translateY(-0.2); // Ajuste para sair da "mão" e não do olho
        group.translateZ(-0.5);
        
        this.scene.add(group);
        
        // Calcular vetor de velocidade inicial (Física)
        const velocity = new THREE.Vector3(0, 0, -1)
            .applyQuaternion(this.camera.quaternion)
            .multiplyScalar(60); // Alcance Maior (Ranger Longbow)

        // 2. Adicionar à lista de projéteis para mover no update()
        this.projectiles.push({
            mesh: group,
            velocity: velocity,
            life: 3.0 // Desaparece após 3 segundos se não bater
        });
    }
  },

  // Função de verificação de colisão simples (Círculo x Círculo)
  checkCollision: function (pos) {
    for (const obj of this.scene.children) {
      if (obj.userData && obj.userData.isObstacle) {
        const dx = pos.x - obj.position.x;
        const dz = pos.z - obj.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < obj.userData.radius + 0.5) return true; // 0.5 é a "gordura" do jogador
      }
    }
    return false;
  },

  update: function () {
    if (
      !this.gameStarted ||
      document.getElementById("dialogo-box").offsetParent !== null
    )
      return;

    // Mecânica de "Prender a Respiração" (Time Slow)
    let timeScale = 1.0;
    if (this.playerState.isAiming && this.playerState.stamina > 0) {
        timeScale = 0.4; // O mundo fica 60% mais lento
    }

    const dt = this.clock.getDelta() * timeScale;
    const heroi =
      window.Personagens[window.Mundo.dados[window.Mundo.faseAtual].heroi];
    
    // --- ATUALIZAR PROJÉTEIS (FLECHAS) ---
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        
        // Física: Gravidade
        p.velocity.y -= 25 * dt; // Gravidade ajustada para o novo alcance
        
        const moveVec = p.velocity.clone().multiplyScalar(dt);
        const moveDist = moveVec.length();
        const dir = moveVec.clone().normalize();
        
        // Raycast curto à frente da flecha para detectar colisão
        const raycaster = new THREE.Raycaster(p.mesh.position, dir, 0, moveDist);
        const intersects = raycaster.intersectObjects(this.scene.children, true);
        
        let hitObj = null;
        // Filtra para não acertar a própria flecha
        for(let hit of intersects) {
            if (hit.object.parent !== p.mesh && hit.object !== p.mesh) {
                hitObj = hit.object;
                break;
            }
        }

        if (hitObj) {
            // Remove a flecha
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
            continue;
        }
        
        // Move a flecha
        p.mesh.position.add(moveVec);
        p.mesh.lookAt(p.mesh.position.clone().add(p.velocity)); // Rotaciona a flecha na direção do voo
        p.life -= dt;
        
        if (p.life <= 0) {
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
        }
    }

    // --- SISTEMA DE PARTÍCULAS (FUMAÇA) ---
    // Gerar novas partículas nas fogueiras
    this.scene.traverse(obj => {
        if (obj.userData.hasSmoke && Math.random() > 0.9) {
            const smokeGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
            const smokeMat = new THREE.MeshBasicMaterial({color: 0x555555, transparent: true, opacity: 0.6});
            const p = new THREE.Mesh(smokeGeo, smokeMat);
            p.position.copy(obj.position).add(new THREE.Vector3((Math.random()-0.5)*0.5, 0.5, (Math.random()-0.5)*0.5));
            this.scene.add(p);
            this.particles.push({mesh: p, life: 1.0, speedY: 0.5 + Math.random()*0.5});
        }
    });
    // Atualizar partículas existentes
    for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.mesh.position.y += p.speedY * dt;
        p.mesh.material.opacity = p.life;
        p.life -= dt * 0.5;
        if(p.life <= 0) {
            this.scene.remove(p.mesh);
            this.particles.splice(i, 1);
        }
    }
    
    // --- CONTROLES DE ESTADO ---
    this.playerState.isCrouching = this.teclas["ControlLeft"] || this.teclas["ControlRight"];
    let speed = heroi.velocidade * 5 * dt; // Normalizado com Delta Time
    
    const direction = new THREE.Vector3();
    if (this.teclas["KeyW"] || this.teclas["ArrowUp"]) direction.z -= 1;
    if (this.teclas["KeyS"] || this.teclas["ArrowDown"]) direction.z += 1;
    if (this.teclas["KeyA"] || this.teclas["ArrowLeft"]) direction.x -= 1;
    if (this.teclas["KeyD"] || this.teclas["ArrowRight"]) direction.x += 1;

    // 1. Lógica de Agachamento (Movimento Silencioso)
    if (this.playerState.isCrouching) {
        speed *= 0.5; // Mais lento
        this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, 1.0, dt * 10); // Baixa a câmera
        this.playerState.detectability = 0.5; // Reduz raio de detecção visual
        this.playerState.noise = 0.2; // Reduz raio de detecção sonora
        document.getElementById('vignette').style.opacity = '0.8'; // Feedback visual de furtividade
    } else {
        this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, 1.7, dt * 10); // Altura normal
        this.playerState.detectability = 1.0;
        this.playerState.noise = 1.0;
        document.getElementById('vignette').style.opacity = '0';
    }

    // 2. Lógica de Mira (Arco Longo)
    if (this.playerState.isAiming && this.playerState.stamina > 0) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 40, dt * 10); // Zoom In
        this.playerState.stamina -= 15 * dt; // Drena Stamina
        speed *= 0.3; // Quase parado mirando
    } else {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 75, dt * 10); // Zoom Out
        // Regenera Stamina se não estiver correndo
        if (this.playerState.stamina < heroi.stamina) {
            this.playerState.stamina += 4 * dt; // Regeneração lenta (Estratégica)
        }
    }
    this.camera.updateProjectionMatrix();

    // 3. Movimentação e Passos
    if (direction.length() > 0) {
      direction.applyQuaternion(this.camera.quaternion);
      direction.y = 0;
      
      const moveVec = direction.normalize().multiplyScalar(speed);
      const nextPos = this.camera.position.clone().add(moveVec);

      // Só move se não houver colisão
      if (!this.checkCollision(nextPos)) {
          this.camera.position.copy(nextPos);
      }
      
      // Reseta timer de furtividade se mover
      this.playerState.idleTime = 0;
      this.playerState.isStealth = false;

      // Som de passos (Volume dinâmico baseado na postura)
      const bobbing = Math.sin(Date.now() * 0.015); // Oscilação
      if (bobbing < -0.8 && !this.passoTocado) {
          const vol = this.playerState.isCrouching ? 0.2 : 1.0; // 20% do volume se agachado
          window.tocarSom("passo", vol);
          this.passoTocado = true;
      }
      if (bobbing > -0.8) this.passoTocado = false;
    } else {
        // 4. Furtividade Estática
        this.playerState.idleTime += dt;
        if (this.playerState.idleTime > 3.0) {
            this.playerState.isStealth = true;
            // Feedback visual sutil (Vignette ou HUD poderia mudar aqui)
        }
    }

    // --- ATUALIZAÇÃO DO HUD ---
    const hudVida = document.getElementById("vida-cheia");
    const hudStamina = document.getElementById("stamina-cheia");
    const hudAmmo = document.getElementById("ammo-display");

    if(hudVida) hudVida.style.width = this.playerState.vida + "%";
    if(hudStamina) hudStamina.style.width = (this.playerState.stamina / heroi.stamina * 100) + "%";
    if(hudAmmo) hudAmmo.innerText = `ARCO: ${this.playerState.flechas} / 20`;
    
    // Feedback de Stamina Baixa (Treme a mira)
    if (this.playerState.isAiming && this.playerState.stamina <= 0) {
        this.camera.rotation.x += (Math.random() - 0.5) * 0.01;
        this.camera.rotation.y += (Math.random() - 0.5) * 0.01;
    }

    // Lógica de Áudio "Sussurro" por proximidade
    let closestDist = 999;
    this.scene.traverse((obj) => {
      if (obj.userData && obj.userData.isPista) {
        const dist = this.camera.position.distanceTo(obj.getWorldPosition(new THREE.Vector3()));
        if (dist < closestDist) closestDist = dist;
      }
    });
    
    // Se estiver perto (entre 2m e 8m), toca sussurro ocasionalmente
    if (closestDist < 8 && closestDist > 2) {
        if (Date.now() - this.playerState.lastWhisperTime > 2000) { // A cada 2s
            const vol = 1 - (closestDist / 8); // Mais alto quanto mais perto
            window.tocarSom("sussurro", vol);
            this.playerState.lastWhisperTime = Date.now();
        }
    }

    // Bússola Narrativa (Aponta para a próxima pista não coletada)
    const faseAtual = window.Mundo.dados[window.Mundo.faseAtual];
    const pistasColetadas = window.Investigacao.pistasColetadas;
    if (faseAtual.pistas && pistasColetadas < faseAtual.pistas.length) {
        const target = faseAtual.pistas[pistasColetadas];
        const dx = target.x - this.camera.position.x;
        const dz = target.z - this.camera.position.z;
        // Cálculo simples de ângulo relativo à câmera
        const angleToTarget = Math.atan2(dx, dz); // Onde o alvo está no mundo
        // Ajuste visual simples (N, S, L, O ou Seta)
        // Para simplificar, vamos mostrar a distância aproximada
        const dist = Math.sqrt(dx*dx + dz*dz);
        document.getElementById('bussola').innerText = dist < 15 ? "!" : Math.round(dist) + "m";
    } else {
        document.getElementById('bussola').innerText = "";
    }

    // Elementos de Tensão Visual: "Olhar da Floresta"
    if (Date.now() - this.playerState.lastEyeSpawn > 10000) { // A cada 10s
        if (Math.random() > 0.7) {
            const eyeGeo = new THREE.SphereGeometry(0.05);
            const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
            const eye1 = new THREE.Mesh(eyeGeo, eyeMat);
            const eye2 = new THREE.Mesh(eyeGeo, eyeMat);
            const angle = Math.random() * Math.PI * 2;
            const dist = 15 + Math.random() * 10;
            eye1.position.set(this.camera.position.x + Math.cos(angle)*dist, 1.5, this.camera.position.z + Math.sin(angle)*dist);
            eye2.position.copy(eye1.position).add(new THREE.Vector3(0.2, 0, 0));
            
            this.scene.add(eye1);
            this.scene.add(eye2);
            
            // Remove após 1.5s
            setTimeout(() => { this.scene.remove(eye1); this.scene.remove(eye2); }, 1500);
        }
        this.playerState.lastEyeSpawn = Date.now();
    }

    // --- ATUALIZAÇÃO DA MIRA (CROSSHAIR) ---
    const mira = document.getElementById("mira");
    if (mira) {
        mira.className = ""; // Reseta classes

        // 1. Estado de Furtividade (Azul)
        if (this.playerState.isCrouching || this.playerState.isStealth) {
            mira.classList.add("stealth");
        }

        // 2. Detecção de Pistas (Dourado) - Raycast central
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        raycaster.far = 20; // Alcance do "olhar"
        
        const intersects = raycaster.intersectObjects(this.scene.children, true);
        
        for (let hit of intersects) {
            // Verifica se o objeto ou seu pai (grupo) é uma pista
            if ((hit.object.userData && hit.object.userData.isPista) || 
                (hit.object.parent && hit.object.parent.userData && hit.object.parent.userData.isPista)) {
                mira.classList.add("pista");
                break;
            }
        }
    }

    window.Investigacao.verificarPistas(
      this.camera.position,
      this.scene,
      this.teclas["Space"]
    );
  },

  render: function () {
    this.renderer.render(this.scene, this.camera);
  },

  loop: function () {
    this.update();
    this.render();
    requestAnimationFrame(() => this.loop());
  },
};

window.Motor = Engine;
Engine.init();
