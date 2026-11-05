import * as THREE from "three";

// --- FUNÇÃO GERADORA DE ÁUDIO ---
// CORREÇÃO: Criar o contexto fora da função para não atingir o limite do navegador
const sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
const audioBuffers = {}; // Cache para buffers de áudio

// Variáveis de Configuração
let masterVolume = 0.5;
let mouseSensitivity = 0.001;
let keyMap = {
  forward: "KeyW",
  backward: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  jump: "Space",
  swap: "KeyQ",
  reload: "KeyR", // Alternar flechas
  interact: "KeyE",
  journal: "KeyJ",
  useHealthPotion: "Digit1",
  useStaminaPotion: "Digit2",
};
let acaoSendoConfigurada = null;
let paused = false;
let bossState = "chase"; // 'chase', 'prep_leap', 'leaping', 'landing'
let bossLeapTarget = new THREE.Vector3();
let bossLeapVel = 0;
let lastBossJump = 0;
let lastBossShot = 0;
let configReturnTo = null; // 'menu' ou 'pause'

function tocarSom(tipo) {
  if (sfxCtx.state === "suspended") sfxCtx.resume();
  const agora = sfxCtx.currentTime;
  const criarOscilador = (freq, vol, dur, wave = "sine", sweep = 0) => {
    const osc = sfxCtx.createOscillator();
    const g = sfxCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, agora);
    if (sweep) osc.frequency.exponentialRampToValueAtTime(sweep, agora + dur);
    g.gain.setValueAtTime(vol * masterVolume, agora);
    g.gain.exponentialRampToValueAtTime(0.0001, agora + dur);
    osc.connect(g);
    g.connect(sfxCtx.destination);
    osc.start();
    osc.stop(agora + dur);
  };
  if (tipo === "tiro") {
    criarOscilador(150, 0.1, 0.1, "triangle", 400);
  } else if (tipo === "impacto") {
    criarOscilador(100, 0.2, 0.2, "sawtooth", 20);
  } else if (tipo === "esquiva") {
    criarOscilador(200, 0.05, 0.2, "sine", 800);
  } else if (tipo === "sem-municao") {
    criarOscilador(800, 0.1, 0.05, "square");
  } else if (tipo === "passo") {
    criarOscilador(80, 0.3, 0.1, "triangle", 20);
  } else if (tipo === "pista") {
    criarOscilador(600, 0.1, 0.5, "sine", 1200);
  } else if (tipo === "swoosh") {
    criarOscilador(400, 0.1, 0.15, "sine", 50);
  } else if (tipo === "parry") {
    criarOscilador(800, 0.3, 0.1, "square", 1200);
  } // Som metálico agudo
  else if (tipo === "cansado") {
    // Ruído branco filtrado para simular respiração
    if (!audioBuffers["cansado"]) {
      const bufferSize = sfxCtx.sampleRate * 1.5;
      const buffer = sfxCtx.createBuffer(1, bufferSize, sfxCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++)
        data[i] = (Math.random() * 2 - 1) * 0.5;
      audioBuffers["cansado"] = buffer;
    }
    const noise = sfxCtx.createBufferSource();
    noise.buffer = audioBuffers["cansado"];
    const filter = sfxCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300;
    const g = sfxCtx.createGain();
    g.gain.setValueAtTime(0, agora);
    g.gain.linearRampToValueAtTime(0.5 * masterVolume, agora + 0.5);
    g.gain.linearRampToValueAtTime(0, agora + 1.4);
    noise.connect(filter);
    filter.connect(g);
    g.connect(sfxCtx.destination);
    noise.start();
  } else if (tipo === "coracao") {
    criarOscilador(60, 0.8, 0.1, "sine", 30);
  } else if (tipo === "powerup") {
    criarOscilador(400, 0.1, 0.3, "sine", 800);
  } else if (tipo === "rugido") {
    criarOscilador(150, 0.5, 2.0, "sawtooth", 30);
  } else if (tipo === "trovao") {
    // Trovão distante (Ruído grave com fade in/out)
    if (!audioBuffers["trovao"]) {
      const bufferSize = sfxCtx.sampleRate * 2.5;
      const buffer = sfxCtx.createBuffer(1, bufferSize, sfxCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      audioBuffers["trovao"] = buffer;
    }
    const noise = sfxCtx.createBufferSource();
    noise.buffer = audioBuffers["trovao"];
    const filter = sfxCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 200;
    const g = sfxCtx.createGain();
    g.gain.setValueAtTime(0, agora);
    g.gain.linearRampToValueAtTime(0.4 * masterVolume, agora + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, agora + 2.4);
    noise.connect(filter);
    filter.connect(g);
    g.connect(sfxCtx.destination);
    noise.start();
  } else if (tipo === "escrever") {
    // Som de escrita (ruído agudo e curto)
    if (!audioBuffers["escrever"]) {
      const bufferSize = sfxCtx.sampleRate * 0.5;
      const buffer = sfxCtx.createBuffer(1, bufferSize, sfxCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      audioBuffers["escrever"] = buffer;
    }
    const noise = sfxCtx.createBufferSource();
    noise.buffer = audioBuffers["escrever"];
    const filter = sfxCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1500;
    filter.Q.value = 1;
    const g = sfxCtx.createGain();
    g.gain.setValueAtTime(0, agora);
    g.gain.linearRampToValueAtTime(0.2 * masterVolume, agora + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, agora + 0.4);
    noise.connect(filter);
    filter.connect(g);
    g.connect(sfxCtx.destination);
    noise.start();
  } else if (tipo === "pergaminho") {
    // Som de papel/pergaminho abrindo
    if (!audioBuffers["pergaminho"]) {
      const bufferSize = sfxCtx.sampleRate * 0.5;
      const buffer = sfxCtx.createBuffer(1, bufferSize, sfxCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++)
        data[i] = (Math.random() * 2 - 1) * 0.5;
      audioBuffers["pergaminho"] = buffer;
    }
    const noise = sfxCtx.createBufferSource();
    noise.buffer = audioBuffers["pergaminho"];
    const filter = sfxCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 800;
    const g = sfxCtx.createGain();
    g.gain.setValueAtTime(0, agora);
    g.gain.linearRampToValueAtTime(0.3 * masterVolume, agora + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, agora + 0.4);
    noise.connect(filter);
    filter.connect(g);
    g.connect(sfxCtx.destination);
    noise.start();
  } else if (tipo === "vento_suave") {
    // Vento soprando (para o pensamento)
    criarOscilador(200, 0.05, 2.0, "sine", 100);
  } else if (tipo === "risada") {
    // Risada sussurrada (Ruído modulado)
    if (!audioBuffers["risada"]) {
      const bufferSize = sfxCtx.sampleRate * 1.5;
      const buffer = sfxCtx.createBuffer(1, bufferSize, sfxCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      audioBuffers["risada"] = buffer;
    }
    const noise = sfxCtx.createBufferSource();
    noise.buffer = audioBuffers["risada"];
    const filter = sfxCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1000;
    filter.Q.value = 1;
    const g = sfxCtx.createGain();
    g.gain.setValueAtTime(0, agora);
    // Pulsos para simular "Heh heh heh"
    g.gain.linearRampToValueAtTime(0.4 * masterVolume, agora + 0.1);
    g.gain.linearRampToValueAtTime(0.1 * masterVolume, agora + 0.25);
    g.gain.linearRampToValueAtTime(0.4 * masterVolume, agora + 0.4);
    g.gain.linearRampToValueAtTime(0, agora + 1.2);
    noise.connect(filter);
    filter.connect(g);
    g.connect(sfxCtx.destination);
    noise.start();
  }
}

// --- GERENCIADOR DE MÚSICA (AMBIENTE) ---
const musicCtx = new (window.AudioContext || window.webkitAudioContext)();
const masterMusicGain = musicCtx.createGain();
masterMusicGain.connect(musicCtx.destination);
masterMusicGain.gain.value = masterVolume;
const musicGain = musicCtx.createGain();
musicGain.connect(masterMusicGain);
let musicOscs = [],
  stopTimeout;
let backgroundAudio = null; // Variável para controlar áudio externo (MP3)

function tocarMusica(tipo) {
  clearTimeout(stopTimeout);
  musicOscs.forEach((o) => {
    try {
      o.stop();
    } catch (e) {}
  });
  musicOscs = [];

  // Se houver música externa tocando, para ela antes de começar a próxima
  if (backgroundAudio) {
    backgroundAudio.pause();
    backgroundAudio = null;
  }

  const now = musicCtx.currentTime;
  musicGain.gain.cancelScheduledValues(now);

  const criarOsc = (freq, type) => {
    const osc = musicCtx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(musicGain);
    osc.start();
    musicOscs.push(osc);
  };

  const tocarMelodia = (notas, wave, speed) => {
    notas.forEach((nota, i) => {
      const osc = musicCtx.createOscillator();
      const g = musicCtx.createGain();
      osc.type = wave;
      osc.frequency.value = nota;
      const start = now + i * speed;
      osc.connect(g);
      g.connect(musicGain);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(1, start + 0.05);
      g.gain.exponentialRampToValueAtTime(0.01, start + speed - 0.05);
      osc.start(start);
      osc.stop(start + speed);
      musicOscs.push(osc);
    });
  };

  let urlMp3 = null;
  let loop = true;

  if (tipo === "menu") {
    // --- MÚSICA DO MENU ---
    urlMp3 = "../../audio/inicio.mp3";

    // Som de Vento Uivante (Intro)
    const bufferSize = musicCtx.sampleRate * 4;
    const buffer = musicCtx.createBuffer(1, bufferSize, musicCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = musicCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = musicCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 400;
    filter.Q.value = 1;
    const gain = musicCtx.createGain();
    // Envelope: Começa alto, diminui quando o título aparece (1.5s)
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.linearRampToValueAtTime(0.6, now + 1.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 5.0);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);
    noise.start();
    musicOscs.push(noise);
  } else if (tipo === "vitoria") {
    // --- MÚSICA DE VITÓRIA ---
    urlMp3 = "../../audio/vitoria.mp3";
    loop = false;
  } else if (tipo === "derrota") {
    // --- MÚSICA DE DERROTA ---
    urlMp3 = "../../audio/derrota.mp3";
    loop = false;
  } else if (tipo === "jogo") {
    musicGain.gain.setValueAtTime(0, now);
    musicGain.gain.linearRampToValueAtTime(0.04, now + 3);
    criarOsc(70, "sine");
    criarOsc(72, "sine"); // Ambiente tenso e baixo

    // Som de Chuva Constante (Ruído Branco Filtrado)
    const bufferSize = musicCtx.sampleRate * 2;
    const buffer = musicCtx.createBuffer(1, bufferSize, musicCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++)
      data[i] = (Math.random() * 2 - 1) * 0.5;
    const noise = musicCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = musicCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 800;
    noise.connect(filter);
    filter.connect(musicGain);
    noise.start();
    musicOscs.push(noise);
  } else if (tipo === "boss") {
    // --- MÚSICA DO CHEFE ---
    urlMp3 = "../../audio/boss.mp3";
  }

  if (urlMp3) {
    musicGain.gain.setValueAtTime(0, now); // Silencia sintetizadores
    backgroundAudio = new Audio(urlMp3);
    backgroundAudio.loop = loop;

    if (tipo === "menu") {
      backgroundAudio.volume = 0; // Começa mudo
      // Fade in da música sincronizado com o título (após 1.5s)
      setTimeout(() => {
        if (!backgroundAudio) return;
        let vol = 0;
        const fade = setInterval(() => {
          if (!backgroundAudio || vol >= 0.4) {
            clearInterval(fade);
            return;
          }
          vol += 0.02;
          backgroundAudio.volume = vol;
        }, 100);
      }, 500);
    } else {
      backgroundAudio.volume = 0.4 * masterVolume;
    }

    backgroundAudio
      .play()
      .catch((e) => console.log("Interação necessária para áudio"));
  }
}

function pararMusica() {
  if (backgroundAudio) {
    backgroundAudio.pause();
    backgroundAudio = null;
  }
  const now = musicCtx.currentTime;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(musicGain.gain.value, now);
  musicGain.gain.linearRampToValueAtTime(0, now + 1);
  stopTimeout = setTimeout(() => {
    musicOscs.forEach((o) => {
      try {
        o.stop();
      } catch (e) {}
    });
    musicOscs = [];
  }, 1000);
}

// --- SISTEMA DE CONFIGURAÇÃO ---
window.atualizarVolume = (val) => {
  masterVolume = parseFloat(val);
  masterMusicGain.gain.value = masterVolume;
  if (backgroundAudio) backgroundAudio.volume = 0.4 * masterVolume;
};

window.atualizarSensibilidade = (val) => {
  mouseSensitivity = parseFloat(val);
};

window.atualizarResolucao = (val) => {
  if (val === "native") {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
  } else {
    const [w, h] = val.split("x").map(Number);
    renderer.setSize(w, h);
    camera.aspect = w / h;
  }
  camera.updateProjectionMatrix();
};

window.atualizarQualidade = (val) => {
  graphicsQuality = val;
  const isLow = val === "low";

  // Ajuste de Neblina e Chuva
  fogParticles.forEach((p) => (p.mesh.visible = !isLow)); // Oculta neblina volumétrica
  rainSystem.geometry.setDrawRange(0, isLow ? 400 : 2000); // Reduz chuva

  if (isLow) {
    scene.fog.density = 0.01; // Neblina fixa e leve
  } else {
    // Recalcula neblina baseada no progresso (Narrativa)
    const progress = pistasAchadas / pObjetos.length;
    scene.fog.density = 0.02 + progress * 0.04;
  }
};

window.abrirConfig = (origem) => {
  configReturnTo = origem;
  if (origem === "pause") {
    document.getElementById("menu-pausa").style.display = "none";
  }
  const telaConfig = document.getElementById("tela-config");
  telaConfig.style.display = "flex";

  // Injetar Seletor de Resolução se não existir
  const configMain = document.getElementById("config-main");
  if (configMain && !document.getElementById("res-selector")) {
    const row = document.createElement("div");
    row.className = "config-row";
    row.innerHTML = `
        <span>Resolução</span>
        <select id="res-selector" onchange="atualizarResolucao(this.value)" style="background:#222; color:#d4af37; border:1px solid #555; padding:5px; font-family:'Almendra'; font-size:18px; cursor:pointer;">
            <option value="native">Nativa</option>
            <option value="1920x1080">1920x1080</option>
            <option value="1600x900">1600x900</option>
            <option value="1366x768">1366x768</option>
            <option value="1280x720">1280x720</option>
            <option value="800x600">800x600</option>
        </select>
    `;
    configMain.insertBefore(row, configMain.firstChild);
  }

  // Injetar Seletor de Qualidade
  if (configMain && !document.getElementById("quality-selector")) {
    const row = document.createElement("div");
    row.className = "config-row";
    row.innerHTML = `
        <span>Qualidade</span>
        <select id="quality-selector" onchange="atualizarQualidade(this.value)" style="background:#222; color:#d4af37; border:1px solid #555; padding:5px; font-family:'Almendra'; font-size:18px; cursor:pointer;">
            <option value="high" selected>Alta</option>
            <option value="low">Desempenho</option>
        </select>
    `;
    configMain.insertBefore(row, configMain.children[1]); // Logo após resolução
  }

  configMain.style.display = "flex";
  document.getElementById("config-controls").style.display = "none";

  // Efeito de Fundo (Escuro e Embaçado)
  const blurOverlay = document.getElementById("blur-overlay");
  blurOverlay.style.backgroundColor = "rgba(0, 0, 0, 0.85)"; // Igual ao Pause
  blurOverlay.style.backdropFilter = "blur(5px)";
  blurOverlay.style.zIndex = "1990"; // Garante que cubra o HUD
};

window.abrirControles = () => {
  document.getElementById("config-main").style.display = "none";
  document.getElementById("config-controls").style.display = "flex";
  gerarListaTeclas();
};

window.voltarConfigMain = () => {
  document.getElementById("config-controls").style.display = "none";
  document.getElementById("config-main").style.display = "flex";
};

window.fecharConfig = () => {
  document.getElementById("tela-config").style.display = "none";
  if (configReturnTo === "pause") {
    document.getElementById("menu-pausa").style.display = "flex";
  }
  configReturnTo = null;
  acaoSendoConfigurada = null;

  // Remove Efeito de Fundo
  const blurOverlay = document.getElementById("blur-overlay");
  blurOverlay.style.backgroundColor = "transparent";
  blurOverlay.style.backdropFilter = "none";
  blurOverlay.style.zIndex = "8"; // Restaura z-index original
};

window.configurarTecla = (acao) => {
  acaoSendoConfigurada = acao;
  gerarListaTeclas(); // Atualiza UI para mostrar que está esperando
};

function gerarListaTeclas() {
  const lista = document.getElementById("lista-teclas");
  lista.innerHTML = "";
  const nomesAmigaveis = {
    forward: "Mover Frente",
    backward: "Mover Trás",
    left: "Mover Esquerda",
    right: "Mover Direita",
    sprint: "Correr",
    jump: "Pular",
    swap: "Trocar Arma",
    reload: "Mudar Flecha",
    journal: "Diário",
    interact: "Interagir",
    useHealthPotion: "Poção Vida",
    useStaminaPotion: "Poção Energia",
  };

  // Helper para ícone do mouse
  const getMouseIcon = (side) => {
    const c = "#d4af37";
    const fL = side === "left" ? c : "none";
    const fR = side === "right" ? c : "none";
    return `<svg width="24" height="36" viewBox="0 0 24 36" style="vertical-align: middle;">
            <path d="M2 14 V 24 A 10 10 0 0 0 22 24 V 14 Z" fill="none" stroke="${c}" stroke-width="2"/>
            <path d="M2 14 V 10 A 10 10 0 0 1 12 2 V 14 Z" fill="${fL}" stroke="${c}" stroke-width="2"/>
            <path d="M12 14 V 2 A 10 10 0 0 1 22 10 V 14 Z" fill="${fR}" stroke="${c}" stroke-width="2"/>
        </svg>`;
  };

  // Adicionar Mouse (Visual)
  const addMouseRow = (label, side) => {
    const row = document.createElement("div");
    row.className = "config-row";
    const lbl = document.createElement("span");
    lbl.innerText = label;
    const icon = document.createElement("div");
    icon.innerHTML = getMouseIcon(side);
    icon.className = "key-btn";
    icon.style.border = "none";
    icon.style.background = "transparent";
    icon.style.cursor = "default";
    row.appendChild(lbl);
    row.appendChild(icon);
    lista.appendChild(row);
  };
  addMouseRow("Atacar / Interagir", "left");
  addMouseRow("Bloquear / Aparar", "right");

  for (const [acao, codigo] of Object.entries(keyMap)) {
    if (acao === "interact") continue; // Interagir é mouse por padrão, mas deixamos no map
    const row = document.createElement("div");
    row.className = "config-row";

    const label = document.createElement("span");
    label.innerText = nomesAmigaveis[acao] || acao;

    const btn = document.createElement("button");
    btn.className =
      "key-btn" + (acaoSendoConfigurada === acao ? " waiting" : "");
    // Remove o prefixo 'Key' para ficar mais limpo
    let teclaTexto = codigo.replace("Key", "").replace("Digit", "");
    if (codigo === "Space") teclaTexto = "ESPAÇO";
    if (codigo === "ShiftLeft") teclaTexto = "SHIFT";

    btn.innerText = acaoSendoConfigurada === acao ? "Pressione..." : teclaTexto;
    btn.onclick = () => (configuringKey = configurarTecla(acao));

    row.appendChild(label);
    row.appendChild(btn);
    lista.appendChild(row);
  }
}

// Inicia o áudio apenas após a primeira interação do usuário (Regra de Autoplay dos navegadores)
const iniciarAudioInicial = () => {
  if (musicCtx.state === "suspended") musicCtx.resume();
  if (!window.jogoIniciado) tocarMusica("menu");
  document.removeEventListener("click", iniciarAudioInicial);
};
document.addEventListener("click", iniciarAudioInicial);

window.continuarJogo = () => {
  document.body.requestPointerLock();
};

window.jogoIniciado = false;
let jogoAtivo = true;
let keys = {},
  rotationY = 0,
  targetRotationY = 0,
  vida = 100,
  numHealthPotions = 3,
  numEnergyPotions = 3,
  bossSummoned = false,
  maxInimigoVida = 600,
  inimigoVida = maxInimigoVida;
let arcoDesbloqueado = false;
let armaAtual = "adaga"; // 'arco' | 'adaga'
let minionsMortos = 0;
let velocityY = 0;
let journalOpen = false;
let lendoPista = false,
  bossSequencePending = false;
let introAnimation = false;
let stamina = 100;
let podeAtirar = true;
let arrowType = "normal"; // 'normal' | 'black'
let ammoNormal = 20;
let ammoBlack = 0;
const tempoRecargaArco = 800;
let bloqueando = false;
let mirando = false;
let parryWindow = 0; // Janela de tempo para o Parry
let parryCooldown = 0; // Cooldown para evitar spam
let bossStunnedUntil = 0; // Tempo até o boss voltar a agir
let pistasAchadas = 0,
  bossAtivo = false;
let esquivando = false,
  cooldownEsquiva = false;
let screenShake = 0;
let hitStopFrame = 0; // Variável para controlar o congelamento de impacto
let lastCheckpointPos = new THREE.Vector3(0, 0.3, 0);
let dodgeVec = new THREE.Vector3();
let cameraRoll = 0;
let cameraPitch = 0;
let targetCameraPitch = 0;
let cenaFinal = false;
const fireParticles = [];
let recoilPitch = 0;
let recoilZ = 0;
let lastShiftTime = 0;
let lastRegen = 0;
let lastStep = 0;
let lastBreath = 0;
let lastHeartbeat = 0;
let bobCycle = 0;
const flechas = [];
const particles = [];
const fogParticles = [];
const shooters = [];
const trails = [];
const potions = [];
const trees = [];
const minions = [];
const wolves = [];
const drops = [];
const spies = [];
let bestiaryUnlocked = { minion: false, shooter: false, wolf: false };
const magicParticles = [];
let cloakUnlocked = false;
let isInvisible = false;
let invisibleStart = 0;
let lastMoveTime = 0;
let slowMoEndTime = 0;
let frameCount = 0;
let bossDying = false;
let bossDeathTimer = 0;
let finalSceneTimer = 0;
let bossLairGroup = null; // Referência para o cenário do boss
let mentorSpiritMesh = null;
let isChargingBow = false;
let chargeStartTime = 0;
let graphicsQuality = "high"; // 'high' | 'low'

// DADOS DO BESTIÁRIO
const bestiaryData = {
  minion: {
    title: "Goblin Batedor",
    desc: "Pequenos, ágeis e cruéis. Atacam em grupos para sobrecarregar a presa.",
    weakness: "Dica: Ataques rápidos interrompem seus movimentos.",
  },
  shooter: {
    title: "Orc Caçador",
    desc: "Elite de Gorlan. Usam arcos pesados e armaduras de couro negro.",
    weakness:
      "Dica: Vulneráveis no corpo a corpo. Use as árvores como cobertura.",
  },
  wolf: {
    title: "Lobo Corrompido",
    desc: "Feras distorcidas pela magia negra. Costumam flanquear antes de atacar.",
    weakness: "Dica: Esquive para o lado quando saltarem.",
  },
};

window.switchJournalTab = (tab) => {
  document
    .querySelectorAll(".journal-tab")
    .forEach((t) => t.classList.remove("active"));
  document
    .querySelectorAll(".journal-content")
    .forEach((c) => c.classList.remove("active"));

  if (tab === "pistas") {
    document.querySelector(".journal-tab:nth-child(1)").classList.add("active");
    document.getElementById("journal-content-pistas").classList.add("active");
  } else {
    document.querySelector(".journal-tab:nth-child(2)").classList.add("active");
    document
      .getElementById("journal-content-bestiario")
      .classList.add("active");
  }
  tocarSom("pergaminho");
};

function unlockBestiary(type) {
  if (bestiaryUnlocked[type]) return;
  bestiaryUnlocked[type] = true;

  const data = bestiaryData[type];
  const entry = document.createElement("li");
  const title = document.createElement("div");
  title.className = "journal-entry-title";
  title.innerText = "➤ " + data.title;
  const text = document.createElement("div");
  text.className = "journal-entry-text";
  text.innerHTML = `${data.desc}<br><br><span style="color:#d4af37">${data.weakness}</span>`;
  text.style.display = "none";
  title.onclick = () => {
    const isHidden = text.style.display === "none";
    text.style.display = isHidden ? "block" : "none";
    title.innerText = (isHidden ? "▼ " : "➤ ") + data.title;
    tocarSom("pergaminho");
  };
  entry.appendChild(title);
  entry.appendChild(text);

  const empty = document.getElementById("bestiary-empty");
  if (empty) empty.style.display = "none";
  document.getElementById("journal-bestiary").appendChild(entry);

  // Notificação visual simples (opcional, usando o sistema de legenda por enquanto)
  const leg = document.getElementById("legenda");
  const prevText = leg.innerText;
  leg.innerText = `Novo registro no Bestiário: ${data.title}`;
  leg.style.color = "#00ffff";
  setTimeout(() => {
    if (leg.innerText.includes("Bestiário")) {
      leg.innerText = "";
      leg.style.color = "#f0e68c";
    }
  }, 3000);
}

// CACHE DE GEOMETRIAS (OTIMIZAÇÃO DE FPS)
const particleGeoms = {
  tiny: new THREE.BoxGeometry(0.03, 0.03, 0.03),
  magic: new THREE.BoxGeometry(0.05, 0.05, 0.05),
  small: new THREE.BoxGeometry(0.1, 0.1, 0.1),
  medium: new THREE.BoxGeometry(0.15, 0.15, 0.15),
  large: new THREE.BoxGeometry(0.2, 0.2, 0.2),
  xlarge: new THREE.BoxGeometry(0.3, 0.3, 0.3),
};

// BÚSSOLA SETUP
const compassContainer = document.getElementById("compass-container");
const directions = [
  { label: "N", angle: 0, type: "main" },
  { label: "NO", angle: Math.PI / 4, type: "sub" },
  { label: "O", angle: Math.PI / 2, type: "main" },
  { label: "SO", angle: (3 * Math.PI) / 4, type: "sub" },
  { label: "S", angle: Math.PI, type: "main" },
  { label: "SE", angle: (5 * Math.PI) / 4, type: "sub" },
  { label: "L", angle: (3 * Math.PI) / 2, type: "main" },
  { label: "NE", angle: (7 * Math.PI) / 4, type: "sub" },
];
directions.forEach((d) => {
  const el = document.createElement("div");
  el.className = `compass-mark ${d.type === "sub" ? "sub" : ""}`;
  el.innerText = d.label;
  compassContainer.appendChild(el);
  d.element = el;
});

// Elemento de Distância na Bússola
const compassDist = document.createElement("div");
compassDist.id = "compass-distance";
compassDist.style.position = "absolute";
compassDist.style.bottom = "-18px";
compassDist.style.width = "100%";
compassDist.style.textAlign = "center";
compassDist.style.color = "#ffff00";
compassDist.style.fontSize = "14px";
compassDist.style.fontWeight = "bold";
compassDist.style.textShadow = "0 0 5px #000";
compassContainer.appendChild(compassDist);

// CRIAR MODAL DE PISTAS NO DOM
const clueModal = document.createElement("div");
clueModal.id = "clue-modal";
clueModal.innerHTML = `
  <div class="clue-paper">
    <div class="clue-title" id="clue-title">Título</div>
    <div class="clue-desc" id="clue-desc">Descrição técnica...</div>
    <div class="clue-thought" id="clue-thought">Pensamento...</div>
    <div class="clue-action-prompt">
      CONTINUAR <div class="space-key-icon">ESPAÇO</div>
    </div>
  </div>
`;
document.body.appendChild(clueModal);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x010301);
scene.fog = new THREE.Fog(0x010301, 5, 100);
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x151515));
const lanterna = new THREE.SpotLight(0xffffff, 150, 80, Math.PI / 4, 0.6);
scene.add(lanterna, lanterna.target);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 1000),
  new THREE.MeshStandardMaterial({ color: 0x050505 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -300;
scene.add(ground);

// Neblina Volumétrica (Cubos de fumaça)
const fogGeo = new THREE.BoxGeometry(7, 7, 7);
const fogMat = new THREE.MeshBasicMaterial({
  color: 0x1a2b1a,
  transparent: true,
  opacity: 0.05,
});
for (let i = 0; i < 120; i++) {
  const mesh = new THREE.Mesh(fogGeo, fogMat);
  mesh.position.set(
    (Math.random() - 0.5) * 120,
    Math.random() * 6,
    30 - Math.random() * 500
  );
  mesh.rotation.set(Math.random(), Math.random(), Math.random());
  scene.add(mesh);
  fogParticles.push({
    mesh,
    speed: (Math.random() - 0.5) * 0.04,
    rot: (Math.random() - 0.5) * 0.006,
  });
}

// Árvores
for (let z = 30; z > -500; z -= 8) {
  const criarArvore = (x) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.4, 3),
      new THREE.MeshStandardMaterial({ color: 0x1a0f0a })
    );
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(2, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x041004 })
    );
    f.position.y = 4;
    g.add(t, f);
    g.position.set(x, 0, z);
    scene.add(g);
    trees.push({
      group: g,
      originalPos: g.position.clone(),
      velocity: new THREE.Vector3(),
    });
  };
  criarArvore(-15 + (Math.random() - 0.5) * 5);
  criarArvore(15 + (Math.random() - 0.5) * 5);
  if (Math.random() > 0.4) criarArvore(-35 + (Math.random() - 0.5) * 10);
  if (Math.random() > 0.4) criarArvore(35 + (Math.random() - 0.5) * 10);
}

// Sistema de Chuva
const rainCount = 2000;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(rainCount * 3);
const rainVel = new Float32Array(rainCount);
for (let i = 0; i < rainCount; i++) {
  rainPos[i * 3] = (Math.random() - 0.5) * 200;
  rainPos[i * 3 + 1] = Math.random() * 80;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * 200;
  rainVel[i] = 0.5 + Math.random() * 0.5;
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.PointsMaterial({
  color: 0xaaaaaa,
  size: 0.15,
  transparent: true,
  opacity: 0.6,
});
const rainSystem = new THREE.Points(rainGeo, rainMat);
scene.add(rainSystem);

// PLAYER
const player = new THREE.Group();

// Materiais do Elfo
const matSkin = new THREE.MeshStandardMaterial({ color: 0xffd1a4 });
const matTunic = new THREE.MeshStandardMaterial({ color: 0x2e8b57 });
const matPants = new THREE.MeshStandardMaterial({ color: 0x3e2723 });
const matBoots = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
const matHair = new THREE.MeshStandardMaterial({ color: 0xdddd00 });

// Corpo (Túnica)
const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.25), matTunic);
corpo.position.y = 0.9;

// Cabeça
const cabecaGroup = new THREE.Group();
const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.3), matSkin);

// Cabelo
const cabelo = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), matHair);
cabelo.position.y = 0.18;

// Orelhas Pontudas
const orelhaGeo = new THREE.ConeGeometry(0.05, 0.15, 4);
const orelhaE = new THREE.Mesh(orelhaGeo, matSkin);
orelhaE.position.set(-0.16, 0, 0);
orelhaE.rotation.z = 1.2;
const orelhaD = new THREE.Mesh(orelhaGeo, matSkin);
orelhaD.position.set(0.16, 0, 0);
orelhaD.rotation.z = -1.2;

cabecaGroup.add(cabeca, cabelo, orelhaE, orelhaD);
cabecaGroup.position.y = 1.45;

// Membros
const mangaGeo = new THREE.BoxGeometry(0.12, 0.35, 0.12);
const maoGeo = new THREE.BoxGeometry(0.1, 0.15, 0.1);

const armLGroup = new THREE.Group();
const mangaE = new THREE.Mesh(mangaGeo, matTunic);
mangaE.position.y = -0.175;
const maoE = new THREE.Mesh(maoGeo, matSkin);
maoE.position.y = -0.425;
armLGroup.add(mangaE, maoE);
armLGroup.position.set(-0.32, 1.15, 0);

const armRGroup = new THREE.Group();
const mangaD = new THREE.Mesh(mangaGeo, matTunic);
mangaD.position.y = -0.175;
const maoD = new THREE.Mesh(maoGeo, matSkin);
maoD.position.y = -0.425;
armRGroup.add(mangaD, maoD);
armRGroup.position.set(0.32, 1.15, 0);

const pernaGeo = new THREE.BoxGeometry(0.18, 0.6, 0.18);
const botaGeo = new THREE.BoxGeometry(0.2, 0.15, 0.22);

const legLGroup = new THREE.Group();
const pernaE = new THREE.Mesh(pernaGeo, matPants);
pernaE.position.y = -0.3;
const botaE = new THREE.Mesh(botaGeo, matBoots);
botaE.position.y = -0.525;
legLGroup.add(pernaE, botaE);
legLGroup.position.set(-0.15, 0.6, 0);

const legRGroup = new THREE.Group();
const pernaD = new THREE.Mesh(pernaGeo, matPants);
pernaD.position.y = -0.3;
const botaD = new THREE.Mesh(botaGeo, matBoots);
botaD.position.y = -0.525;
legRGroup.add(pernaD, botaD);
legRGroup.position.set(0.15, 0.6, 0);

// Aljava (Flechas nas costas)
const aljava = new THREE.Mesh(
  new THREE.BoxGeometry(0.25, 0.5, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x8b4513 })
);
aljava.position.set(0, 1.0, 0.18);
aljava.rotation.z = -0.2;

player.add(
  corpo,
  cabecaGroup,
  armLGroup,
  armRGroup,
  legLGroup,
  legRGroup,
  aljava
);
player.position.y = 0.3;
// Luz suave no jogador para melhor visibilidade
const luzJogador = new THREE.PointLight(0xffffff, 1.5, 5);
luzJogador.position.y = 2;
player.add(luzJogador);
scene.add(player);

const arcoGroup = new THREE.Group();
// Arco Curvo Realista
const arcoCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(0, -0.7, 0.2),
  new THREE.Vector3(0, 0, -0.2), // Empunhadura recuada
  new THREE.Vector3(0, 0.7, 0.2)
);
const arcoGeo = new THREE.TubeGeometry(arcoCurve, 20, 0.03, 8, false);
const arcoMat = new THREE.MeshStandardMaterial({
  color: 0x5c4033,
  roughness: 0.8,
});
const arcoMesh = new THREE.Mesh(arcoGeo, arcoMat);
// Corda
const cordaGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, -0.7, 0.2),
  new THREE.Vector3(0, 0.7, 0.2),
]);
const cordaMat = new THREE.LineBasicMaterial({ color: 0xcccccc });
const corda = new THREE.Line(cordaGeo, cordaMat);

arcoGroup.add(arcoMesh, corda);
arcoGroup.rotation.set(Math.PI / 2, Math.PI, 0);
arcoGroup.position.set(0.2, -0.5, -0.3);
armRGroup.add(arcoGroup);
arcoGroup.visible = false;

const adagaGroup = new THREE.Group();
const lamina = new THREE.Mesh(
  new THREE.ConeGeometry(0.06, 0.5, 4).scale(1, 0.1, 1),
  new THREE.MeshStandardMaterial({
    color: 0xeeeeee,
    metalness: 0.9,
    roughness: 0.2,
  })
);
lamina.rotation.x = Math.PI / 2;
lamina.position.z = -0.25;
const guarda = new THREE.Mesh(
  new THREE.BoxGeometry(0.25, 0.04, 0.08),
  new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6 })
);
const cabo = new THREE.Mesh(
  new THREE.CylinderGeometry(0.03, 0.04, 0.25, 8),
  new THREE.MeshStandardMaterial({ color: 0x3e2723 })
);
cabo.rotation.x = Math.PI / 2;
cabo.position.z = 0.15;
const pomo = new THREE.Mesh(
  new THREE.SphereGeometry(0.05, 8, 8),
  new THREE.MeshStandardMaterial({ color: 0xd4af37 })
);
pomo.position.z = 0.3;
adagaGroup.add(lamina, guarda, cabo, pomo);
adagaGroup.position.set(0.13, -0.65, -0.6);
adagaGroup.visible = true;
armRGroup.add(adagaGroup);

// BOSS - REI BÁRBARO (Visual Melhorado)
const enemyGroup = new THREE.Group();

// Corpo (Armadura)
const eCorpo = new THREE.Mesh(
  new THREE.BoxGeometry(1.8, 2.2, 1.2),
  new THREE.MeshStandardMaterial({ color: 0x2a0a0a })
);
eCorpo.position.y = 1.1;

// Cabeça (Capacete)
const eCabeca = new THREE.Mesh(
  new THREE.BoxGeometry(0.9, 0.9, 0.9),
  new THREE.MeshStandardMaterial({ color: 0x555555 })
);
eCabeca.position.y = 2.6;

// Olhos Brilhantes
const eOlhoE = new THREE.Mesh(
  new THREE.BoxGeometry(0.15, 0.1, 0.1),
  new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false })
);
eOlhoE.position.set(-0.2, 2.65, 0.46);
const eOlhoD = eOlhoE.clone();
eOlhoD.position.set(0.2, 2.65, 0.46);

// Chifres
const eChifreE = new THREE.Mesh(
  new THREE.ConeGeometry(0.1, 0.6, 8),
  new THREE.MeshStandardMaterial({ color: 0xdddddd })
);
eChifreE.position.set(-0.5, 3.0, 0);
eChifreE.rotation.z = 0.5;
const eChifreD = eChifreE.clone();
eChifreD.position.set(0.5, 3.0, 0);
eChifreD.rotation.z = -0.5;

// Braços
const eBracoGeo = new THREE.BoxGeometry(0.5, 1.8, 0.5);
const eBracoE = new THREE.Mesh(
  eBracoGeo,
  new THREE.MeshStandardMaterial({ color: 0x3a1a1a })
);
eBracoE.position.set(-1.2, 1.8, 0);
const eBracoD = new THREE.Mesh(
  eBracoGeo,
  new THREE.MeshStandardMaterial({ color: 0x3a1a1a })
);
eBracoD.position.set(1.2, 1.8, 0);

// Machado (No braço direito)
const machadoGroup = new THREE.Group();
const caboMachado = new THREE.Mesh(
  new THREE.CylinderGeometry(0.08, 0.08, 3),
  new THREE.MeshStandardMaterial({ color: 0x4a3c31 })
);
caboMachado.position.y = 0.5;
const laminaMachado = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.0, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 })
);
laminaMachado.position.set(0, 1.5, 0);
machadoGroup.add(caboMachado, laminaMachado);
machadoGroup.position.set(0, -0.8, 0.5);
machadoGroup.rotation.x = Math.PI / 2;
eBracoD.add(machadoGroup);

// Pernas
const ePernaGeo = new THREE.BoxGeometry(0.6, 1.2, 0.6);
const ePernaE = new THREE.Mesh(
  ePernaGeo,
  new THREE.MeshStandardMaterial({ color: 0x1a0505 })
);
ePernaE.position.set(-0.5, 0.6, 0);
const ePernaD = ePernaE.clone();
ePernaD.position.set(0.5, 0.6, 0);

enemyGroup.add(
  eCorpo,
  eCabeca,
  eOlhoE,
  eOlhoD,
  eChifreE,
  eChifreD,
  eBracoE,
  eBracoD,
  ePernaE,
  ePernaD
);
enemyGroup.position.set(0, 0, -650);

// Colar de Ferro (Boss Guardião)
const collar = new THREE.Mesh(
  new THREE.TorusGeometry(0.55, 0.08, 8, 16),
  new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8 })
);
collar.rotation.x = Math.PI / 2;
collar.position.y = 2.2;
enemyGroup.add(collar);

// Luz nos olhos do Boss
const bossEyeLight = new THREE.PointLight(0xff0000, 2, 5);
bossEyeLight.position.set(0, 2.65, 0.6);
enemyGroup.add(bossEyeLight);

enemyGroup.visible = false;
scene.add(enemyGroup);

// Helper para barras de vida
const criarBarraVida = () => {
  const bar = document.createElement("div");
  bar.className = "enemy-floating-bar";
  const fill = document.createElement("div");
  fill.className = "enemy-floating-fill";
  bar.appendChild(fill);
  document.body.appendChild(bar);
  return { bar, fill };
};

const updateEnemyBar = (enemy) => {
  if (!enemy.active || !enemy.bar) return;

  // Só mostra a barra se o inimigo tiver levado dano
  if (enemy.hp >= enemy.maxHp) {
    enemy.bar.style.display = "none";
    return;
  }

  const headPos = enemy.mesh.position
    .clone()
    .add(new THREE.Vector3(0, enemy.heightOffset, 0));
  headPos.project(camera);

  // Verifica se está na frente da câmera (z < 1 e z > -1) e dentro da distância
  if (
    headPos.z < 1 &&
    headPos.z > -1 &&
    player.position.distanceTo(enemy.mesh.position) < 80
  ) {
    enemy.bar.style.display = "block";
    const x = (headPos.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-headPos.y * 0.5 + 0.5) * window.innerHeight;
    enemy.bar.style.left = x + "px";
    enemy.bar.style.top = y + "px";
    enemy.fill.style.width = (enemy.hp / enemy.maxHp) * 100 + "%";
  } else {
    enemy.bar.style.display = "none";
  }
};

// Partes para animação
const bossParts = {
  armL: eBracoE,
  armR: eBracoD,
  legL: ePernaE,
  legR: ePernaD,
};

// MINIONS (Goblins da Floresta)
const criarMinion = (x, y, z) => {
  const g = new THREE.Group();

  // Corpo
  const corpo = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.8, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x2e8b57 })
  );
  corpo.position.y = 0.7;

  // Cabeça
  const cabeca = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x3cb371 })
  );
  cabeca.position.y = 1.3;

  // Olhos
  const olhoGeo = new THREE.BoxGeometry(0.08, 0.08, 0.05);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xffff00, fog: false });
  const olhoE = new THREE.Mesh(olhoGeo, olhoMat);
  olhoE.position.set(-0.1, 1.35, 0.22); // Movido para frente (0.2 -> 0.22)
  const olhoD = new THREE.Mesh(olhoGeo, olhoMat);
  olhoD.position.set(0.1, 1.35, 0.22); // Movido para frente (0.2 -> 0.22)

  // Membros
  const membroGeo = new THREE.BoxGeometry(0.15, 0.6, 0.15);
  const membroMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57 });

  const bracoE = new THREE.Mesh(membroGeo, membroMat);
  bracoE.position.set(-0.4, 0.9, 0);
  const bracoD = new THREE.Mesh(membroGeo, membroMat);
  bracoD.position.set(0.4, 0.9, 0);

  const pernaE = new THREE.Mesh(membroGeo, membroMat);
  pernaE.position.set(-0.2, 0.3, 0);
  const pernaD = new THREE.Mesh(membroGeo, membroMat);
  pernaD.position.set(0.2, 0.3, 0);

  g.add(corpo, cabeca, olhoE, olhoD, bracoE, bracoD, pernaE, pernaD);

  // Luz nos olhos
  const eyeLight = new THREE.PointLight(0xffff00, 1, 4);
  eyeLight.position.set(0, 1.35, 0.4);
  g.add(eyeLight);

  g.scale.set(1.5, 1.5, 1.5);
  g.position.set(x, y, z);
  scene.add(g);

  const { bar, fill } = criarBarraVida();

  return {
    mesh: g,
    hp: 120,
    maxHp: 120,
    heightOffset: 2.5,
    active: true,
    parts: { bracoE, bracoD, pernaE, pernaD },
    bar,
    fill,
  };
};

// Posicionamento dos Goblins (Entre Pista 2 [-110] e Pista 3 [-190])
[
  [-5, 0, -150],
  [5, 0, -155],
  [0, 0, -160],
].forEach((pos) => minions.push(criarMinion(...pos)));

// ATIRADORES (Orcs Caçadores - Entre Pista 4 [-280] e Pista 5 [-360])
const criarAtirador = (x, y, z) => {
  const g = new THREE.Group();

  // Materiais
  const matSkin = new THREE.MeshStandardMaterial({ color: 0x4a5d23 }); // Verde Musgo Escuro
  const matArmor = new THREE.MeshStandardMaterial({ color: 0x1a1a1a }); // Armadura de Couro Negro

  // Corpo Robusto
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.5), matArmor);
  corpo.position.y = 0.9;
  // Cabeça
  const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), matSkin);
  cabeca.position.y = 1.65;

  // Olhos Brilhantes (Novo)
  const olhoGeo = new THREE.BoxGeometry(0.08, 0.05, 0.02);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false }); // Vermelho
  const olhoE = new THREE.Mesh(olhoGeo, olhoMat);
  olhoE.position.set(-0.12, 1.7, 0.28);
  const olhoD = new THREE.Mesh(olhoGeo, olhoMat);
  olhoD.position.set(0.12, 1.7, 0.28);

  // Arco Grande
  const arco = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.4),
    new THREE.MeshBasicMaterial({ color: 0x3b2e25 })
  );
  arco.rotation.z = Math.PI / 2;
  arco.position.set(0.4, 1.3, 0.5);

  g.add(corpo, cabeca, olhoE, olhoD, arco);

  // Luz nos olhos
  const eyeLight = new THREE.PointLight(0xff0000, 1, 4);
  eyeLight.position.set(0, 1.7, 0.4);
  g.add(eyeLight);

  g.scale.set(1.5, 1.5, 1.5);
  g.position.set(x, y, z);
  scene.add(g);

  const { bar, fill } = criarBarraVida();
  return {
    mesh: g,
    hp: 100,
    maxHp: 100,
    heightOffset: 3.0,
    active: true,
    lastShot: 0,
    bar,
    fill,
  };
};
[
  [-15, 0, -320],
  [15, 0, -325],
  [0, 0, -330],
].forEach((pos) => shooters.push(criarAtirador(...pos)));

// LOBOS (Treino de Esquiva - Entre Pista 6 [-440] e Pista 7 [-520])
const criarLobo = (x, y, z) => {
  const g = new THREE.Group();
  const matLobo = new THREE.MeshStandardMaterial({ color: 0x4a4a4a }); // Cinza escuro

  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.0), matLobo);
  corpo.position.y = 0.5;
  const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.5), matLobo);
  cabeca.position.set(0, 0.8, 0.6);

  // Olhos Brilhantes (Novo)
  const olhoGeo = new THREE.BoxGeometry(0.06, 0.06, 0.02);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xff3300, fog: false }); // Laranja avermelhado
  const olhoE = new THREE.Mesh(olhoGeo, olhoMat);
  olhoE.position.set(-0.1, 0.9, 0.9);
  const olhoD = new THREE.Mesh(olhoGeo, olhoMat);
  olhoD.position.set(0.1, 0.9, 0.9);

  const focinho = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2a })
  );
  focinho.position.set(0, 0.7, 0.9);

  const pernaGeo = new THREE.BoxGeometry(0.15, 0.5, 0.15);
  const pFE = new THREE.Mesh(pernaGeo, matLobo);
  pFE.position.set(-0.2, 0.25, 0.35);
  const pFD = new THREE.Mesh(pernaGeo, matLobo);
  pFD.position.set(0.2, 0.25, 0.35);
  const pTE = new THREE.Mesh(pernaGeo, matLobo);
  pTE.position.set(-0.2, 0.25, -0.35);
  const pTD = new THREE.Mesh(pernaGeo, matLobo);
  pTD.position.set(0.2, 0.25, -0.35);

  g.add(corpo, cabeca, focinho, pFE, pFD, pTE, pTD, olhoE, olhoD);

  // Luz nos olhos
  const eyeLight = new THREE.PointLight(0xff3300, 1, 4);
  eyeLight.position.set(0, 0.9, 1.1);
  g.add(eyeLight);

  g.scale.set(1.5, 1.5, 1.5);
  g.position.set(x, y, z);
  scene.add(g);

  const { bar, fill } = criarBarraVida();
  return {
    mesh: g,
    hp: 80,
    maxHp: 80,
    heightOffset: 1.8,
    active: true,
    state: "chase",
    velocity: new THREE.Vector3(),
    parts: { pFE, pFD, pTE, pTD },
    flankDir: Math.random() < 0.5 ? 1 : -1,
    bar,
    fill,
  };
};
[
  [-10, 0, -480],
  [10, 0, -485],
  [0, 0, -490],
].forEach((pos) => wolves.push(criarLobo(...pos)));

// ESPIÕES DE GORLAN (Observadores)
const criarEspiao = (x, y, z) => {
  const g = new THREE.Group();
  // Manto
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 1.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 1.0 })
  );
  body.position.y = 0.9;
  // Capuz
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x050505 })
  );
  hood.position.y = 1.6;

  g.add(body, hood);
  g.position.set(x, y, z);
  scene.add(g);

  return { mesh: g, active: true };
};

// Posicionar Espiões em pontos estratégicos
[
  [15, 0, -90], // Observando o primeiro acampamento
  [-25, 4, -220], // Em cima de uma colina/árvore imaginária
  [35, 0, -400], // Perto dos lobos
].forEach((pos) => spies.push(criarEspiao(...pos)));

const pObjetos = [
  {
    // PISTA 1: O Acampamento Destruído
    pos: [0, 0.1, -40],
    titulo: "Acampamento Destruído",
    desc: "Restos de uma fogueira apagada com terra e pedaços de um manto rasgado.",
    thought:
      "Eles não tiveram tempo de apagar o fogo corretamente. O medo foi mais rápido que o protocolo de ocultação.",
    journal: "Analisei as cinzas: ainda estavam mornas. Quem quer que estivesse aqui, partiu há menos de uma hora. O tecido rasgado é de lã élfica, tingido com as cores da nossa ordem, mas manchado de sangue seco. Não houve luta prolongada, apenas uma fuga desesperada. Eles apagaram o fogo com terra úmida para evitar a fumaça, um erro de novato ou um ato de puro pânico. Os rastros de botas pesadas seguem para o norte, esmagando a vegetação sem cuidado.<br><br><span style='color:#d4af37'>Nota: O som de passos atrai atenção na mata. Mova-se devagar perto de inimigos.</span>",
    create: () => {
      const g = new THREE.Group();
      // Troncos queimados
      const logMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const l1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.6),
        logMat
      );
      l1.rotation.z = Math.PI / 2;
      l1.rotation.y = Math.PI / 4;
      const l2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.6),
        logMat
      );
      l2.rotation.z = Math.PI / 2;
      l2.rotation.y = -Math.PI / 4;
      // Pano rasgado
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.4),
        new THREE.MeshStandardMaterial({
          color: 0x556b2f,
          side: THREE.DoubleSide,
        })
      );
      cloth.rotation.x = -Math.PI / 2;
      cloth.position.set(0.3, 0.02, 0);
      g.add(l1, l2, cloth);
      return g;
    },
  },
  {
    // PISTA 2: Pegadas Tortuosas
    pos: [-35, 0.2, -110],
    titulo: "Pegadas Tortuosas",
    desc: "Marcas de pés pequenos e garras no barro úmido.",
    thought:
      "Goblins. Pequenos, barulhentos e cruéis. Se estão aqui, o bando maior não deve estar longe.",
    journal: "As pegadas são inconfundíveis: três dedos, garras curvas e calcanhar fundo. Goblins batedores da tribo da Montanha de Ferro. Eles não viajam sozinhos; onde há um rastro, há uma emboscada. O padrão das pegadas sugere que estavam correndo em ziguezague, provavelmente perseguindo algo... ou alguém. O barro revirado indica que passaram por aqui recentemente, talvez atraídos pelo cheiro da fogueira.<br><br><span style='color:#d4af37'>Nota: Goblins são ágeis mas frágeis. Ataques rápidos com a adaga podem interromper seus movimentos antes que revidem.</span>",
    create: () => {
      const g = new THREE.Group();
      // Pegadas (Círculos achatados marrons escuros)
      const mat = new THREE.MeshStandardMaterial({ color: 0x211910 });
      const p1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8),
        mat
      );
      p1.position.set(0, 0, 0);
      const p2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8),
        mat
      );
      p2.position.set(0.3, 0, 0.4);
      const p3 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8),
        mat
      );
      p3.position.set(-0.2, 0, 0.8);
      g.add(p1, p2, p3);
      return g;
    },
  },
  {
    // PISTA 3: O Arco do Mentor
    pos: [40, 0.5, -190],
    titulo: "O Arco do Mentor",
    desc: "Um arco longo de madeira de teixo, caído sob uma raiz.",
    thought:
      "Este arco... pertencia ao Halt. Ele nunca o deixaria para trás voluntariamente. A floresta acaba de ficar muito mais perigosa.",
    journal: "Reconheci a madeira de teixo envernizada assim que a vi. É o arco do Mestre Beron (Halt). A corda está intacta, mas há um arranhão profundo na empunhadura, como se tivesse sido arrancado de suas mãos à força. Encontrá-lo aqui, abandonado sob uma raiz como lixo, confirma meus piores medos. Um Ranger nunca abandona sua arma principal. Ele foi levado, e quem o levou não teme nossa retaliação.<br><br><span style='color:#d4af37'>Nota: Tiros na cabeça causam dano crítico massivo. A precisão é vital para economizar flechas.</span>",
    create: () => {
      const g = new THREE.Group();
      // Arco caído
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.6, 0, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.6, 0, 0)
      );
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 8, 0.03, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x5c4033 })
      );
      g.add(tube);
      return g;
    },
  },
  {
    // PISTA 4: Mapa em Couro
    pos: [-45, 0.5, -280],
    titulo: "Mapa em Couro",
    desc: "Um pedaço de couro com um desenho rudimentar de oito círculos ao redor de uma luz.",
    thought:
      "O Círculo de Pedras. É para lá que todos os rastros levam. Algo está sendo invocado no coração da floresta.",
    journal: "O couro é de pele humana, curtido de forma grosseira. O desenho, feito com carvão e sangue, mostra o Círculo de Pedras Ancestrais no coração da floresta. Oito monólitos cercando uma luz central. Há anotações em uma língua gutural que não consigo ler, mas a intenção é clara: é um mapa de convergência. Todas as patrulhas inimigas estão sendo direcionadas para lá. O que quer que estejam planejando, vai acontecer no centro daquele círculo.<br><br><span style='color:#d4af37'>Nota: O caminho à frente está vigiado. Use as árvores como cobertura para evitar flechas de longa distância.</span>",
    create: () => {
      const g = new THREE.Group();
      const map = new THREE.Mesh(
        new THREE.PlaneGeometry(0.6, 0.4),
        new THREE.MeshStandardMaterial({
          color: 0x8b4513,
          side: THREE.DoubleSide,
        })
      );
      map.rotation.x = -Math.PI / 2;
      map.rotation.z = 0.2;
      g.add(map);
      return g;
    },
  },
  {
    // PISTA 5: A Flecha Negra
    pos: [30, 1.5, -360],
    titulo: "A Flecha Negra",
    desc: "Uma flecha de penas escuras cravada profundamente em um tronco.",
    thought:
      "Orcs. Eles estão atirando para matar, não para caçar. Preciso usar as árvores como escudo.",
    journal: "A haste é de madeira negra, pesada e oleosa. As penas são de corvo. Esta não é uma flecha comum; é munição de guerra dos Orcs de Elite de Gorlan. Ela penetrou quase dez centímetros em um carvalho centenário. Se atingisse um homem, atravessaria cota de malha e osso sem desacelerar. A presença de arqueiros desse calibre significa que não estamos lidando com um bando desorganizado, mas com uma força militar avançada.<br><br><span style='color:#d4af37'>Nota: As Flechas Negras causam dano superior e perfuram armaduras. Guarde-as para alvos resistentes como o Boss.</span>",
    create: () => {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.8),
        new THREE.MeshStandardMaterial({ color: 0x111111 })
      );
      shaft.rotation.z = Math.PI / 2;
      const feather = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.02, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x000000 })
      );
      feather.position.x = 0.4;
      g.add(shaft, feather);
      return g;
    },
  },
  {
    // PISTA 6: Ossos de Lobo
    pos: [0, 0.2, -440],
    titulo: "Ossos de Lobo",
    desc: "Carcaças de lobos com marcas de mordidas que nenhum animal comum faria.",
    thought:
      "O 'Gritador' não tolera concorrência. Ele está limpando a floresta... restamos apenas eu e ele.",
    journal: "Estes lobos não morreram de causas naturais. Foram estraçalhados. As marcas de mordida nos ossos são grandes demais para qualquer predador nativo desta floresta. O 'Gritador', o Guardião do Selo, não tolera concorrência em seu território. Ele está sistematicamente eliminando qualquer outra criatura que possa ameaçar seu domínio ou roubar sua caça. A floresta está ficando silenciosa porque ele está comendo tudo o que faz barulho.<br><br><span style='color:#d4af37'>Nota: Lobos corrompidos atacam em bando e tentam flanquear. Esquivar para os lados quebra a formação deles.</span>",
    create: () => {
      const g = new THREE.Group();
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xdddddd });
      const rib1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.02, 4, 6, Math.PI),
        boneMat
      );
      rib1.rotation.x = -Math.PI / 2;
      const rib2 = rib1.clone();
      rib2.position.z = 0.15;
      g.add(rib1, rib2);
      return g;
    },
  },
  {
    // PISTA 7: O Capuz de Camuflagem
    pos: [-25, 0.5, -520],
    titulo: "Capuz de Camuflagem",
    desc: "Um capuz que parece pulsar entre o cinza e o verde.",
    thought:
      "Com este capuz, eu me torno a floresta. Agora sou eu quem dita as regras do jogo.",
    journal: "Encontrei-o preso em um espinheiro, vibrando com uma magia residual. É um Manto das Sombras, tecido pelos antigos tecelões de Araluen. As fibras mudam de cor conforme a luz, mesclando-se perfeitamente com a folhagem. Ao vesti-lo, sinto minha silhueta se dissolver. Não é apenas camuflagem visual; ele abafa o som e o cheiro. Com isso, deixo de ser a presa e me torno o predador fantasma.<br><br><span style='color:#d4af37'>Nota: Ficar imóvel ativa a invisibilidade. Use isso para planejar ataques surpresa (Backstab) com dano crítico garantido.</span>",
    create: () => {
      const g = new THREE.Group();
      const cape = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1.5, 4, 4),
        new THREE.MeshStandardMaterial({
          color: 0x225522,
          side: THREE.DoubleSide,
        })
      );
      cape.rotation.x = -Math.PI / 2;
      const pos = cape.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.random() * 0.2); // Distorção
      cape.geometry.computeVertexNormals();
      g.add(cape);
      return g;
    },
  },
  {
    // PISTA 8: O Selo Quebrado
    pos: [0, 2.2, -600],
    titulo: "O Selo Quebrado",
    desc: "Um pedestal com o selo quebrado de Araluen. Há marcas de ferramentas de ferreiro nas pedras, não marcas de garras.",
    thought: "Isso não foi um acidente da natureza. Alguém forçou a abertura deste selo. Alguém que conhece a nossa magia. Beron não sumiu... ele foi caçado por um dos nossos.",
    journal: "O pedestal central está rachado ao meio. Não por força bruta ou erosão, mas por cinzéis de precisão e magia profana. As runas de proteção foram invertidas, transformando a prisão em um portal. Alguém sabia exatamente onde golpear a pedra para quebrar o selo de Araluen. Isso confirma a traição. O Guardião não escapou; ele foi solto para guardar este local e impedir que qualquer um descobrisse a verdade sobre o destino de Beron.<br><br><span style='color:#d4af37'>Nota: O Guardião é brutal, mas lento. Ele fica vulnerável por alguns segundos após seus ataques pesados de salto. Espere a abertura.</span>",
    create: () => {
      const g = new THREE.Group();
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.5),
        new THREE.MeshStandardMaterial({ color: 0x800080, emissive: 0x400040 })
      );
      g.add(crystal);
      return g;
    },
  },
].map((p, index) => {
  const mesh = p.create();
  mesh.position.set(...p.pos);
  scene.add(mesh);
  const luz = new THREE.PointLight(0xffff00, 20, 15);
  luz.position.copy(mesh.position).add(new THREE.Vector3(0, 1, 0));
  scene.add(luz);
  // Beacon (Feixe de luz vertical para visibilidade)
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.5, 60, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffff00,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beacon.position.copy(mesh.position).add(new THREE.Vector3(0, 30, 0));
  scene.add(beacon);

  // Dot do Minimapa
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
    data: p, // Guarda referência aos dados de texto
    achada: false,
    revealed: index === 0, // Apenas a primeira pista começa revelada
    originalY: p.pos[1],
    dot,
  };
});

// --- COVIL DO BOSS (CENÁRIO ÉPICO) ---
const criarCovilBoss = (x, z) => {
  const g = new THREE.Group();

  // Chão da Clareira (Cinza Azulado Escuro)
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(35, 64),
    new THREE.MeshStandardMaterial({
      color: 0x1c2526,
      roughness: 0.9,
      side: THREE.DoubleSide,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.05; // Levemente acima do chão padrão
  g.add(floor);

  // Pedras Ancestrais com Runas (Brilho Ciano)
  const stoneGeo = new THREE.DodecahedronGeometry(1, 0);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x222222,
    roughness: 0.6,
    emissive: 0x00ffff,
    emissiveIntensity: 0.4,
  });

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const r = 22; // Raio do círculo de pedras
    const stone = new THREE.Mesh(stoneGeo, stoneMat);

    // Posicionamento e Escala Aleatória
    stone.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    stone.scale.set(
      2 + Math.random(),
      5 + Math.random() * 3,
      2 + Math.random()
    );
    stone.position.y = stone.scale.y / 2; // Ajusta altura baseada na escala
    stone.rotation.set(
      (Math.random() - 0.5) * 0.5,
      Math.random() * Math.PI,
      (Math.random() - 0.5) * 0.5
    );
    g.add(stone);

    // Luz pontual em cada pedra para atmosfera
    const light = new THREE.PointLight(0x00ffff, 0.6, 15);
    light.position.copy(stone.position).add(new THREE.Vector3(0, 2, 0));
    g.add(light);
  }

  // Altar Central (Estátua Quebrada)
  const altarBase = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 5, 1.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x111111 })
  );
  altarBase.position.y = 0.6;

  const altarTop = new THREE.Mesh(
    new THREE.BoxGeometry(3, 0.5, 3),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0a })
  );
  altarTop.position.y = 1.45;

  g.add(altarBase, altarTop);

  g.position.set(x, 0, z);
  scene.add(g);
  return g;
};

// Gera o Covil na posição da última pista (-600)
bossLairGroup = criarCovilBoss(0, -600);
bossLairGroup.visible = false; // Começa oculto

// Dot do Boss no Minimapa
const bossDot = document.createElement("div");
bossDot.className = "minimap-dot";
bossDot.style.backgroundColor = "#ff0000";
bossDot.style.width = "8px";
bossDot.style.height = "8px";
bossDot.style.display = "none";
document.getElementById("minimap").appendChild(bossDot);

// Poções de Stamina
const potionGeo = new THREE.CylinderGeometry(0.15, 0.2, 0.5, 8);
const potionMat = new THREE.MeshStandardMaterial({
  color: 0x00ffff,
  emissive: 0x0088ff,
  emissiveIntensity: 1.5,
});
[
  [10, 0.5, -40],
  [-15, 0.5, -80],
  [20, 0.5, -120],
  [-5, 0.5, -20],
  [0, 0.5, -140],
  [25, 0.5, -60],
  [-25, 0.5, -100],
].forEach((pos) => {
  const mesh = new THREE.Mesh(potionGeo, potionMat);
  mesh.position.set(...pos);
  scene.add(mesh);
  mesh.visible = false; // Começa invisível
  const light = new THREE.PointLight(0x00ffff, 5, 8);
  light.position.copy(mesh.position);
  scene.add(light);
  light.visible = false; // Luz invisível

  const dot = document.createElement("div");
  dot.className = "minimap-dot";
  dot.style.backgroundColor = "#00ffff";
  dot.style.width = "4px";
  dot.style.height = "4px";
  dot.style.display = "none"; // Ponto no mapa invisível
  document.getElementById("minimap").appendChild(dot);
  potions.push({ mesh, light, dot, originalY: pos[1], collected: false });
});

// Efeito de Cinzas no Menu
let ashInterval;
const startAshEffect = () => {
  const menu = document.getElementById("menu-inicial");
  ashInterval = setInterval(() => {
    const ash = document.createElement("div");
    ash.className = "ash";
    ash.style.left = Math.random() * 100 + "%";
    const size = Math.random() * 3 + 2;
    ash.style.width = size + "px";
    ash.style.height = size + "px";
    ash.style.animationDuration = Math.random() * 5 + 5 + "s"; // 5 a 10 segundos (lento)
    menu.appendChild(ash);
    setTimeout(() => {
      ash.remove();
    }, 10000);
  }, 150);
};
startAshEffect();

// --- INICIALIZAÇÃO DE PROGRESSÃO (OCULTAR CONTEÚDO FUTURO) ---
// Oculta pistas futuras
pObjetos.forEach((p) => {
  if (!p.revealed) {
    p.mesh.visible = false;
    p.luz.visible = false;
    p.beacon.visible = false;
    p.dot.style.display = "none";
  }
});
// Desativa monstros inicialmente (serão ativados por pistas)
minions.forEach((m) => {
  m.active = false;
  m.mesh.visible = false;
});
shooters.forEach((s) => {
  s.active = false;
  s.mesh.visible = false;
});
wolves.forEach((w) => {
  w.active = false;
  w.mesh.visible = false;
});

window.mostrarSinopse = () => {
  if (musicCtx.state === "suspended") musicCtx.resume();
  document.getElementById("tela-titulo").style.display = "none";
  const sinopse = document.getElementById("tela-sinopse");
  sinopse.style.display = "flex";
  sinopse.innerHTML = `
    <div style="max-width: 800px; text-align: center; padding: 40px; background: rgba(10, 15, 10, 0.9); border: 2px solid #2d3d2d; border-radius: 4px; box-shadow: 0 0 50px rgba(0,0,0,0.8);">
        <h1 class="fade-in-seq" style="color: #d4af37; margin-bottom: 25px; font-size: 42px; text-shadow: 0 0 10px rgba(0,0,0,0.8); letter-spacing: 2px; animation-delay: 0.2s;">O Posto de Fronteira 4</h1>
        <p class="fade-in-seq" style="font-size: 21px; line-height: 1.6; margin-bottom: 20px; color: #e0e0e0; text-shadow: 1px 1px 2px #000; animation-delay: 1.5s;">"O Reino de Araluen sempre confiou nos Rangers para serem os olhos que não dormem. Mas, no Posto de Fronteira 4, os olhos se fecharam."</p>
        <p class="fade-in-seq" style="font-size: 21px; line-height: 1.6; margin-bottom: 20px; color: #e0e0e0; text-shadow: 1px 1px 2px #000; animation-delay: 5.5s;">"Meu mestre, o homem que me ensinou a ler o vento e a respeitar o silêncio, desapareceu na neblina há três dias. A Ordem diz que ele falhou. Eu digo que ele foi levado."</p>
        <p class="fade-in-seq" style="font-size: 21px; line-height: 1.6; margin-bottom: 20px; color: #e0e0e0; text-shadow: 1px 1px 2px #000; animation-delay: 10.5s;">"Fui enviado não para resgatá-lo, mas para 'limpar os destroços'. Uma missão de descarte para um aprendiz que carrega o peso de um erro passado. Minhas flechas acabaram na travessia do rio. Meu arco se partiu no combate contra os batedores."</p>
        <p class="fade-in-seq" style="font-size: 21px; line-height: 1.5; margin-bottom: 40px; color: #d4af37; font-style: italic; text-shadow: 0 0 8px rgba(0,0,0,1); animation-delay: 16.5s;">"Resta apenas o aço frio desta adaga... e a promessa de que, desta vez, eu não vou hesitar."</p>
        <button class="btn btn-start fade-in-seq" onclick="mostrarInstrucoes()" style="animation-delay: 19.0s;">CONTINUAR</button>
    </div>
  `;
};

window.mostrarInstrucoes = () => {
  document.getElementById("tela-sinopse").style.display = "none";
  document.getElementById("tela-instrucoes").style.display = "flex";

  // Fundo translúcido para ver o mapa girando
  const menu = document.getElementById("menu-inicial");
  menu.style.background = "rgba(0, 0, 0, 0.8)";
  menu.style.border = "none";
};

window.iniciarJogoReal = () => {
  clearInterval(ashInterval); // Para as cinzas
  window.jogoIniciado = true;
  introAnimation = true;
  scene.background = new THREE.Color(0x010301); // Volta para escuro
  scene.fog.color = new THREE.Color(0x010301);
  camera.position.set(0, 80, 0); // Começa no céu
  if (musicCtx.state === "suspended") musicCtx.resume(); // Garante que o áudio ligue
  tocarMusica("jogo");

  // Fade out do menu
  const menu = document.getElementById("menu-inicial");
  menu.style.opacity = "0";
  menu.style.pointerEvents = "none";
  setTimeout(() => {
    menu.style.display = "none";
  }, 1500);

  document.getElementById("interface").style.display = "block";
  document.getElementById("legenda").style.display = "block";
  document.body.requestPointerLock();

  // Frase mental do protagonista
  setTimeout(() => {
    const leg = document.getElementById("legenda");
    leg.innerText = '"O cheiro de madeira queimada e ferro velho... o mestre esteve aqui."';
    leg.style.fontStyle = "italic";
    leg.style.color = "#eee8aa";
    tocarSom("vento_suave");
    setTimeout(() => {
      leg.innerText = '"Se eu encontrar as pistas certas, talvez descubra por que ele me deixou vivo."';
      tocarSom("vento_suave");
      setTimeout(() => {
        leg.innerText = "";
        leg.style.fontStyle = "normal";
        leg.style.color = "#f0e68c";
      }, 5000);
    }, 5000);
  }, 2500);
};

// FUNÇÃO PARA EXIBIR PISTA (MODAL)
let currentClueIndex = -1;
function mostrarPista(pista, index) {
  lendoPista = true;
  currentClueIndex = index;
  document.exitPointerLock();

  const modal = document.getElementById("clue-modal");
  const title = document.getElementById("clue-title");
  const desc = document.getElementById("clue-desc");
  const thought = document.getElementById("clue-thought");

  title.innerText = pista.data.titulo;
  desc.innerText = pista.data.desc;
  thought.innerText = pista.data.thought;
  thought.style.opacity = "0";

  modal.style.display = "flex";
  // Pequeno delay para transição CSS
  setTimeout(() => {
    modal.style.opacity = "1";
  }, 10);

  tocarSom("pergaminho");

  // Revela pensamento após 1.5s
  setTimeout(() => {
    if (lendoPista) {
      thought.style.opacity = "1";
      tocarSom("vento_suave");
    }
  }, 600);
}

function fecharPista() {
  const modal = document.getElementById("clue-modal");
  modal.style.opacity = "0";
  setTimeout(() => {
    modal.style.display = "none";
  }, 500);

  lendoPista = false;
  document.body.requestPointerLock();

  // --- LÓGICA DE DESBLOQUEIO (Ao fechar a pista) ---
  // ATO I: Arco do Mentor (Pista 3 -> Index 2)
  if (currentClueIndex === 2) {
    arcoDesbloqueado = true;
    const msg = document.getElementById("skill-unlock");
    msg.querySelector("h1").innerText = "ARCO DO MENTOR";
    msg.querySelector("p").innerText =
      "Arco Desbloqueado. Use [Q] para equipar.";
    msg.style.display = "block";
    tocarSom("powerup");
    setTimeout(() => {
      msg.style.display = "none";
    }, 5000);

    atualizarHUDMunicao();
  }

  // ATO II: Flechas Negras (Pista 5 -> Index 4)
  if (currentClueIndex === 4) {
    ammoBlack = 10; // Ganha 10 flechas negras
    arrowType = "black"; // Equipa automaticamente
    const msg = document.getElementById("skill-unlock");
    msg.querySelector("h1").innerText = "FLECHAS NEGRAS";
    msg.querySelector("p").innerText =
      "Munição Especial. Use [R] para alternar.";
    msg.style.display = "block";
    tocarSom("powerup");
    setTimeout(() => {
      msg.style.display = "none";
    }, 5000);
    atualizarHUDMunicao();
  }

  // ATO III: Manto (Pista 7 -> Index 6)
  if (currentClueIndex === 6) {
    cloakUnlocked = true;
    const msg = document.getElementById("skill-unlock");
    msg.querySelector("h1").innerText = "MANTO DAS SOMBRAS";
    msg.querySelector("p").innerText =
      "Camuflagem Desbloqueada. Fique imóvel para usar.";
    msg.style.display = "block";
    tocarSom("powerup");
    setTimeout(() => {
      msg.style.display = "none";
    }, 5000);

    // Revela as Ruínas do Boss (Covil)
    if (bossLairGroup) bossLairGroup.visible = true;
  }

  // Se for a última pista, inicia Boss
  if (bossSequencePending) {
    iniciarBossSequence();
  }
}

function iniciarBossSequence() {
  bossSequencePending = false;
  // 1. O Silêncio
  if (musicCtx.state === "running") {
    musicGain.gain.cancelScheduledValues(musicCtx.currentTime);
    musicGain.gain.setValueAtTime(0, musicCtx.currentTime);
  }
  // 2. O Clarão
  const flash = document.getElementById("flash-overlay");
  flash.style.transition = "opacity 0.05s";
  flash.style.opacity = "1";
  // 3. Recomposição
  for (let i = 0; i < 80; i++) {
    if (graphicsQuality === "low" && i % 3 !== 0) continue; // Reduz partículas em Low
    const isStone = Math.random() > 0.5;
    const p = new THREE.Mesh(
      particleGeoms.large,
      new THREE.MeshBasicMaterial({
        color: isStone ? 0x555555 : 0x1a2b1a,
        transparent: true,
      })
    );
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 6 + Math.random() * 6;
    const startPos = enemyGroup.position
      .clone()
      .add(
        new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta) + 3,
          r * Math.cos(phi)
        )
      );
    p.position.copy(startPos);
    scene.add(p);
    const target = enemyGroup.position
      .clone()
      .add(new THREE.Vector3(0, 2.5, 0));
    const vel = new THREE.Vector3()
      .subVectors(target, startPos)
      .multiplyScalar(0.015);
    particles.push({ mesh: p, vel: vel, life: 2.5 });
  }
  setTimeout(() => {
    bossAtivo = true;
    enemyGroup.visible = true;
    bossDot.style.display = "block";
    potions.forEach((p) => {
      p.mesh.visible = true;
      p.light.visible = true;
      p.dot.style.display = "block";
    });
    document.getElementById("legenda").innerText =
      "O GUARDIÃO DO SELO DESPERTOU!";
    document.getElementById("inimigo-vida-barra").style.display = "block";
    tocarMusica("boss");
    tocarSom("rugido");
    screenShake = 2.0;
    flash.style.transition = "opacity 2.0s ease-in";
    flash.style.opacity = "0";
    trees.forEach((t) => {
      const dist = t.group.position.distanceTo(enemyGroup.position);
      if (dist < 60) {
        const dir = new THREE.Vector3()
          .subVectors(t.group.position, enemyGroup.position)
          .normalize();
        t.velocity.copy(dir).multiplyScalar((60 - dist) * 0.05);
      }
    });
  }, 1500);
}

function aplicarDano(qtd, shake = 0, attacker = null) {
  // --- PARRY (BLOQUEIO PERFEITO) ---
  if (bloqueando && armaAtual === "adaga" && Date.now() < parryWindow) {
    tocarSom("parry");
    // Efeito Visual de Parry (Explosão de faíscas brancas)
    const count = graphicsQuality === "low" ? 5 : 15;
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(
        particleGeoms.small,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })
      );
      const offset = new THREE.Vector3(
        Math.random() - 0.5,
        1.3 + (Math.random() - 0.5),
        -0.8
      ).applyQuaternion(player.quaternion);
      spark.position.copy(player.position).add(offset);
      scene.add(spark);
      particles.push({
        mesh: spark,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5
        ),
        life: 0.4,
      });
    }

    // Atordoar Inimigo
    if (attacker) {
      if (attacker === "boss") {
        bossStunnedUntil = Date.now() + 2000; // Boss atordoado por 2s
        enemyGroup.position.addScaledVector(
          new THREE.Vector3(0, 0, 1).applyQuaternion(player.quaternion),
          2
        ); // Recuo
      } else if (typeof attacker === "object") {
        attacker.stunnedUntil = Date.now() + 2000; // Minion/Lobo atordoado
        attacker.mesh.position.addScaledVector(
          new THREE.Vector3(0, 0, 1).applyQuaternion(player.quaternion),
          1.5
        );
      }
    }
    return; // Nega todo o dano
  }

  // Bloqueio Normal
  if (bloqueando && armaAtual === "adaga") {
    qtd *= 0.3; // Reduz 70% do dano
    shake *= 0.5; // Reduz impacto visual
    tocarSom("impacto"); // Som de bloqueio

    // --- EFEITO DE FAÍSCA (BLOQUEIO) ---
    const count = graphicsQuality === "low" ? 3 : 8;
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(
        particleGeoms.small,
        new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true })
      );
      // Gera na frente do jogador (onde estaria a adaga)
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        1.3 + (Math.random() - 0.5) * 0.3,
        -0.8
      ).applyQuaternion(player.quaternion);
      spark.position.copy(player.position).add(offset);
      scene.add(spark);
      // Espalha em direções aleatórias
      particles.push({
        mesh: spark,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.2
        ),
        life: 0.5,
      });
    }
  }
  vida -= qtd;
  document.getElementById("vida-cheia").style.width = vida + "%";
  if (shake > 0) screenShake = shake;
}

function esquivar() {
  if (
    cooldownEsquiva ||
    esquivando ||
    !jogoAtivo ||
    stamina < 30 ||
    lendoPista ||
    introAnimation
  )
    return;

  // Determinar direção baseada nas teclas (WASD)
  let dx = 0,
    dz = 0;
  if (keys[keyMap.forward]) dz -= 1;
  if (keys[keyMap.backward]) dz += 1;
  if (keys[keyMap.left]) dx -= 1;
  if (keys[keyMap.right]) dx += 1;

  // Se nenhuma tecla, recua (trás)
  if (dx === 0 && dz === 0) dz = 1;

  dodgeVec.set(dx, 0, dz).normalize();

  esquivando = true;
  cooldownEsquiva = true;
  stamina -= 30;
  tocarSom("esquiva");
  player.scale.y = 0.6;
  setTimeout(() => {
    esquivando = false;
    player.scale.y = 1.0;
  }, 250);
  setTimeout(() => (cooldownEsquiva = false), 700);
}

function atualizarHUDMunicao() {
  if (armaAtual !== "arco") {
    document.getElementById("ammo-display").innerText = "ADAGA (Infinito)";
    document.getElementById("ammo-display").style.color = "#fff";
    return;
  }
  if (arrowType === "normal") {
    document.getElementById(
      "ammo-display"
    ).innerText = `Flechas: ${ammoNormal}`;
    document.getElementById("ammo-display").style.color = "#ffd700";
  } else {
    document.getElementById(
      "ammo-display"
    ).innerText = `Flechas Negras: ${ammoBlack}/10`;
    document.getElementById("ammo-display").style.color = "#a020f0"; // Roxo
  }
  document.getElementById("ammo-display").classList.remove("alerta-munição");
}

function trocarArma() {
  if (!arcoDesbloqueado) return;
  isChargingBow = false;
  if (armaAtual === "arco") {
    armaAtual = "adaga";
    arcoGroup.visible = false;
    adagaGroup.visible = true;
    document.getElementById("crosshair").style.display = "none";
  } else {
    armaAtual = "arco";
    arcoGroup.visible = true;
    adagaGroup.visible = false;
    document.getElementById("crosshair").style.display = "block";
  }
  podeAtirar = true; // Reset para evitar travamento
  atualizarHUDMunicao();
}

window.respawn = () => {
  vida = 100;
  stamina = 100;
  numHealthPotions = 3;
  numEnergyPotions = 3;
  bossSummoned = false;
  if (document.getElementById("hp-pot-count"))
    document.getElementById("hp-pot-count").innerText = numHealthPotions;
  if (document.getElementById("stamina-pot-count"))
    document.getElementById("stamina-pot-count").innerText = numEnergyPotions;

  // Restaurar recursos (Flechas)
  ammoNormal = 20;
  // Se já desbloqueou flechas negras (Pista 5 -> Index 4), recarrega
  if (typeof pObjetos !== "undefined" && pObjetos[4] && pObjetos[4].achada) {
    ammoBlack = 10;
  }
  atualizarHUDMunicao();

  document.getElementById("vida-cheia").style.width = "100%";
  document.getElementById("stamina-cheia").style.width = "100%";

  player.position.copy(lastCheckpointPos);
  player.rotation.set(0, 0, 0);

  // Efeito de Alma Retornando (Partículas Convergentes)
  tocarSom("pista"); // Som místico para acompanhar
  const count = graphicsQuality === "low" ? 20 : 60;
  for (let i = 0; i < count; i++) {
    const pm = new THREE.Mesh(
      particleGeoms.medium,
      new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true })
    );

    // Espalha em uma esfera ao redor do checkpoint (Raio 4 a 6 metros)
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 4 + Math.random() * 2;

    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta) + 1.5; // +1.5 para centralizar na altura do peito
    const z = r * Math.cos(phi);

    pm.position.copy(lastCheckpointPos).add(new THREE.Vector3(x, y, z));
    scene.add(pm);

    // Velocidade negativa (atração) para chegar ao centro em ~40 frames
    const target = lastCheckpointPos.clone().add(new THREE.Vector3(0, 1.5, 0));
    const vel = new THREE.Vector3()
      .subVectors(target, pm.position)
      .multiplyScalar(0.025); // 1/40 = 0.025

    particles.push({ mesh: pm, vel: vel, life: 1.0 });
  }

  // Reset Boss if active
  if (bossAtivo) {
    inimigoVida = maxInimigoVida;
    document.getElementById("inimigo-vida-cheia").style.width = "100%";
    enemyGroup.position.set(0, 0, -650);
    bossState = "chase";

    // Respawn Potions
    potions.forEach((p) => {
      p.collected = false;
      scene.add(p.mesh);
      scene.add(p.light);
      p.mesh.visible = true;
      p.light.visible = true;
      p.dot.style.display = "block";
    });
  }

  // Clear projectiles
  flechas.forEach((f) => scene.remove(f.mesh));
  flechas.length = 0;

  document.getElementById("game-over").style.visibility = "hidden";
  document.getElementById("game-over").style.opacity = "0";
  jogoAtivo = true;
  document.body.requestPointerLock();

  if (bossAtivo) tocarMusica("boss");
  else tocarMusica("jogo");
};

function triggerCheckpoint() {
  lastCheckpointPos.copy(player.position);
  lastCheckpointPos.y = 0.3;
}

document.addEventListener("keydown", (e) => {
  // Lógica de Rebind
  if (acaoSendoConfigurada) {
    e.preventDefault();
    keyMap[acaoSendoConfigurada] = e.code;
    acaoSendoConfigurada = null;
    gerarListaTeclas();
    return;
  }

  if (e.code === "Escape") {
    if (journalOpen) {
      journalOpen = false;
      document.getElementById("journal-ui").style.display = "none";
      document.body.requestPointerLock();
    }
  }

  // Esquiva (Duplo Shift)
  if (e.code === keyMap.sprint && !e.repeat) {
    const now = Date.now();
    if (now - lastShiftTime < 300) {
      esquivar();
      lastShiftTime = 0;
    } else {
      lastShiftTime = now;
    }
  }

  keys[e.code] = true;
  if (e.code === keyMap.jump) {
    if (lendoPista) {
      fecharPista();
      return;
    }
    if (
      player.position.y <= 0.35 &&
      !lendoPista &&
      jogoAtivo &&
      !introAnimation
    ) {
      velocityY = 0.4;
    }
  }
  if (e.code === keyMap.swap) trocarArma();
  if (e.code === keyMap.reload && armaAtual === "arco") {
    if (arrowType === "normal" && ammoBlack > 0) arrowType = "black";
    else arrowType = "normal";
    tocarSom("swoosh");
    atualizarHUDMunicao();
  }

  if (e.code === keyMap.journal && window.jogoIniciado && vida > 0) {
    journalOpen = !journalOpen;
    const ui = document.getElementById("journal-ui");
    if (journalOpen) {
      ui.style.display = "block";
      document.exitPointerLock();
    } else {
      ui.style.display = "none";
      document.body.requestPointerLock();
    }
  }

  if (e.code === keyMap.useHealthPotion) {
    if (numHealthPotions > 0 && vida < 100) {
      numHealthPotions--;
      vida = Math.min(100, vida + 50);
      tocarSom("powerup");
      document.getElementById("vida-cheia").style.width = vida + "%";
      document.getElementById("hp-pot-count").innerText = numHealthPotions;
    }
  }

  if (e.code === keyMap.useStaminaPotion) {
    if (numEnergyPotions > 0 && stamina < 100) {
      numEnergyPotions--;
      stamina = Math.min(100, stamina + 50);
      tocarSom("powerup");
      document.getElementById("stamina-cheia").style.width = stamina + "%";
      document.getElementById("stamina-pot-count").innerText = numEnergyPotions;
    }
  }
});
document.addEventListener("keyup", (e) => (keys[e.code] = false));
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement && jogoAtivo) {
    const sens = mirando ? mouseSensitivity * 0.4 : mouseSensitivity; // Sensibilidade menor ao mirar
    targetRotationY -= e.movementX * sens;
    targetCameraPitch -= e.movementY * sens;
    targetCameraPitch = Math.max(-1.2, Math.min(1.2, targetCameraPitch)); // Limita o ângulo vertical
  }
});
document.addEventListener("contextmenu", (e) => e.preventDefault()); // Previne menu ao bloquear
document.addEventListener("mouseup", () => {
  bloqueando = false;
  mirando = false;

  if (isChargingBow) {
    isChargingBow = false;

    let municaoAtual = arrowType === "normal" ? ammoNormal : ammoBlack;
    if (municaoAtual <= 0) return;

    podeAtirar = false;
    if (arrowType === "normal") ammoNormal--;
    else ammoBlack--;

    stamina -= 10; // Custo do tiro
    tocarSom("tiro");

    // Cálculo do Carregamento (Máximo 1 segundo)
    const chargeDuration = Date.now() - chargeStartTime;
    const chargeRatio = Math.min(chargeDuration / 1000, 1.0); // 0.0 a 1.0

    // Efeito de Recuo (Aumenta com a carga)
    recoilPitch = 1.5 + chargeRatio * 1.0;
    recoilZ = 0.8 + chargeRatio * 0.5;

    atualizarHUDMunicao();

    const corFlecha = arrowType === "normal" ? 0xffff00 : 0x800080;
    let danoFlecha = arrowType === "normal" ? 15 : 40;

    // Bônus de Dano (Até +100% de dano)
    danoFlecha = Math.floor(danoFlecha * (1 + chargeRatio));

    const f = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.6),
      new THREE.MeshBasicMaterial({ color: corFlecha })
    );

    const spawnPos = player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const rightOffset = new THREE.Vector3(0.5, 0, 0).applyQuaternion(
      player.quaternion
    );
    spawnPos.add(rightOffset);
    f.position.copy(spawnPos);

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const targetPos = camera.position.clone().add(camDir.multiplyScalar(100));
    const arrowDir = new THREE.Vector3()
      .subVectors(targetPos, spawnPos)
      .normalize();

    f.lookAt(targetPos);
    scene.add(f);

    // Bônus de Velocidade (Até +80% de velocidade)
    const speedMult = 1.3 * (1 + chargeRatio * 0.8);

    flechas.push({
      mesh: f,
      vel: arrowDir.multiplyScalar(speedMult),
      damage: danoFlecha,
    });

    if ((arrowType === "normal" ? ammoNormal : ammoBlack) === 0) {
      document.getElementById("ammo-display").classList.add("alerta-munição");
      document.getElementById("ammo-display").innerText = "SEM FLECHAS!";
    }
    setTimeout(() => {
      podeAtirar = true;
    }, tempoRecargaArco);
  }
});

document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === document.body) {
    paused = false;
    document.getElementById("menu-pausa").style.display = "none";
  } else {
    // Se saiu do pointer lock e o jogo está rodando (e não é game over, nem diário)
    if (window.jogoIniciado && jogoAtivo && !journalOpen && !configReturnTo) {
      paused = true;
      document.getElementById("menu-pausa").style.display = "flex";
      keys = {}; // Limpa teclas pressionadas para evitar movimento fantasma
      isChargingBow = false;
    }
  }
});

document.addEventListener("mousedown", (e) => {
  if (!document.pointerLockElement || !jogoAtivo) return;

  // Se estiver lendo pista, clique fecha
  if (lendoPista) {
    // O evento de clique no modal já cuida disso, mas prevenimos disparos extras
    return;
  }

  // Quebra invisibilidade ao atacar
  if (isInvisible) {
    isInvisible = false;
    lastMoveTime = Date.now();
    player.children.forEach((c) => (c.visible = true));
    document.getElementById("blur-overlay").style.backgroundColor =
      "transparent";
  }

  // Bloqueio (Botão Direito)
  if (e.button === 2) {
    if (armaAtual === "adaga") {
      bloqueando = true;
      if (Date.now() > parryCooldown) {
        parryWindow = Date.now() + 250; // Janela de 250ms para Parry
        parryCooldown = Date.now() + 600; // Cooldown para evitar spam
      }
    } else if (armaAtual === "arco") {
      mirando = true;
    }
    return;
  }

  if (stamina < 15) {
    tocarSom("sem-municao");
    return;
  } // Sem fôlego para atacar

  if (armaAtual === "arco") {
    let municaoAtual = arrowType === "normal" ? ammoNormal : ammoBlack;
    if (municaoAtual > 0 && podeAtirar) {
      isChargingBow = true;
      chargeStartTime = Date.now();
    } else {
      tocarSom("sem-municao");
    }
    return;
  } else if (armaAtual === "adaga") {
    stamina -= 6; // Custo da adaga reduzido
    tocarSom("swoosh");

    // Efeito de Rastro (Trail) da Adaga
    const trailGeo = new THREE.BoxGeometry(3.5, 0.05, 0.5);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
    });
    const trail = new THREE.Mesh(trailGeo, trailMat);
    // Posiciona o corte na frente do jogador
    trail.position
      .copy(player.position)
      .add(new THREE.Vector3(0, 1.3, -1.5).applyQuaternion(player.quaternion));
    trail.quaternion.copy(player.quaternion);
    trail.rotateZ((Math.random() - 0.5) * 1.5); // Angulo aleatório do corte
    scene.add(trail);
    trails.push({ mesh: trail, life: 1.0 });

    player.translateZ(-1.5);
    // Dano no Boss
    if (player.position.distanceTo(enemyGroup.position) < 5) {
      if (bossState === "summoning") {
        tocarSom("parry");
      } else {
        const isBackstab = checkBackstab(enemyGroup, player.position);
        const dmg = isBackstab ? 50 : 15;
        inimigoVida -= dmg;
        tocarSom(isBackstab ? "parry" : "impacto");
        if (isBackstab) {
          showCrit(enemyGroup.position);
          triggerSlowMo(1000);
        }
        hitStopFrame = 5; // Congela por 5 frames (aprox 80ms)
        const pushDir = new THREE.Vector3(0, 0, -1)
          .applyQuaternion(player.quaternion)
          .normalize();
        enemyGroup.position.addScaledVector(pushDir, 4); // Recuo no inimigo (Adaga)
        const barra = document.getElementById("inimigo-vida-cheia");
        barra.style.width = (inimigoVida / maxInimigoVida) * 100 + "%";
        barra.style.backgroundColor = "#fff";
        setTimeout(() => (barra.style.backgroundColor = "#b8860b"), 100);
      }
    }
    // Dano nos Minions
    minions.forEach((m) => {
      if (m.active && player.position.distanceTo(m.mesh.position) < 4) {
        const isBackstab = checkBackstab(m.mesh, player.position);
        m.hp -= isBackstab ? 120 : 35; // Instakill nas costas
        tocarSom(isBackstab ? "parry" : "impacto");
        if (isBackstab) showCrit(m.mesh.position);
        if (isBackstab) triggerSlowMo(800);
        hitStopFrame = 3; // Congela levemente nos minions
        const pushDir = new THREE.Vector3(0, 0, -1)
          .applyQuaternion(player.quaternion)
          .normalize();
        m.mesh.position.addScaledVector(pushDir, 2);
      }
    });
    // Dano nos Lobos
    wolves.forEach((w) => {
      if (w.active && player.position.distanceTo(w.mesh.position) < 4) {
        const isBackstab = checkBackstab(w.mesh, player.position);
        w.hp -= isBackstab ? 100 : 35;
        tocarSom(isBackstab ? "parry" : "impacto");
        if (isBackstab) showCrit(w.mesh.position);
        if (isBackstab) triggerSlowMo(800);
        hitStopFrame = 3;
        const pushDir = new THREE.Vector3(0, 0, -1)
          .applyQuaternion(player.quaternion)
          .normalize();
        w.mesh.position.addScaledVector(pushDir, 2);
      }
    });
  }
});

function setupFinalScene() {
  jogoAtivo = false;
  cenaFinal = true;
  finalSceneTimer = Date.now(); // Inicia o timer para eventos da cena final
  document.exitPointerLock();
  tocarMusica("vitoria");

  // --- CORREÇÃO: Resetar Visual do Jogador (caso esteja invisível) ---
  isInvisible = false;
  document.getElementById("blur-overlay").style.backgroundColor = "transparent";
  
  // Restaura materiais originais
  matSkin.color.setHex(0xffd1a4); matSkin.opacity = 1; matSkin.transparent = false; matSkin.emissive.setHex(0x000000);
  matTunic.color.setHex(0x2e8b57); matTunic.opacity = 1; matTunic.transparent = false; matTunic.emissive.setHex(0x000000);
  matPants.color.setHex(0x3e2723); matPants.opacity = 1; matPants.transparent = false; matPants.emissive.setHex(0x000000);
  matBoots.color.setHex(0x1a1a1a); matBoots.opacity = 1; matBoots.transparent = false; matBoots.emissive.setHex(0x000000);
  matHair.color.setHex(0xdddd00); matHair.opacity = 1; matHair.transparent = false; matHair.emissive.setHex(0x000000);
  aljava.visible = true;

  // UI
  const vic = document.getElementById("victory");
  document.getElementById("blur-overlay").style.backdropFilter = "none";
  
  // Esconder HUD para momento cinematográfico
  document.getElementById("interface").style.display = "none";
  document.getElementById("minimap").style.display = "none";
  // document.getElementById("legenda").style.display = "none"; // Mantém legenda para monólogo final
  document.getElementById("boss-floating-bar").style.display = "none";
  document.getElementById("seta-inimigo").style.display = "none";

  // Boss Caído
  enemyGroup.rotation.x = -Math.PI / 2;
  enemyGroup.rotation.z = 0.5;
  enemyGroup.position.y = 0.2;

  // Player Sentado
  const finalPos = enemyGroup.position.clone().add(new THREE.Vector3(6, 0, 6));
  player.position.copy(finalPos);
  player.lookAt(enemyGroup.position);
  player.position.y = 0.6; // Altura sentado

  // Ajustar membros para sentar
  legLGroup.rotation.x = -Math.PI / 2;
  legLGroup.rotation.y = 0.2;
  legRGroup.rotation.x = -Math.PI / 2;
  legRGroup.rotation.y = -0.2;
  armLGroup.rotation.x = -0.5;
  armRGroup.rotation.x = -0.5;
  player.rotation.z = 0;
  player.rotation.x = 0;

  // Fogueira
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

  const fireLight = new THREE.PointLight(0xffaa00, 5, 10);
  fireLight.position.y = 1;
  fireGroup.add(fireLight);
  window.finalFireLight = fireLight;

  const firePos = player.position.clone().lerp(enemyGroup.position, 0.3);
  firePos.y = 0.2;
  fireGroup.position.copy(firePos);
  scene.add(fireGroup);
  window.finalFirePos = firePos; // Salva para partículas

  // Broche de Gorlan (Item de Transição)
  const brooch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.02, 6),
    new THREE.MeshStandardMaterial({ color: 0xcd7f32, metalness: 0.8, roughness: 0.4 }) // Bronze
  );
  brooch.rotation.x = Math.PI / 2;
  brooch.position.copy(firePos).add(new THREE.Vector3(0.5, 0.05, 0.5));
  scene.add(brooch);

  // Espírito do Mentor
  const spiritGroup = new THREE.Group();
  const spiritTorso = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.8, 0.3),
    new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const spiritHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.3, 0.3),
    spiritTorso.material
  );
  spiritHead.position.y = 0.55;
  spiritGroup.add(spiritTorso, spiritHead);
  spiritGroup.position.copy(firePos).add(new THREE.Vector3(0, 0.8, 0));
  scene.add(spiritGroup);
  mentorSpiritMesh = spiritGroup;

  // Câmera Cinematográfica
  const camOffset = new THREE.Vector3(1.8, 1.4, 3.0).applyQuaternion(
    player.quaternion
  );
  camera.position.copy(player.position.clone().add(camOffset));
  camera.lookAt(fireGroup.position.clone().add(new THREE.Vector3(0, 0.8, 0)));

  // Monólogo Final e Tela de Vitória
  const leg = document.getElementById("legenda");
  leg.style.display = "block";
  leg.style.fontStyle = "italic";
  leg.style.color = "#eee8aa";
  
  setTimeout(() => {
      leg.innerText = '"Um sinete de Gorlan... as ruínas da cidade traidora."';
      tocarSom("vento_suave");
  }, 1000);

  setTimeout(() => {
      leg.innerText = '"Se o mestre Beron foi levado para lá, ele está no lugar mais perigoso do reino."';
  }, 5000);

  setTimeout(() => {
      leg.innerText = '"Eu não tenho escolha. O rastro termina na pedra."';
  }, 9000);

  setTimeout(() => {
      leg.style.display = "none";
      
      // Atualizar Texto da Vitória (Gancho para Mapa 2)
      vic.innerHTML = `
        <div style="max-width: 800px; text-align: center; padding: 40px; background: rgba(10, 15, 10, 0.9); border: 2px solid #556b2f; border-radius: 4px;">
            <h1 style="font-size: 60px; color: #d4af37; margin-bottom: 30px; text-shadow: 0 0 20px #d4af37;">RUMO A GORLAN</h1>
            <p style="font-size: 22px; color: #e0e0e0; line-height: 1.6; margin-bottom: 20px;">
                "Deixei o Bosque do Silêncio para trás, mas o peso no meu peito só aumentou. O Arco de Beron parece queimar em minhas mãos. O caminho para Gorlan é pavimentado com ossos e segredos antigos."
            </p>
            <p style="font-size: 22px; color: #e0e0e0; line-height: 1.6; margin-bottom: 40px;">
                "O que quer que tenha acontecido no Posto 4 foi apenas o começo. O verdadeiro inimigo se esconde nas sombras das ruínas."
            </p>
            <button class="btn" onclick="location.reload()">Continuar Jornada</button>
        </div>
      `;
      
      vic.style.visibility = "visible";
      vic.style.opacity = "1";
  }, 13000);
}

// --- SISTEMA DE CRÍTICO (BACKSTAB) ---
const checkBackstab = (enemy, attackerPos) => {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(enemy.quaternion);
  const toAttacker = new THREE.Vector3()
    .subVectors(attackerPos, enemy.position)
    .normalize();
  return forward.dot(toAttacker) < -0.2; // Nas costas (ângulo de ~100 graus)
};

const showCrit = (pos) => {
  const el = document.createElement("div");
  el.innerText = "CRÍTICO!";
  el.style.position = "absolute";
  el.style.color = "#ff0000";
  el.style.fontWeight = "bold";
  el.style.fontSize = "32px";
  el.style.textShadow = "0 0 10px #fff, 0 0 20px #ff0000";
  el.style.pointerEvents = "none";
  el.style.zIndex = "2000";
  document.body.appendChild(el);

  const vec = pos.clone().add(new THREE.Vector3(0, 2.5, 0)).project(camera);
  const x = (vec.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-vec.y * 0.5 + 0.5) * window.innerHeight;
  el.style.left = x + "px";
  el.style.top = y + "px";

  let op = 1;
  const anim = setInterval(() => {
    op -= 0.05;
    el.style.top = parseFloat(el.style.top) - 2 + "px";
    el.style.opacity = op;
    if (op <= 0) {
      clearInterval(anim);
      el.remove();
    }
  }, 30);
};

const triggerSlowMo = (duration) => {
  slowMoEndTime = Date.now() + duration;
};

function updateCamera(isMoving, isSprinting) {
  // Decaimento do Recuo
  recoilPitch *= 0.85;
  recoilZ *= 0.85;

  let camOffset;
  let targetFOV = 75;

  if (mirando && armaAtual === "arco") {
    // Modo Mira: Mais perto, mais zoom, foco no ombro
    camOffset = new THREE.Vector3(0.8, 2.2, 2.0 + recoilZ); // Mais perto e preciso
    targetFOV = 45;
    if (isChargingBow) targetFOV = 40; // Zoom extra ao carregar
  } else {
    // Modo Normal: Por cima do ombro direito
    camOffset = new THREE.Vector3(1.2, 2.5, 4.0 + recoilZ); // Mais próximo do ombro (tighter)
    if (isSprinting) targetFOV = 85;
  }

  const targetCamPos = camOffset.applyMatrix4(player.matrixWorld);

  if (introAnimation) {
    camera.position.lerp(targetCamPos, 0.15); // Intro MUITO mais rápida
    if (camera.position.distanceTo(targetCamPos) < 0.5) introAnimation = false;
  } else {
    if (isMoving) {
      // Reduz o balanço da câmera quando estiver mirando para não atrapalhar
      const bobIntensity = mirando ? 0.02 : stamina < 30 ? 0.4 : 0.1;
      targetCamPos.y += Math.sin(bobCycle) * bobIntensity;
    }
    camera.position.lerp(targetCamPos, 0.2); // Aumentado de 0.1 para 0.2 (Segue mais rápido, menos "balanço")

    if (screenShake > 0) {
      camera.position.add(
        new THREE.Vector3(
          (Math.random() - 0.5) * screenShake,
          (Math.random() - 0.5) * screenShake,
          (Math.random() - 0.5) * screenShake
        )
      );
      screenShake *= 0.9;
      if (screenShake < 0.01) screenShake = 0;
    }

    // Efeito de FOV Dinâmico (Sensação de Velocidade)
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFOV, 0.1);
    camera.updateProjectionMatrix();
  }

  player.updateMatrixWorld();
  // Ajuste de mira: Olha para um ponto distante à frente do jogador para que o personagem fique lateralizado na tela
  // Multiplicamos o recoilPitch para manter a intensidade do efeito com a distância maior
  const lookTarget = new THREE.Vector3(
    0,
    2.0 + recoilPitch * 5 + Math.tan(cameraPitch) * 30, // Aplica a rotação vertical (Pitch)
    -30
  ).applyMatrix4(player.matrixWorld);
  camera.lookAt(lookTarget);
}

function animate() {
  requestAnimationFrame(animate);
  frameCount++;

  // Câmera giratória no menu (antes do jogo começar)
  if (!window.jogoIniciado) {
    const time = Date.now() * 0.0003;
    camera.position.x = Math.sin(time) * 50;
    camera.position.z = Math.cos(time) * 50 - 50; // Gira em torno da floresta
    camera.position.y = 15;
    camera.lookAt(0, 0, -50);
    renderer.render(scene, camera);
    return;
  }

  if (cenaFinal) {
    // Partículas da Fogueira (Brasas)
    if (window.finalFirePos) {
      // Gera múltiplas partículas por frame para um efeito mais denso
      for (let k = 0; k < (graphicsQuality === "low" ? 1 : 2); k++) {
        if (Math.random() > 0.3) {
          const p = new THREE.Mesh(
            particleGeoms.tiny, // Bem pequenas
            new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true })
          );
          p.position
            .copy(window.finalFirePos)
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.4,
                0.1 + Math.random() * 0.2,
                (Math.random() - 0.5) * 0.4
              )
            );
          scene.add(p);
          fireParticles.push({
            mesh: p,
            vel: new THREE.Vector3(
              (Math.random() - 0.5) * 0.015,
              0.02 + Math.random() * 0.04,
              (Math.random() - 0.5) * 0.015
            ),
            life: 1.0 + Math.random() * 0.5,
          });
        }
      }
    }
    fireParticles.forEach((p, i) => {
      p.mesh.position.add(p.vel);
      p.life -= 0.01;
      p.mesh.material.opacity = p.life;
      p.mesh.rotation.x += 0.1;
      p.mesh.rotation.z += 0.1;
      // Movimento senoidal suave para simular turbulência de calor
      p.mesh.position.x += Math.sin(Date.now() * 0.005 + p.life) * 0.002;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        fireParticles.splice(i, 1);
      }
    });

    if (window.finalFireLight) {
      window.finalFireLight.intensity = 4 + Math.random() * 2;
    }

    // Lógica do Espírito do Mentor
    if (mentorSpiritMesh) {
      const finalTime = Date.now() - finalSceneTimer;
      const spiritStartTime = 4000; // 4s
      const spiritFadeInDuration = 3000;
      const spiritHoldDuration = 4000;
      const spiritFadeOutDuration = 3000;
      const spiritEndTime =
        spiritStartTime +
        spiritFadeInDuration +
        spiritHoldDuration +
        spiritFadeOutDuration;

      if (finalTime > spiritStartTime && finalTime < spiritEndTime) {
        mentorSpiritMesh.lookAt(camera.position);
        mentorSpiritMesh.position.y += 0.003; // Sobe lentamente
        mentorSpiritMesh.position.x =
          window.finalFirePos.x + Math.sin(finalTime * 0.0005) * 0.5; // Oscila

        let opacity = 0;
        if (finalTime < spiritStartTime + spiritFadeInDuration) {
          // Fade In
          opacity =
            ((finalTime - spiritStartTime) / spiritFadeInDuration) * 0.4;
        } else if (
          finalTime >
          spiritStartTime + spiritFadeInDuration + spiritHoldDuration
        ) {
          // Fade Out
          opacity =
            (1 -
              (finalTime -
                (spiritStartTime + spiritFadeInDuration + spiritHoldDuration)) /
                spiritFadeOutDuration) *
            0.4;
        } else {
          // Hold
          opacity = 0.4;
        }
        mentorSpiritMesh.children.forEach(
          (c) => (c.material.opacity = opacity)
        );
      }
    }

    renderer.render(scene, camera);
    return;
  }

  if (!jogoAtivo) return;

  // Lógica de Hit Stop (Game Feel)
  if (hitStopFrame > 0) {
    hitStopFrame--;
    renderer.render(scene, camera);
    return; // Pula a atualização lógica deste frame
  }

  if (paused) {
    renderer.render(scene, camera);
    return;
  }

  // Pausa lógica se o diário estiver aberto (mas mantém renderização)
  if (journalOpen) {
    renderer.render(scene, camera);
    return;
  }

  // Definições de Movimento (Movido para o topo para uso no SlowMo)
  const isMoving =
    keys[keyMap.forward] ||
    keys[keyMap.backward] ||
    keys[keyMap.left] ||
    keys[keyMap.right];
  const isSprinting = keys[keyMap.sprint] && isMoving && stamina > 0;

  // Mouse Smoothing
  rotationY = THREE.MathUtils.lerp(rotationY, targetRotationY, 0.2);
  cameraPitch = THREE.MathUtils.lerp(cameraPitch, targetCameraPitch, 0.2);

  // Atualiza rotação do jogador (Sempre fluido)
  player.rotation.y = rotationY;

  // Lógica de Slow Motion (Pula quadros da simulação)
  const isSlowMo = Date.now() < slowMoEndTime;
  if (isSlowMo && frameCount % 4 !== 0) {
    // Pula a lógica do jogo (Simula 15 FPS na física), mas mantém câmera fluida
    updateCamera(isMoving, isSprinting);
    renderer.render(scene, camera);
    return;
  }

  // --- LÓGICA DO MANTO DAS SOMBRAS (Invisibilidade) ---
  if (cloakUnlocked) {
    if (!isMoving && !bloqueando && !keys[keyMap.jump] && !esquivando) {
      if (!isInvisible && Date.now() - lastMoveTime > 800) {
        // Ativa invisibilidade após 0.8s parado
        isInvisible = true;
        invisibleStart = Date.now();
        tocarSom("swoosh");

        // Efeito Visual: Verde Translúcido
        player.traverse((child) => {
          if (child.isMesh) {
            // Salva material original se não existir (opcional, mas aqui vamos hardcodar o reset)
            child.material.transparent = true;
            child.material.opacity = 0.3;
            child.material.color.setHex(0x00ff00);
            child.material.emissive.setHex(0x004400);
          }
        });
        // Oculta acessórios específicos que não devem ficar verdes ou atrapalhar
        aljava.visible = false;

        document.getElementById("blur-overlay").style.backgroundColor =
          "rgba(0, 20, 40, 0.3)"; // Tint azulado
      }

      // Efeito Visual Contínuo (Partículas Mágicas)
      if (isInvisible && Math.random() < (graphicsQuality === "low" ? 0.1 : 0.3)) {
        const p = new THREE.Mesh(
          particleGeoms.magic,
          new THREE.MeshBasicMaterial({
            color: Math.random() > 0.5 ? 0x00ffff : 0x8a2be2, // Ciano ou Roxo
            transparent: true,
            opacity: 0.8,
          })
        );
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 0.8,
          Math.random() * 1.8,
          (Math.random() - 0.5) * 0.8
        );
        p.position.copy(player.position).add(offset);
        scene.add(p);
        magicParticles.push({
          mesh: p,
          vel: new THREE.Vector3(0, 0.02 + Math.random() * 0.03, 0),
          life: 1.0 + Math.random() * 0.5,
        });
      }
    } else {
      lastMoveTime = Date.now();
      if (isInvisible) {
        isInvisible = false;

        // Restaura Visual Original
        // Nota: Como os materiais são globais (matSkin, matTunic), precisamos restaurar seus valores originais
        matSkin.color.setHex(0xffd1a4);
        matSkin.opacity = 1;
        matSkin.transparent = false;
        matSkin.emissive.setHex(0x000000);
        matTunic.color.setHex(0x2e8b57);
        matTunic.opacity = 1;
        matTunic.transparent = false;
        matTunic.emissive.setHex(0x000000);
        matPants.color.setHex(0x3e2723);
        matPants.opacity = 1;
        matPants.transparent = false;
        matPants.emissive.setHex(0x000000);
        matBoots.color.setHex(0x1a1a1a);
        matBoots.opacity = 1;
        matBoots.transparent = false;
        matBoots.emissive.setHex(0x000000);
        matHair.color.setHex(0xdddd00);
        matHair.opacity = 1;
        matHair.transparent = false;
        matHair.emissive.setHex(0x000000);

        // Restaura acessórios
        aljava.visible = true;

        document.getElementById("blur-overlay").style.backgroundColor =
          "transparent";
      }
    }
    // Duração máxima de 3 segundos
    if (isInvisible && Date.now() - invisibleStart > 3000) {
      isInvisible = false;

      matSkin.color.setHex(0xffd1a4);
      matSkin.opacity = 1;
      matSkin.transparent = false;
      matSkin.emissive.setHex(0x000000);
      matTunic.color.setHex(0x2e8b57);
      matTunic.opacity = 1;
      matTunic.transparent = false;
      matTunic.emissive.setHex(0x000000);
      matPants.color.setHex(0x3e2723);
      matPants.opacity = 1;
      matPants.transparent = false;
      matPants.emissive.setHex(0x000000);
      matBoots.color.setHex(0x1a1a1a);
      matBoots.opacity = 1;
      matBoots.transparent = false;
      matBoots.emissive.setHex(0x000000);
      matHair.color.setHex(0xdddd00);
      matHair.opacity = 1;
      matHair.transparent = false;
      matHair.emissive.setHex(0x000000);

      aljava.visible = true;

      document.getElementById("blur-overlay").style.backgroundColor =
        "transparent";
      tocarSom("cansado"); // Som de efeito acabando
    }
  }

  if (isSprinting) {
    stamina -= 0.4; // Consome estamina ao correr
    if (stamina < 0) stamina = 0;
  } else if (stamina < 100 && !bloqueando) {
    stamina += 0.3; // Regenera se não estiver correndo
  }
  document.getElementById("stamina-cheia").style.width = stamina + "%";

  // Regeneração de Vida (Lenta)
  if (vida < 100 && vida > 0 && Date.now() - lastRegen > 4000) {
    vida += 1;
    document.getElementById("vida-cheia").style.width = vida + "%";
    lastRegen = Date.now();
  }

  // GRAVIDADE E PULO
  if (player.position.y > 0.3 || velocityY !== 0) {
    velocityY -= 0.015;
    player.position.y += velocityY;
    if (player.position.y < 0.3) {
      player.position.y = 0.3;
      velocityY = 0;
    }
  }

  // Efeito Sonoro de Cansaço
  if (stamina < 30 && Date.now() - lastBreath > 2500) {
    tocarSom("cansado");
    lastBreath = Date.now();
  }

  // Efeito Sonoro de Batimento Cardíaco (Vida Baixa)
  if (vida < 40 && vida > 0) {
    const beatInterval = 200 + vida * 20; // Acelera (menor intervalo) conforme a vida cai
    if (Date.now() - lastHeartbeat > beatInterval) {
      tocarSom("coracao");
      lastHeartbeat = Date.now();
    }
  }

  // Efeito Visual de Cansaço (Blur)
  if (stamina < 30) {
    document.getElementById("blur-overlay").style.backdropFilter = `blur(${
      (30 - stamina) * 0.15
    }px)`;
  } else {
    document.getElementById("blur-overlay").style.backdropFilter = "none";
  }

  // Movimentação
  if (lendoPista || introAnimation) {
    /* Pausa movimento */
  } else if (esquivando) {
    player.translateX(dodgeVec.x * 0.5);
    player.translateZ(dodgeVec.z * 0.5);
  } else {
    let speedMult = stamina < 30 ? 0.5 : 1.0; // Reduz velocidade se cansado
    if (isSprinting) speedMult = 1.6; // Aumenta velocidade se correndo
    if (bloqueando && armaAtual === "adaga") speedMult *= 0.5; // Lento ao bloquear

    if (isMoving) {
      let stepTime = stamina < 30 ? 600 : 350; // Passos mais lentos
      if (isSprinting) stepTime = 250; // Passos rápidos
      if (Date.now() - lastStep > stepTime) {
        tocarSom("passo");
        lastStep = Date.now();
      }
      // Atualiza ciclo do balanço (Head Bobbing)
      let bobSpeed = stamina < 30 ? 0.04 : 0.15;
      if (isSprinting) bobSpeed = 0.25;
      bobCycle += bobSpeed;

      // Animação de Caminhada
      legLGroup.rotation.x = Math.sin(bobCycle) * 0.8;
      legRGroup.rotation.x = Math.sin(bobCycle + Math.PI) * 0.8;
      armLGroup.rotation.x = Math.sin(bobCycle + Math.PI) * 0.6;
    } else {
      bobCycle = 0;
      legLGroup.rotation.x = 0;
      legRGroup.rotation.x = 0;
      armLGroup.rotation.x = 0;
    }

    // Lógica do Braço Direito (Arma/Bloqueio) - Prioridade sobre movimento
    if (bloqueando && armaAtual === "adaga") {
      // Postura de Bloqueio (Braço à frente)
      armRGroup.rotation.x = THREE.MathUtils.lerp(
        armRGroup.rotation.x,
        -Math.PI / 2,
        0.2
      );
      armRGroup.rotation.y = THREE.MathUtils.lerp(
        armRGroup.rotation.y,
        -0.1,
        0.2
      );
      // Ajuste da adaga para apontar para frente
      adagaGroup.rotation.z = THREE.MathUtils.lerp(
        adagaGroup.rotation.z,
        0,
        0.2
      );
      adagaGroup.rotation.x = THREE.MathUtils.lerp(
        adagaGroup.rotation.x,
        Math.PI / 2,
        0.2
      );
    } else {
      // Reset da adaga
      adagaGroup.rotation.z = THREE.MathUtils.lerp(adagaGroup.rotation.z, 0, 0.2);
      adagaGroup.rotation.x = THREE.MathUtils.lerp(adagaGroup.rotation.x, 0, 0.2);

      if (isMoving) {
        armRGroup.rotation.x = Math.sin(bobCycle) * 0.6;
        armRGroup.rotation.y = 0;
      } else {
        // Idle
        armRGroup.rotation.x = THREE.MathUtils.lerp(armRGroup.rotation.x, 0, 0.1);
        armRGroup.rotation.y = THREE.MathUtils.lerp(armRGroup.rotation.y, 0, 0.1);
      }
    }
    if (keys[keyMap.forward]) player.translateZ(-0.18 * speedMult);
    if (keys[keyMap.backward]) player.translateZ(0.18 * speedMult);
    if (keys[keyMap.left]) player.translateX(-0.15 * speedMult);
    if (keys[keyMap.right]) player.translateX(0.15 * speedMult);

    // Colisão com Árvores (Troncos)
    trees.forEach((t) => {
      // Raio da árvore aprox 0.4, raio do player 0.3 -> dist mínima ~0.7
      const dist = new THREE.Vector2(
        player.position.x,
        player.position.z
      ).distanceTo(new THREE.Vector2(t.group.position.x, t.group.position.z));
      if (dist < 0.8) {
        const pushDir = player.position
          .clone()
          .sub(t.group.position)
          .normalize();
        pushDir.y = 0;
        player.position.add(pushDir.multiplyScalar(0.8 - dist));
      }
    });
  }
  // player.rotation.y = rotationY; // Movido para o topo
  lanterna.position.copy(player.position).y = 1.5;

  // Lanterna Shake (Balanço frenético ao correr)
  let lShakeX = 0,
    lShakeY = 0;
  if (isSprinting) {
    lShakeX = Math.sin(Date.now() * 0.02) * 0.6 + (Math.random() - 0.5) * 0.3;
    lShakeY = Math.cos(Date.now() * 0.025) * 0.6 + (Math.random() - 0.5) * 0.3;
  } else if (isMoving) {
    lShakeX = Math.sin(Date.now() * 0.005) * 0.1;
    lShakeY = Math.cos(Date.now() * 0.006) * 0.1;
  }
  lanterna.target.position.copy(
    new THREE.Vector3(lShakeX, -1 + lShakeY, -5).applyMatrix4(
      player.matrixWorld
    )
  );

  // Lanterna Falhando (Flicker de Tensão)
  if (Math.random() < 0.005) {
    // Pequena chance de falhar a cada frame
    lanterna.intensity = Math.random() * 20; // Pisca/Apaga momentaneamente
  } else {
    // Recupera a luz suavemente para 150
    lanterna.intensity = THREE.MathUtils.lerp(lanterna.intensity, 150, 0.2);
  }

  // Atualizar Bússola
  const compassScale = 200; // Pixels por radiano
  const center = 200; // Metade da largura do container

  let pRot = rotationY % (Math.PI * 2);
  if (pRot < 0) pRot += Math.PI * 2;

  directions.forEach((d) => {
    let diff = d.angle - pRot;
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;

    // Move na direção oposta ao giro
    const x = center - diff * compassScale;

    d.element.style.left = x + "px";

    const dist = Math.abs(x - center);
    const opacity = 1 - Math.min(dist / 180, 1);
    d.element.style.opacity = opacity;
    d.element.style.display = opacity <= 0 ? "none" : "block";
  });

  // Atualizar Marcador de Quest na Bússola
  const questMarker = document.getElementById("compass-quest-marker");
  let targetPos = null;

  // Prioridade: Próxima pista -> Boss
  const nextPista = pObjetos.find((p) => !p.achada);
  if (nextPista) targetPos = nextPista.mesh.position;
  else if (bossAtivo) targetPos = enemyGroup.position;

  if (targetPos) {
    const dx = targetPos.x - player.position.x;
    const dz = targetPos.z - player.position.z;
    const targetAngle = Math.atan2(-dx, -dz);

    let diff = targetAngle - pRot;
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;

    const x = center - diff * compassScale;

    // Lógica de Clamping (Travar nas bordas se estiver fora de visão)
    let clampedX = x;
    if (x < 10) clampedX = 10;
    if (x > 390) clampedX = 390;

    questMarker.style.left = clampedX + "px";
    questMarker.style.opacity = 1; // Sempre visível
    questMarker.style.display = "block";

    // Atualizar Distância
    const distMetros = Math.round(player.position.distanceTo(targetPos));
    compassDist.innerText = distMetros + "m";
  } else {
    questMarker.style.display = "none";
    compassDist.innerText = "";
  }

  // ATUALIZAÇÃO DO MINIMAPA
  const mapScale = 1.5; // Zoom do mapa
  const updateMapPos = (objPos, dot) => {
    const dx = objPos.x - player.position.x;
    const dz = objPos.z - player.position.z;
    const cos = Math.cos(player.rotation.y),
      sin = Math.sin(player.rotation.y);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    // Posiciona e oculta se estiver muito longe (> 55px do centro)
    dot.style.left = 60 + rx * mapScale + "px";
    dot.style.top = 60 + rz * mapScale + "px";
    dot.style.opacity =
      Math.abs(rx * mapScale) > 55 || Math.abs(rz * mapScale) > 55 ? 0 : 1;
  };

  // Atualizar Poções
  potions.forEach((p) => {
    if (p.collected || !p.mesh.visible) return;
    updateMapPos(p.mesh.position, p.dot);
    p.mesh.rotation.y += 0.03;
    p.mesh.position.y = p.originalY + Math.sin(Date.now() * 0.004) * 0.2;

    if (player.position.distanceTo(p.mesh.position) < 2) {
      p.collected = true;
      stamina = 100;
      tocarSom("powerup");
      scene.remove(p.mesh);
      scene.remove(p.light);
      p.dot.style.display = "none";
      document.getElementById("stamina-cheia").style.width = "100%";

      // Efeito de Partículas Azuis (Powerup)
      const count = graphicsQuality === "low" ? 5 : 15;
      for (let k = 0; k < count; k++) {
        const pm = new THREE.Mesh(
          particleGeoms.small,
          new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true })
        );
        pm.position
          .copy(p.mesh.position)
          .add(
            new THREE.Vector3(
              Math.random() - 0.5,
              Math.random() * 0.5,
              Math.random() - 0.5
            )
          );
        scene.add(pm);
        particles.push({
          mesh: pm,
          vel: new THREE.Vector3(0, 0.05 + Math.random() * 0.1, 0),
          life: 1.0,
        });
      }
    }
  });

  // Lógica das Pistas
  pObjetos.forEach((p) => {
    if (!p.revealed) return; // Não processa pistas ocultas
    updateMapPos(p.mesh.position, p.dot);
    if (p.achada) p.dot.style.backgroundColor = "#555"; // Fica cinza no mapa se achada

    // Animação para destacar pistas
    if (!p.achada) {
      p.mesh.rotation.y += 0.02;
      p.mesh.position.y = p.originalY + Math.sin(Date.now() * 0.003) * 0.5;
    }
    if (!p.achada && player.position.distanceTo(p.mesh.position) < 5) {
      p.achada = true;
      pistasAchadas++;
      tocarSom("pista");

      // CHECKPOINT
      lastCheckpointPos.copy(p.mesh.position);
      lastCheckpointPos.y = 0.3;

      // ABRE O MODAL DE NARRATIVA
      mostrarPista(p, pObjetos.indexOf(p));

      // Adicionar ao Diário
      const entry = document.createElement("li");
      
      const title = document.createElement("div");
      title.className = "journal-entry-title";
      title.innerText = "➤ " + p.data.titulo;
      
      const text = document.createElement("div");
      text.className = "journal-entry-text";
      text.innerHTML = p.data.journal; // Permite HTML (br, span)
      text.style.display = "none"; // Começa oculto

      title.onclick = () => {
        const isHidden = text.style.display === "none";
        text.style.display = isHidden ? "block" : "none";
        title.innerText = (isHidden ? "▼ " : "➤ ") + p.data.titulo;
        tocarSom("pergaminho");
      };

      entry.appendChild(title);
      entry.appendChild(text);

      const empty = document.getElementById("journal-empty");
      if (empty) empty.style.display = "none";
      document.getElementById("journal-entries").appendChild(entry);
      tocarSom("escrever");

      // --- PROGRESSÃO ATMOSFÉRICA (NARRATIVA VISUAL) ---
      // Mantém o preto, apenas ajusta a neblina para ficar mais densa
      const progress = pistasAchadas / pObjetos.length;
      
      if (graphicsQuality === "high") {
        const targetColor = new THREE.Color(0x010301);
        scene.background.lerp(targetColor, 0.5);
        scene.fog.color.lerp(targetColor, 0.5);
        scene.fog.density = 0.02 + progress * 0.04;
      }

      // Efeito Cinza Brilhante
      p.mesh.traverse((child) => {
        if (child.isMesh) {
          child.material.color.set(0x888888);
          child.material.emissive.set(0x444444);
          child.material.emissiveIntensity = 0.5;
        }
      });
      p.luz.color.set(0xcccccc);
      p.luz.intensity = 2;
      p.beacon.visible = false; // Remove o feixe de luz

      // Efeito de Partículas (Brilho subindo)
      const count = graphicsQuality === "low" ? 8 : 20;
      for (let k = 0; k < count; k++) {
        const pm = new THREE.Mesh(
          particleGeoms.medium,
          new THREE.MeshBasicMaterial({ color: 0xffffaa, transparent: true })
        );
        pm.position
          .copy(p.mesh.position)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 1.5,
              Math.random(),
              (Math.random() - 0.5) * 1.5
            )
          );
        scene.add(pm);
        particles.push({
          mesh: pm,
          vel: new THREE.Vector3(0, 0.05 + Math.random() * 0.1, 0),
          life: 1.0,
        });
      }

      // --- SISTEMA DE PROGRESSÃO (Revelar Próximos Passos) ---
      const currentIndex = pObjetos.indexOf(p);
      const nextIndex = currentIndex + 1;

      // Revelar próxima pista
      if (nextIndex < pObjetos.length) {
        const nextP = pObjetos[nextIndex];
        nextP.revealed = true;
        nextP.mesh.visible = true;
        nextP.luz.visible = true;
        nextP.beacon.visible = true;
        nextP.dot.style.display = "block";
      }

      // Revelar Monstros (Gatilhos)
      if (currentIndex === 1) {
        // Achou Pista 1 (Pegadas) -> Libera Goblins
        minions.forEach((m) => {
          m.active = true;
          m.mesh.visible = true;
        });
        tocarSom("rugido");
      }
      if (currentIndex === 3) {
        // Achou Pista 3 (Flecha) -> Libera Atiradores
        shooters.forEach((s) => {
          s.active = true;
          s.mesh.visible = true;
        });
        tocarSom("rugido");
      }
      if (currentIndex === 5) {
        // Achou Pista 5 (Ossos) -> Libera Lobos
        wolves.forEach((w) => {
          w.active = true;
          w.mesh.visible = true;
        });
        tocarSom("rugido");
      }

      if (pistasAchadas === pObjetos.length) {
        bossSequencePending = true;
      }
    }
  });

  // Boss persegue jogador
  if (bossAtivo && inimigoVida > 0) {
    updateMapPos(enemyGroup.position, bossDot);

    // --- LIMITE DE ARENA (Forcefield) ---
    // Centro do Covil é (0, -600), Raio 35
    const arenaCenter = new THREE.Vector3(0, 0, -600);
    const distToCenter = player.position.distanceTo(arenaCenter);
    if (distToCenter > 34) {
      const pushIn = arenaCenter.clone().sub(player.position).normalize();
      pushIn.y = 0;
      player.position.add(pushIn.multiplyScalar(0.2)); // Empurra de volta
    }

    // Verifica Stun do Boss
    let isStunned = false;
    if (Date.now() < bossStunnedUntil) {
      // Efeito de vibração enquanto atordoado
      enemyGroup.position.x += (Math.random() - 0.5) * 0.1;
      isStunned = true;
    }

    // --- EFEITO DE FÚRIA (FASE FINAL < 33%) ---
    if (inimigoVida / maxInimigoVida <= 0.33) {
      // Gera 2 partículas por frame para criar uma aura densa
      for (let k = 0; k < (graphicsQuality === "low" ? 1 : 2); k++) {
        const pm = new THREE.Mesh(
          particleGeoms.medium,
          new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true })
        );
        pm.position.copy(enemyGroup.position).add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 1.2, // Espalha ao redor do corpo (X)
            Math.random() * 2.5, // Altura variada (Y)
            (Math.random() - 0.5) * 1.2 // Espalha ao redor do corpo (Z)
          )
        );
        scene.add(pm);
        // Sobe rápido e desaparece (Velocidade Y positiva)
        particles.push({
          mesh: pm,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.05,
            0.1 + Math.random() * 0.1,
            (Math.random() - 0.5) * 0.05
          ),
          life: 0.8,
        });
      }
    }

    // --- FASE DE INVOCAÇÃO (50% HP) ---
    if (
      inimigoVida / maxInimigoVida <= 0.5 &&
      !bossSummoned &&
      bossState === "chase"
    ) {
      bossSummoned = true;
      bossState = "summoning";
      tocarSom("rugido");
      setTimeout(() => {
        if (!bossAtivo) return;
        // Invoca 3 minions
        for (let i = 0; i < 3; i++) {
          const angle = (i / 3) * Math.PI * 2;
          const spawnPos = enemyGroup.position
            .clone()
            .add(
              new THREE.Vector3(Math.cos(angle) * 8, 0, Math.sin(angle) * 8)
            );
          minions.push(criarMinion(spawnPos.x, 0, spawnPos.z));
          // Efeito de spawn
          const count = graphicsQuality === "low" ? 4 : 10;
          for (let k = 0; k < count; k++) {
            const p = new THREE.Mesh(
              particleGeoms.xlarge,
              new THREE.MeshBasicMaterial({ color: 0x00ff00 })
            );
            p.position.copy(spawnPos).add(new THREE.Vector3(0, 1, 0));
            scene.add(p);
            particles.push({
              mesh: p,
              vel: new THREE.Vector3(
                (Math.random() - 0.5) * 0.2,
                Math.random() * 0.3,
                (Math.random() - 0.5) * 0.2
              ),
              life: 1.0,
            });
          }
        }
        bossState = "chase";
      }, 2000);
    }

    if (!isStunned && bossState === "chase") {
      const hpPercent = inimigoVida / maxInimigoVida;

      // --- FASE 2: ARTILHARIA (33% a 66% HP) ---
      if (hpPercent <= 0.66 && hpPercent > 0.33) {
        // 1. Rotação: Sempre encara o jogador, mas travado no eixo Y para não inclinar
        if (!isInvisible)
          enemyGroup.lookAt(
            player.position.x,
            enemyGroup.position.y,
            player.position.z
          );

        const dist = player.position.distanceTo(enemyGroup.position);
        const idealDist = 18; // Distância ideal de combate

        // 2. Movimentação Tática
        if (dist > idealDist + 5 && !isInvisible) {
          // Muito longe: Aproxima
          enemyGroup.translateZ(0.18);
        } else if (dist < idealDist - 5) {
          // Muito perto: Recua rápido
          enemyGroup.translateZ(-0.08); // Recuo mais lento para facilitar alcance
        } else {
          // Na zona ideal: Strafe (anda de lado) para desviar de flechas
          enemyGroup.translateX(Math.sin(Date.now() * 0.002) * 0.12);
          // Pequeno ajuste de profundidade para não ficar estático
          enemyGroup.translateZ(Math.cos(Date.now() * 0.001) * 0.05);
        }

        // 3. Animação de Postura (Braços levantados para arremesso)
        bossParts.armR.rotation.x = -Math.PI / 2 - 0.5; // Braço direito levantado
        bossParts.armL.rotation.x = 0.5; // Braço esquerdo balançando
        bossParts.legL.rotation.x = Math.sin(Date.now() * 0.01) * 0.3; // Pernas movendo
        bossParts.legR.rotation.x = Math.cos(Date.now() * 0.01) * 0.3;

        // 4. Lógica de Disparo (Machados Giratórios)
        if (Date.now() - lastBossShot > 1500 && !isInvisible) {
          // Cadência de tiro
          lastBossShot = Date.now();
          tocarSom("swoosh");

          const axe = new THREE.Mesh(
            new THREE.BoxGeometry(1.0, 0.1, 1.0),
            new THREE.MeshStandardMaterial({
              color: 0xff0000,
              emissive: 0x550000,
            })
          );
          // Posição de spawn segura (Acima e à frente)
          const spawnOffset = new THREE.Vector3(0, 3.5, 1.5).applyQuaternion(
            enemyGroup.quaternion
          );
          axe.position.copy(enemyGroup.position).add(spawnOffset);

          // Mira no peito com leve variação
          axe.lookAt(
            player.position.x, // Precisão total (sem random)
            player.position.y + 1.2,
            player.position.z
          );
          scene.add(axe);
          flechas.push({
            mesh: axe,
            vel: new THREE.Vector3(0, 0, 0.9).applyQuaternion(axe.quaternion),
            isEnemy: true,
            damage: 30,
            isRotating: true,
          });
        }
      }
      // --- FASE 1 (RUSH) e FASE 3 (PULO) ---
      else {
        // Fase 1 (>66%) agora é levemente mais lenta que o jogador (0.165 vs 0.18)
        const speed = hpPercent > 0.66 ? 0.165 : 0.11;
        if (
          !isInvisible ||
          player.position.distanceTo(enemyGroup.position) < 5
        ) {
          const dir = new THREE.Vector3()
            .subVectors(player.position, enemyGroup.position)
            .normalize();
          enemyGroup.position.addScaledVector(dir, speed);
          enemyGroup.lookAt(player.position);
        }

        // Animação
        const walkCycle = Date.now() * (hpPercent > 0.66 ? 0.01 : 0.005);
        bossParts.legL.rotation.x = Math.sin(walkCycle) * 0.5;
        bossParts.legR.rotation.x = Math.cos(walkCycle) * 0.5;
        bossParts.armL.rotation.x = Math.cos(walkCycle) * 0.5;
        bossParts.armR.rotation.x = Math.sin(walkCycle) * 0.5;

        // Dano de contato (Reduzido drasticamente para balanceamento)
        if (
          player.position.distanceTo(enemyGroup.position) < 2.5 &&
          !esquivando
        ) {
          aplicarDano(hpPercent > 0.66 ? 0.2 : 0.15, 0.4, "boss");
        }

        // --- FASE 3: PULO (Apenas < 33%) ---
        if (hpPercent <= 0.33) {
          // Intervalo de 5 segundos entre pulos (Mais fácil de desviar)
          if (
            Date.now() - lastBossJump > 5000 &&
            player.position.distanceTo(enemyGroup.position) > 10 &&
            !isInvisible
          ) {
            lastBossJump = Date.now();
            bossState = "prep_leap";
            tocarSom("rugido");
            setTimeout(() => {
              bossState = "leaping";
              bossLeapVel = 0.8;
              bossLeapTarget.copy(player.position);
            }, 800);
          }
        }
      }
    } else if (!isStunned && bossState === "summoning") {
      // Garantir que o boss esteja no chão e com escala normal
      enemyGroup.position.y = 0;
      enemyGroup.scale.y = 1.0;

      // Animação de Invocação (Gira e levanta braços)
      enemyGroup.rotation.y += 0.2;
      bossParts.armL.rotation.z = Math.PI - 0.5;
      bossParts.armR.rotation.z = -Math.PI + 0.5;

      // Regeneração de Vida durante a invocação
      if (inimigoVida < maxInimigoVida) {
        inimigoVida += 0.8; // Recupera vida gradualmente
        if (inimigoVida > maxInimigoVida) inimigoVida = maxInimigoVida;
        document.getElementById("inimigo-vida-cheia").style.width =
          (inimigoVida / maxInimigoVida) * 100 + "%";

        // Efeito visual de cura (partículas verdes)
        if (Math.random() > 0.5) {
          const p = new THREE.Mesh(
            particleGeoms.large,
            new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true })
          );
          p.position
            .copy(enemyGroup.position)
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                Math.random() * 3,
                (Math.random() - 0.5) * 2
              )
            );
          scene.add(p);
          particles.push({
            mesh: p,
            vel: new THREE.Vector3(0, 0.1, 0),
            life: 0.8,
          });
        }
      }
    } else if (!isStunned && bossState === "prep_leap") {
      // Agacha para pular
      enemyGroup.lookAt(player.position);
      enemyGroup.scale.y = 0.8 + Math.sin(Date.now() * 0.02) * 0.1;
    } else if (!isStunned && bossState === "leaping") {
      enemyGroup.scale.y = 1.0;
      // Move rápido horizontalmente para o alvo
      const dir = new THREE.Vector3().subVectors(
        bossLeapTarget,
        enemyGroup.position
      );
      dir.y = 0;
      if (dir.length() > 1)
        enemyGroup.position.addScaledVector(dir.normalize(), 0.5);

      // Física do Pulo
      enemyGroup.position.y += bossLeapVel;
      bossLeapVel -= 0.03; // Gravidade

      if (enemyGroup.position.y <= 0) {
        enemyGroup.position.y = 0;
        bossState = "landing";
        tocarSom("impacto");
        screenShake = 2.0; // Tremor forte
        // Dano em área
        if (
          player.position.distanceTo(enemyGroup.position) < 10 &&
          !esquivando
        ) {
          aplicarDano(25);
        }
        setTimeout(() => (bossState = "chase"), 1000);
      }
    } else if (!isStunned) {
      // Landing (Recuperação)
      enemyGroup.scale.y = 0.7;
    }

    // Efeito de Dano Crítico (Flash/Pulso Vermelho)
    if (vida < 30 && vida > 0) {
      document.getElementById("damage-overlay").style.opacity =
        Math.sin(Date.now() * 0.008) * 0.3 + 0.6;
    } else {
      document.getElementById("damage-overlay").style.opacity = 0;
    }

    // --- LÓGICA DA SETA INDICADORA ---
    const seta = document.getElementById("seta-inimigo");
    seta.style.display = "block";
    const vetorInimigo = enemyGroup.position.clone().project(camera);
    const x = (vetorInimigo.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-vetorInimigo.y * 0.5 + 0.5) * window.innerHeight;
    const margem = 50;
    const screenX = Math.min(Math.max(x, margem), window.innerWidth - margem);
    const screenY = Math.min(Math.max(y, margem), window.innerHeight - margem);
    seta.style.left = screenX + "px";
    seta.style.top = screenY + "px";
    const angle = Math.atan2(y - screenY, x - screenX);
    seta.style.transform = `translate(-50%, -50%) rotate(${
      angle + Math.PI / 4
    }rad)`;

    // --- BARRA DE VIDA FLUTUANTE ---
    const floatBar = document.getElementById("boss-floating-bar");
    // Posição acima da cabeça (Y + 3.5)
    const headPos = enemyGroup.position
      .clone()
      .add(new THREE.Vector3(0, 3.8, 0));
    headPos.project(camera);

    // Só mostra se estiver na frente da câmera (z < 1) e não muito longe
    if (headPos.z < 1 && player.position.distanceTo(enemyGroup.position) < 40) {
      floatBar.style.display = "block";
      const fx = (headPos.x * 0.5 + 0.5) * window.innerWidth;
      const fy = (-headPos.y * 0.5 + 0.5) * window.innerHeight;
      floatBar.style.left = fx + "px";
      floatBar.style.top = fy + "px";
      document.getElementById("boss-floating-fill").style.width =
        (inimigoVida / maxInimigoVida) * 100 + "%";
    } else {
      floatBar.style.display = "none";
    }
  } else {
    document.getElementById("seta-inimigo").style.display = "none";
    document.getElementById("boss-floating-bar").style.display = "none";
  }

  // Flechas
  for (let i = flechas.length - 1; i >= 0; i--) {
    const f = flechas[i];
    f.mesh.position.add(f.vel);
    if (f.isRotating) f.mesh.rotation.y += 0.5; // Gira machados

    // Flecha do Inimigo
    if (f.isEnemy) {
      if (f.mesh.position.distanceTo(player.position) < 1.5 && !esquivando) {
        aplicarDano(f.damage || 15, 0.5);
        scene.remove(f.mesh);
        flechas.splice(i, 1);
        continue;
      }
    }
    // Flecha do Jogador
    else {
      if (f.mesh.position.distanceTo(enemyGroup.position) < 5 && bossAtivo) {
        if (bossState === "summoning") {
          tocarSom("parry");
          scene.remove(f.mesh);
          flechas.splice(i, 1);
          continue;
        }
        // Hitbox aumentada para 5
        inimigoVida -= f.damage || 15;
        tocarSom("impacto");
        hitStopFrame = 2; // Leve impacto na flechada
        const pushDir = f.vel.clone().normalize();
        enemyGroup.position.addScaledVector(pushDir, 3);
        const barra = document.getElementById("inimigo-vida-cheia");
        barra.style.width = (inimigoVida / maxInimigoVida) * 100 + "%";
        barra.style.backgroundColor = "#fff";
        setTimeout(() => (barra.style.backgroundColor = "#b8860b"), 100);
        scene.remove(f.mesh);
        flechas.splice(i, 1);
        continue;
      }
    }

    if (f.mesh.position.distanceTo(player.position) > 300) {
      scene.remove(f.mesh);
      flechas.splice(i, 1);
    }

    // Colisão de Flechas com Árvores
    trees.forEach((t) => {
      // Verifica colisão simples (distância XZ)
      const distTree = new THREE.Vector2(
        f.mesh.position.x,
        f.mesh.position.z
      ).distanceTo(new THREE.Vector2(t.group.position.x, t.group.position.z));
      if (distTree < 0.5 && f.mesh.position.y < 4) {
        // Se bater no tronco
        scene.remove(f.mesh);
        flechas.splice(i, 1);
      }
    });
  }

  // Atualizar Partículas
  particles.forEach((p, i) => {
    p.mesh.position.add(p.vel);
    p.life -= 0.02;
    p.mesh.material.opacity = p.life;
    p.mesh.rotation.x += 0.1;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
    }
  });

  // Atualizar Partículas Mágicas
  magicParticles.forEach((p, i) => {
    p.mesh.position.add(p.vel);
    p.life -= 0.02;
    p.mesh.material.opacity = p.life;
    p.mesh.rotation.x += 0.1;
    p.mesh.rotation.z += 0.1;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      magicParticles.splice(i, 1);
    }
  });

  // Atualizar Neblina
  fogParticles.forEach((p) => {
    p.mesh.position.x += p.speed;
    p.mesh.rotation.y += p.rot;
    if (p.mesh.position.x > 60) p.mesh.position.x = -60;
    if (p.mesh.position.x < -60) p.mesh.position.x = 60;
  });

  // Atualizar Rastros da Adaga
  trails.forEach((t, i) => {
    t.life -= 0.12; // Desaparece rápido
    t.mesh.material.opacity = t.life;
    t.mesh.scale.x += 0.1; // Estica para os lados
    t.mesh.position.add(
      new THREE.Vector3(0, 0, -0.3).applyQuaternion(t.mesh.quaternion)
    ); // Move para frente
    if (t.life <= 0) {
      scene.remove(t.mesh);
      trails.splice(i, 1);
    }
  });

  // Atualizar Árvores (Física da Onda de Choque)
  trees.forEach((t) => {
    t.group.position.add(t.velocity);
    t.group.rotation.x = t.velocity.z * 0.3; // Inclina com o impacto
    t.group.rotation.z = -t.velocity.x * 0.3;
    t.velocity.multiplyScalar(0.9); // Amortecimento
    t.group.position.lerp(t.originalPos, 0.05); // Retorna à posição original
  });

  // Lógica dos Atiradores
  shooters.forEach((s) => {
    if (!s.active) return;
    updateEnemyBar(s);
    // CORREÇÃO: Olha apenas no eixo Y para não inclinar e entrar no chão
    s.mesh.lookAt(player.position.x, s.mesh.position.y, player.position.z);
    // Atira se estiver perto
    if (player.position.distanceTo(s.mesh.position) < (isInvisible ? 15 : 80)) {
      // Alcance aumentado
      if (Date.now() - s.lastShot > 2500) {
        s.lastShot = Date.now();
        const arrow = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.1, 0.6),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        arrow.position.copy(s.mesh.position).y += 1.0;
        arrow.lookAt(player.position);
        scene.add(arrow);
        flechas.push({
          mesh: arrow,
          vel: new THREE.Vector3(0, 0, 0.7).applyQuaternion(arrow.quaternion),
          isEnemy: true,
        });
        tocarSom("tiro");
      }

      // Movimentação do Orc (Kiting/Patrulha)
      const dist = player.position.distanceTo(s.mesh.position);
      if (dist > 25) {
        s.mesh.translateZ(0.06); // Aproxima se longe
      } else if (dist < 15) {
        s.mesh.translateZ(-0.04); // Recua se muito perto
      } else {
        s.mesh.translateX(Math.sin(Date.now() * 0.002) * 0.03); // Strafe
      }
    }
    // Colisão com flechas do jogador
    flechas.forEach((f, fi) => {
      if (!f.isEnemy && f.mesh.position.distanceTo(s.mesh.position) < 3.0) {
        s.hp -= 35;
        tocarSom("impacto");
        scene.remove(f.mesh);
        flechas.splice(fi, 1);
        if (s.hp <= 0) {
          s.active = false;
          scene.remove(s.mesh);
          if (s.bar) s.bar.remove();

          // Drop de Orc (Vida E Flecha)
          const dropH = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.5, 0.5),
            new THREE.MeshBasicMaterial({ color: 0xff0000 })
          );
          dropH.position.copy(s.mesh.position);
          scene.add(dropH);
          drops.push({ mesh: dropH, type: "health" });

          const dropA = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.5, 0.5),
            new THREE.MeshBasicMaterial({ color: 0xffff00 })
          );
          dropA.position
            .copy(s.mesh.position)
            .add(new THREE.Vector3(0.5, 0, 0));
          scene.add(dropA);
          drops.push({ mesh: dropA, type: "arrow" });
          triggerCheckpoint();
          unlockBestiary("shooter"); // Desbloqueia Orc
        }
      }
    });
  });

  // Lógica dos Espiões (Novo)
  spies.forEach((s, i) => {
    if (!s.active) return;

    // Sempre encara o jogador
    s.mesh.lookAt(player.position);

    const dist = player.position.distanceTo(s.mesh.position);
    const dirToSpy = new THREE.Vector3()
      .subVectors(s.mesh.position, player.position)
      .normalize();
    const playerDir = new THREE.Vector3(0, 0, -1).applyQuaternion(
      player.quaternion
    );
    const dot = playerDir.dot(dirToSpy); // 1.0 = olhando diretamente

    // Desaparece se o jogador chegar perto ou olhar fixamente de média distância
    if (dist < 25 || (dist < 60 && dot > 0.95)) {
      s.active = false;
      scene.remove(s.mesh);
      spies.splice(i, 1);

      // Efeito de Fumaça (Vanish)
      const count = graphicsQuality === "low" ? 5 : 15;
      for (let k = 0; k < count; k++) {
        const p = new THREE.Mesh(
          particleGeoms.medium,
          new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true })
        );
        p.position
          .copy(s.mesh.position)
          .add(
            new THREE.Vector3(
              Math.random() - 0.5,
              Math.random() * 2,
              Math.random() - 0.5
            )
          );
        scene.add(p);
        particles.push({
          mesh: p,
          vel: new THREE.Vector3(0, 0.1 + Math.random() * 0.1, 0),
          life: 1.5,
        });
      }

      tocarSom("swoosh");
      tocarSom("risada");

      // Legenda Narrativa
      const leg = document.getElementById("legenda");
      leg.innerText = '"Tenho a impressão de que estou sendo vigiado..."';
      leg.style.fontStyle = "italic";
      leg.style.color = "#aaa"; // Cinza para indicar pensamento/dúvida

      // Limpa a legenda após alguns segundos
      setTimeout(() => {
        if (leg.innerText.includes("vigiado")) {
          leg.innerText = "";
          leg.style.fontStyle = "normal";
          leg.style.color = "#f0e68c";
        }
      }, 4000);
    }
  });

  // Lógica dos Lobos (Pulo e Ataque)
  wolves.forEach((w) => {
    if (!w.active) return;
    updateEnemyBar(w);
    if (w.stunnedUntil && Date.now() < w.stunnedUntil) return; // Lobo atordoado

    // Física
    w.mesh.position.add(w.velocity);
    if (w.mesh.position.y > 0) {
      w.velocity.y -= 0.025; // Gravidade
    } else {
      w.mesh.position.y = 0;
      w.velocity.set(0, 0, 0);
      if (w.state === "jumping") w.state = "chase";
    }

    // Colisão com flechas
    flechas.forEach((f, fi) => {
      if (!f.isEnemy && f.mesh.position.distanceTo(w.mesh.position) < 3.0) {
        w.hp -= 35;
        tocarSom("impacto");
        scene.remove(f.mesh);
        flechas.splice(fi, 1);
      }
    });

    const dist = player.position.distanceTo(w.mesh.position);

    // IA
    if (w.state === "chase" && dist < (isInvisible ? 8 : 60)) {
      // Alcance aumentado
      w.mesh.lookAt(player.position);
      if (dist > 8) {
        // Flanquear (Cercar o jogador)
        if (dist < 25) {
          w.mesh.translateX(0.08 * w.flankDir);
        }
        w.mesh.translateZ(0.14); // Corre rápido
        // Animação de Corrida
        const wolfCycle = Date.now() * 0.02;
        w.parts.pFE.rotation.x = Math.sin(wolfCycle) * 0.8;
        w.parts.pTD.rotation.x = Math.sin(wolfCycle) * 0.8;
        w.parts.pFD.rotation.x = Math.cos(wolfCycle) * 0.8;
        w.parts.pTE.rotation.x = Math.cos(wolfCycle) * 0.8;
      } else if (dist < 8 && Math.random() < 0.03) {
        // Pulo de Ataque (Investida Frontal)
        w.state = "jumping";
        w.velocity.y = 0.25; // Arco mais baixo
        w.velocity.add(
          new THREE.Vector3(0, 0, 1.2).applyQuaternion(w.mesh.quaternion)
        ); // Impulso forte para frente
        tocarSom("rugido");
      }
    }

    // Dano no Player
    if (dist < 1.5 && !esquivando) {
      aplicarDano(5, 0.3, w);
      // Empurrão leve
      const push = w.mesh.position
        .clone()
        .sub(player.position)
        .normalize()
        .multiplyScalar(2);
      w.mesh.position.add(push);
    }

    // Morte
    if (w.hp <= 0) {
      w.active = false;
      scene.remove(w.mesh);
      if (w.bar) w.bar.remove();

      // Drop Lobo (Vida)
      const dropMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.5, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
      );
      dropMesh.position.copy(w.mesh.position);
      scene.add(dropMesh);
      drops.push({ mesh: dropMesh, type: "health" });
      triggerCheckpoint();
      unlockBestiary("wolf"); // Desbloqueia Lobo
    }
  });

  // Lógica dos Minions
  minions.forEach((m) => {
    if (!m.active) return;
    updateEnemyBar(m);
    if (m.stunnedUntil && Date.now() < m.stunnedUntil) return; // Minion atordoado
    // Colisão com flechas
    flechas.forEach((f, fi) => {
      if (!f.isEnemy && f.mesh.position.distanceTo(m.mesh.position) < 3.0) {
        m.hp -= 35;
        tocarSom("impacto");
        scene.remove(f.mesh);
        flechas.splice(fi, 1);
      }
    });

    // IA Simples (Persegue se perto)
    const dist = player.position.distanceTo(m.mesh.position);
    if (dist < (isInvisible ? 5 : 40) && dist > 1.5) {
      // Alcance aumentado
      m.mesh.lookAt(player.position);
      m.mesh.translateZ(0.08);
      // Animação Minion
      const walkCycle = Date.now() * 0.015;
      m.parts.pernaE.rotation.x = Math.sin(walkCycle) * 0.8;
      m.parts.pernaD.rotation.x = Math.cos(walkCycle) * 0.8;
      m.parts.bracoE.rotation.x = Math.cos(walkCycle) * 0.8;
      m.parts.bracoD.rotation.x = Math.sin(walkCycle) * 0.8;
    }
    // Dano no player
    if (dist < 1.5) {
      aplicarDano(0.5, 0.2, m);
    }

    // Morte
    if (m.hp <= 0) {
      m.active = false;
      scene.remove(m.mesh);
      if (m.bar) m.bar.remove();
      minionsMortos++;

      // Drops Goblin (Vida)
      const dropMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.5, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
      );
      dropMesh.position.copy(m.mesh.position);
      scene.add(dropMesh);
      drops.push({ mesh: dropMesh, type: "health" });
      triggerCheckpoint();
      unlockBestiary("minion"); // Desbloqueia Goblin
    }
  });

  // Coletar Drops
  drops.forEach((d, i) => {
    d.mesh.rotation.y += 0.05;
    if (player.position.distanceTo(d.mesh.position) < 2) {
      tocarSom("pista"); // Som de coleta
      if (d.type === "arrow") {
        ammoNormal += 5;
        atualizarHUDMunicao();
      } else {
        // Coleta de poção de vida (antigo drop de cura instantânea)
        numHealthPotions++;
        if (document.getElementById("hp-pot-count"))
          document.getElementById("hp-pot-count").innerText = numHealthPotions;
      }
      scene.remove(d.mesh);
      drops.splice(i, 1);
    }
  });

  // Atualizar Chuva
  const rPositions = rainSystem.geometry.attributes.position.array;
  for (let i = 0; i < rainCount; i++) {
    rPositions[i * 3 + 1] -= rainVel[i]; // Queda Y
    if (rPositions[i * 3 + 1] < 0) {
      rPositions[i * 3 + 1] = 60;
      rPositions[i * 3] = player.position.x + (Math.random() - 0.5) * 120; // Respawn perto do player X
      rPositions[i * 3 + 2] = player.position.z + (Math.random() - 0.5) * 120; // Respawn perto do player Z
    }
  }
  rainSystem.geometry.attributes.position.needsUpdate = true;

  // Trovões Aleatórios
  if (Math.random() < 0.001) {
    // Chance baixa a cada frame
    tocarSom("trovao");
  }

  // Condições de fim
  if (vida <= 0) {
    jogoAtivo = false;
    document.exitPointerLock();
    document.getElementById("game-over").style.visibility = "visible";
    document.getElementById("game-over").style.opacity = "1";
    tocarMusica("derrota");
  } else if (inimigoVida <= 0 && !cenaFinal) {
    if (!bossDying) {
      bossDying = true;
      bossDeathTimer = Date.now();
      tocarSom("rugido");
      // Oculta UI do Boss
      document.getElementById("inimigo-vida-barra").style.display = "none";
      document.getElementById("boss-floating-bar").style.display = "none";
      document.getElementById("seta-inimigo").style.display = "none";
    }

    const elapsed = Date.now() - bossDeathTimer;

    // 1. Animação de Queda (1.5s)
    if (elapsed < 1500) {
      const t = elapsed / 1500;
      enemyGroup.rotation.x = (-Math.PI / 2) * t; // Cai para trás/frente
      if (elapsed > 1200 && screenShake < 0.5) {
        screenShake = 1.0; // Impacto no chão
        tocarSom("impacto");
      }
    }
    // 2. Espera no chão (até 3.5s)
    else if (elapsed < 3500) {
      enemyGroup.rotation.x = -Math.PI / 2;
      enemyGroup.position.y = 0.2;
    }
    // 3. Fade Out para Preto (até 4.5s)
    else if (elapsed < 4500) {
      const overlay = document.getElementById("flash-overlay");
      overlay.style.backgroundColor = "black";
      overlay.style.transition = "opacity 1s";
      overlay.style.opacity = "1";
    }
    // 4. Corte para Cena Final
    else {
      setupFinalScene();
      // Fade In
      const overlay = document.getElementById("flash-overlay");
      setTimeout(() => {
        overlay.style.opacity = "0";
        setTimeout(() => {
          overlay.style.backgroundColor = "white";
        }, 1000);
      }, 100);
    }

    updateCamera(false, false);
    renderer.render(scene, camera);
    return;
  }

  updateCamera(isMoving, isSprinting);
  renderer.render(scene, camera);
}
animate();
