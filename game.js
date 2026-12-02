import * as THREE from "three";
import {
  setupPrologue,
  updatePrologue,
  handlePrologueInteraction,
  checkTargetHit,
} from "./js/prologue.js";
import { createClues, setupForest } from "./js/forest.js";

// --- FUNÇÃO GERADORA DE ÁUDIO ---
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
  crouch: "ControlLeft",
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
let nomeVilao = "O Estranho"; // Identidade oculta de Varek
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
  } else if (tipo === "cansado") {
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
    criarOscilador(200, 0.05, 2.0, "sine", 100);
  } else if (tipo === "risada") {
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
let backgroundAudio = null;

function tocarMusica(tipo) {
  clearTimeout(stopTimeout);
  musicOscs.forEach((o) => {
    try {
      o.stop();
    } catch (e) {}
  });
  musicOscs = [];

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

  let urlMp3 = null;
  let loop = true;

  if (tipo === "menu") {
    urlMp3 = "audio/inicio.mp3";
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
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.linearRampToValueAtTime(0.6, now + 1.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 5.0);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(musicGain);
    noise.start();
    musicOscs.push(noise);
  } else if (tipo === "vitoria") {
    urlMp3 = "audio/vitoria.mp3";
    loop = false;
  } else if (tipo === "derrota") {
    urlMp3 = "audio/derrota.mp3";
    loop = false;
  } else if (tipo === "jogo") {
    musicGain.gain.setValueAtTime(0, now);
    musicGain.gain.linearRampToValueAtTime(0.04, now + 3);
    criarOsc(70, "sine");
    criarOsc(72, "sine");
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
    urlMp3 = "audio/boss.mp3";
  }

  if (urlMp3) {
    musicGain.gain.setValueAtTime(0, now);
    backgroundAudio = new Audio(urlMp3);
    backgroundAudio.loop = loop;

    if (tipo === "menu") {
      backgroundAudio.volume = 0;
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
  fogParticles.forEach((p) => (p.mesh.visible = !isLow));
  rainSystem.geometry.setDrawRange(0, isLow ? 400 : 2000);
  if (isLow) {
    scene.fog.density = 0.01;
  } else {
    const progress = pistasAchadas / pObjetos.length;
    scene.fog.density = 0.02 + progress * 0.04;
  }
};

const dialogueOverlay = document.createElement("div");
dialogueOverlay.id = "dialogue-overlay";
document.body.appendChild(dialogueOverlay);

const alertContainer = document.createElement("div");
alertContainer.id = "beron-alert-container";
alertContainer.innerHTML =
  '<div id="beron-alert-fill"></div><div style="text-align:center; color:#fff; font-size:12px; margin-top:2px;">Nível de Ruído</div>';
document.body.appendChild(alertContainer);

window.abrirConfig = (origem) => {
  configReturnTo = origem;
  if (origem === "pause") {
    document.getElementById("menu-pausa").style.display = "none";
  }
  const telaConfig = document.getElementById("tela-config");
  telaConfig.style.display = "flex";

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
    configMain.insertBefore(row, configMain.children[1]);
  }

  configMain.style.display = "flex";
  document.getElementById("config-controls").style.display = "none";

  const blurOverlay = document.getElementById("blur-overlay");
  blurOverlay.style.backgroundColor = "rgba(0, 0, 0, 0.85)";
  blurOverlay.style.backdropFilter = "blur(5px)";
  blurOverlay.style.zIndex = "1990";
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

  const blurOverlay = document.getElementById("blur-overlay");
  blurOverlay.style.backgroundColor = "transparent";
  blurOverlay.style.backdropFilter = "none";
  blurOverlay.style.zIndex = "8";
};

window.configurarTecla = (acao) => {
  acaoSendoConfigurada = acao;
  gerarListaTeclas();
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
    crouch: "Agachar",
    swap: "Trocar Arma",
    reload: "Mudar Flecha",
    journal: "Diário",
    interact: "Interagir",
    useHealthPotion: "Poção Vida",
    useStaminaPotion: "Poção Energia",
  };

  const getMouseIcon = (side) => {
    const c = "#d4af37";
    const fL = side === "left" ? c : "none";
    const fR = side === "right" ? c : "none";
    return `<svg width="24" height="36" viewBox="0 0 24 36" style="vertical-align: middle;">
            <path d="M2 14 V 24 A 10 10 0 0 0 22 24 V 14 Z" fill="none" stroke="${c}" stroke-width="2"/>
            <path d="M2 14 V 10 A 10 10 0 0 1 12 2 V 14 Z" fill="" stroke="" stroke-width="2"/>
            <path d="M12 14 V 2 A 10 10 0 0 1 22 10 V 14 Z" fill="" stroke="" stroke-width="2"/>
        </svg>`;
  };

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
    if (acao === "interact") continue;
    const row = document.createElement("div");
    row.className = "config-row";

    const label = document.createElement("span");
    label.innerText = nomesAmigaveis[acao] || acao;

    const btn = document.createElement("button");
    btn.className =
      "key-btn" + (acaoSendoConfigurada === acao ? " waiting" : "");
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
let armaAtual = "adaga";
let minionsMortos = 0;
let velocityY = 0;
let journalOpen = false;
let lendoPista = false,
  bossSequencePending = false;
let introAnimation = false;
let stamina = 100;
let podeAtirar = true;
let arrowType = "normal";
let ammoNormal = 20;
let ammoBlack = 0;
const tempoRecargaArco = 800;
let bloqueando = false;
let mirando = false;
let parryWindow = 0;
let parryCooldown = 0;
let bossStunnedUntil = 0;
let pistasAchadas = 0,
  bossAtivo = false;
let esquivando = false,
  cooldownEsquiva = false;
let screenShake = 0;
let hitStopFrame = 0;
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
let bossLairGroup = null;
let mentorSpiritMesh = null;
let isChargingBow = false;
let chargeStartTime = 0;
let graphicsQuality = "high";
let prologueActive = false;
let isDialoguing = false;
let dialogueQueue = [];
let beronGroup = null;
let mapPhase = 0;
let isCrouching = false;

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

const particleGeoms = {
  tiny: new THREE.BoxGeometry(0.03, 0.03, 0.03),
  magic: new THREE.BoxGeometry(0.05, 0.05, 0.05),
  small: new THREE.BoxGeometry(0.1, 0.1, 0.1),
  medium: new THREE.BoxGeometry(0.15, 0.15, 0.15),
  large: new THREE.BoxGeometry(0.2, 0.2, 0.2),
  xlarge: new THREE.BoxGeometry(0.3, 0.3, 0.3),
};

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
scene.fog = new THREE.FogExp2(0x010301, 0.02);
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x151515));
const lanterna = new THREE.SpotLight(0xffffff, 150, 80, Math.PI / 4, 0.6);
scene.add(lanterna, lanterna.target);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 1000),
  new THREE.MeshStandardMaterial({ color: 0x050505 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -300;
scene.add(ground);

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
    30 - Math.random() * 500,
  );
  mesh.rotation.set(Math.random(), Math.random(), Math.random());
  scene.add(mesh);
  fogParticles.push({
    mesh,
    speed: (Math.random() - 0.5) * 0.04,
    rot: (Math.random() - 0.5) * 0.006,
  });
}

for (let z = 30; z > -500; z -= 8) {
  const criarArvore = (x) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.4, 3),
      new THREE.MeshStandardMaterial({ color: 0x1a0f0a }),
    );
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(2, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x041004 }),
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

const player = new THREE.Group();

const matSkin = new THREE.MeshStandardMaterial({ color: 0xffd1a4 });
const matTunic = new THREE.MeshStandardMaterial({ color: 0x2e8b57 });
const matPants = new THREE.MeshStandardMaterial({ color: 0x3e2723 });
const matBoots = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
const matHair = new THREE.MeshStandardMaterial({ color: 0xdddd00 });

const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.25), matTunic);
corpo.position.y = 0.9;

const cabecaGroup = new THREE.Group();
const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.3), matSkin);

const cabelo = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), matHair);
cabelo.position.y = 0.18;

const orelhaGeo = new THREE.ConeGeometry(0.05, 0.15, 4);
const orelhaE = new THREE.Mesh(orelhaGeo, matSkin);
orelhaE.position.set(-0.16, 0, 0);
orelhaE.rotation.z = 1.2;
const orelhaD = new THREE.Mesh(orelhaGeo, matSkin);
orelhaD.position.set(0.16, 0, 0);
orelhaD.rotation.z = -1.2;

cabecaGroup.add(cabeca, cabelo, orelhaE, orelhaD);
cabecaGroup.position.y = 1.45;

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

const aljava = new THREE.Mesh(
  new THREE.BoxGeometry(0.25, 0.5, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x8b4513 }),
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
  aljava,
);
player.position.y = 0.3;
const luzJogador = new THREE.PointLight(0xffffff, 1.5, 5);
luzJogador.position.y = 2;
player.add(luzJogador);
scene.add(player);

const arcoGroup = new THREE.Group();
const arcoCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(0, -0.7, 0.2),
  new THREE.Vector3(0, 0, -0.2),
  new THREE.Vector3(0, 0.7, 0.2),
);
const arcoGeo = new THREE.TubeGeometry(arcoCurve, 20, 0.03, 8, false);
const arcoMat = new THREE.MeshStandardMaterial({
  color: 0x5c4033,
  roughness: 0.8,
});
const arcoMesh = new THREE.Mesh(arcoGeo, arcoMat);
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
  }),
);
lamina.rotation.x = Math.PI / 2;
lamina.position.z = -0.25;
const guarda = new THREE.Mesh(
  new THREE.BoxGeometry(0.25, 0.04, 0.08),
  new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6 }),
);
const cabo = new THREE.Mesh(
  new THREE.CylinderGeometry(0.03, 0.04, 0.25, 8),
  new THREE.MeshStandardMaterial({ color: 0x3e2723 }),
);
cabo.rotation.x = Math.PI / 2;
cabo.position.z = 0.15;
const pomo = new THREE.Mesh(
  new THREE.SphereGeometry(0.05, 8, 8),
  new THREE.MeshStandardMaterial({ color: 0xd4af37 }),
);
pomo.position.z = 0.3;
adagaGroup.add(lamina, guarda, cabo, pomo);
adagaGroup.position.set(0.13, -0.65, -0.6);
adagaGroup.visible = true;
armRGroup.add(adagaGroup);

const enemyGroup = new THREE.Group();

const eCorpo = new THREE.Mesh(
  new THREE.BoxGeometry(1.8, 2.2, 1.2),
  new THREE.MeshStandardMaterial({ color: 0x2a0a0a }),
);
eCorpo.position.y = 1.1;

const eCabeca = new THREE.Mesh(
  new THREE.BoxGeometry(0.9, 0.9, 0.9),
  new THREE.MeshStandardMaterial({ color: 0x555555 }),
);
eCabeca.position.y = 2.6;

const eOlhoE = new THREE.Mesh(
  new THREE.BoxGeometry(0.15, 0.1, 0.1),
  new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false }),
);
eOlhoE.position.set(-0.2, 2.65, 0.46);
const eOlhoD = eOlhoE.clone();
eOlhoD.position.set(0.2, 2.65, 0.46);

const eChifreE = new THREE.Mesh(
  new THREE.ConeGeometry(0.1, 0.6, 8),
  new THREE.MeshStandardMaterial({ color: 0xdddddd }),
);
eChifreE.position.set(-0.5, 3.0, 0);
eChifreE.rotation.z = 0.5;
const eChifreD = eChifreE.clone();
eChifreD.position.set(0.5, 3.0, 0);
eChifreD.rotation.z = -0.5;

const eBracoGeo = new THREE.BoxGeometry(0.5, 1.8, 0.5);
const eBracoE = new THREE.Mesh(
  eBracoGeo,
  new THREE.MeshStandardMaterial({ color: 0x3a1a1a }),
);
eBracoE.position.set(-1.2, 1.8, 0);
const eBracoD = new THREE.Mesh(
  eBracoGeo,
  new THREE.MeshStandardMaterial({ color: 0x3a1a1a }),
);
eBracoD.position.set(1.2, 1.8, 0);

const machadoGroup = new THREE.Group();
const caboMachado = new THREE.Mesh(
  new THREE.CylinderGeometry(0.08, 0.08, 3),
  new THREE.MeshStandardMaterial({ color: 0x4a3c31 }),
);
caboMachado.position.y = 0.5;
const laminaMachado = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.0, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 }),
);
laminaMachado.position.set(0, 1.5, 0);
machadoGroup.add(caboMachado, laminaMachado);
machadoGroup.position.set(0, -0.8, 0.5);
machadoGroup.rotation.x = Math.PI / 2;
eBracoD.add(machadoGroup);

const ePernaGeo = new THREE.BoxGeometry(0.6, 1.2, 0.6);
const ePernaE = new THREE.Mesh(
  ePernaGeo,
  new THREE.MeshStandardMaterial({ color: 0x1a0505 }),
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
  ePernaD,
);
enemyGroup.position.set(0, 0, -650);

const collar = new THREE.Mesh(
  new THREE.TorusGeometry(0.55, 0.08, 8, 16),
  new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8 }),
);
collar.rotation.x = Math.PI / 2;
collar.position.y = 2.2;
enemyGroup.add(collar);

const bossEyeLight = new THREE.PointLight(0xff0000, 2, 5);
bossEyeLight.position.set(0, 2.65, 0.6);
enemyGroup.add(bossEyeLight);

enemyGroup.visible = false;
scene.add(enemyGroup);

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

  if (enemy.hp >= enemy.maxHp) {
    enemy.bar.style.display = "none";
    return;
  }

  const headPos = enemy.mesh.position
    .clone()
    .add(new THREE.Vector3(0, enemy.heightOffset, 0));
  headPos.project(camera);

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

const bossParts = {
  armL: eBracoE,
  armR: eBracoD,
  legL: ePernaE,
  legR: ePernaD,
};

const criarMinion = (x, y, z) => {
  const g = new THREE.Group();

  const corpo = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.8, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x2e8b57 }),
  );
  corpo.position.y = 0.7;

  const cabeca = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x3cb371 }),
  );
  cabeca.position.y = 1.3;

  const olhoGeo = new THREE.BoxGeometry(0.08, 0.08, 0.05);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xffff00, fog: false });
  const olhoE = new THREE.Mesh(olhoGeo, olhoMat);
  olhoE.position.set(-0.1, 1.35, 0.22);
  const olhoD = new THREE.Mesh(olhoGeo, olhoMat);
  olhoD.position.set(0.1, 1.35, 0.22);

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

[
  [-5, 0, -150],
  [5, 0, -155],
  [0, 0, -160],
].forEach((pos) => minions.push(criarMinion(...pos)));

const criarAtirador = (x, y, z) => {
  const g = new THREE.Group();

  const matSkin = new THREE.MeshStandardMaterial({ color: 0x4a5d23 });
  const matArmor = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });

  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.5), matArmor);
  corpo.position.y = 0.9;
  const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), matSkin);
  cabeca.position.y = 1.65;

  const olhoGeo = new THREE.BoxGeometry(0.08, 0.05, 0.02);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false });
  const olhoE = new THREE.Mesh(olhoGeo, olhoMat);
  olhoE.position.set(-0.12, 1.7, 0.28);
  const olhoD = new THREE.Mesh(olhoGeo, olhoMat);
  olhoD.position.set(0.12, 1.7, 0.28);

  const arco = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.4),
    new THREE.MeshBasicMaterial({ color: 0x3b2e25 }),
  );
  arco.rotation.z = Math.PI / 2;
  arco.position.set(0.4, 1.3, 0.5);

  g.add(corpo, cabeca, olhoE, olhoD, arco);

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

const criarLobo = (x, y, z) => {
  const g = new THREE.Group();
  const matLobo = new THREE.MeshStandardMaterial({ color: 0x4a4a4a });

  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.0), matLobo);
  corpo.position.y = 0.5;
  const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.5), matLobo);
  cabeca.position.set(0, 0.8, 0.6);

  const olhoGeo = new THREE.BoxGeometry(0.06, 0.06, 0.02);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xff3300, fog: false });
  const olhoE = new THREE.Mesh(olhoGeo, olhoMat);
  olhoE.position.set(-0.1, 0.9, 0.9);
  const olhoD = new THREE.Mesh(olhoGeo, olhoMat);
  olhoD.position.set(0.1, 0.9, 0.9);

  const focinho = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2a }),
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

const criarEspiao = (x, y, z) => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 1.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 1.0 }),
  );
  body.position.y = 0.9;
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x050505 }),
  );
  hood.position.y = 1.6;

  g.add(body, hood);
  g.position.set(x, y, z);
  scene.add(g);

  return { mesh: g, active: true };
};

[
  [15, 0, -90],
  [-25, 4, -220],
  [35, 0, -400],
].forEach((pos) => spies.push(criarEspiao(...pos)));

let pObjetos = [];

const criarCovilBoss = (x, z) => {
  const g = new THREE.Group();

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(35, 64),
    new THREE.MeshStandardMaterial({
      color: 0x1c2526,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.05;
  g.add(floor);

  const stoneGeo = new THREE.DodecahedronGeometry(1, 0);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x222222,
    roughness: 0.6,
    emissive: 0x00ffff,
    emissiveIntensity: 0.4,
  });

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const r = 22;
    const stone = new THREE.Mesh(stoneGeo, stoneMat);

    stone.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    stone.scale.set(
      2 + Math.random(),
      5 + Math.random() * 3,
      2 + Math.random(),
    );
    stone.position.y = stone.scale.y / 2;
    stone.rotation.set(
      (Math.random() - 0.5) * 0.5,
      Math.random() * Math.PI,
      (Math.random() - 0.5) * 0.5,
    );
    g.add(stone);

    const light = new THREE.PointLight(0x00ffff, 0.6, 15);
    light.position.copy(stone.position).add(new THREE.Vector3(0, 2, 0));
    g.add(light);
  }

  const altarBase = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 5, 1.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x111111 }),
  );
  altarBase.position.y = 0.6;

  const altarTop = new THREE.Mesh(
    new THREE.BoxGeometry(3, 0.5, 3),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0a }),
  );
  altarTop.position.y = 1.45;

  g.add(altarBase, altarTop);

  g.position.set(x, 0, z);
  scene.add(g);
  return g;
};

bossLairGroup = criarCovilBoss(0, -600);
bossLairGroup.visible = false;

const bossDot = document.createElement("div");
bossDot.className = "minimap-dot";
bossDot.style.backgroundColor = "#ff0000";
bossDot.style.width = "8px";
bossDot.style.height = "8px";
bossDot.style.display = "none";
document.getElementById("minimap").appendChild(bossDot);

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
  mesh.visible = false;
  const light = new THREE.PointLight(0x00ffff, 5, 8);
  light.position.copy(mesh.position);
  scene.add(light);
  light.visible = false;

  const dot = document.createElement("div");
  dot.className = "minimap-dot";
  dot.style.backgroundColor = "#00ffff";
  dot.style.width = "4px";
  dot.style.height = "4px";
  dot.style.display = "none";
  document.getElementById("minimap").appendChild(dot);
  potions.push({ mesh, light, dot, originalY: pos[1], collected: false });
});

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
    ash.style.animationDuration = Math.random() * 5 + 5 + "s";
    menu.appendChild(ash);
    setTimeout(() => {
      ash.remove();
    }, 10000);
  }, 150);
};
startAshEffect();

function adicionarEntradaDiario(titulo, texto) {
  const entry = document.createElement("li");
  const titleDiv = document.createElement("div");
  titleDiv.className = "journal-entry-title";
  titleDiv.innerText = "➤ " + titulo;

  const textDiv = document.createElement("div");
  textDiv.className = "journal-entry-text";
  textDiv.innerHTML = texto;
  textDiv.style.display = "none";

  titleDiv.onclick = () => {
    const isHidden = textDiv.style.display === "none";
    textDiv.style.display = isHidden ? "block" : "none";
    titleDiv.innerText = (isHidden ? "▼ " : "➤ ") + titulo;
    tocarSom("pergaminho");
  };

  entry.appendChild(titleDiv);
  entry.appendChild(textDiv);
  document.getElementById("journal-entries").appendChild(entry);

  const leg = document.getElementById("legenda");
  leg.innerText = "Diário Atualizado";
  leg.style.color = "#d4af37";
  leg.style.display = "block";
  tocarSom("escrever");
  setTimeout(() => {
    if (leg.innerText === "Diário Atualizado") leg.style.display = "none";
  }, 3000);
}

function startDialogue(lines) {
  dialogueQueue = lines;
  isDialoguing = true;
  document.exitPointerLock();
  document.getElementById("dialogue-overlay").style.display = "block";
  advanceDialogue();
}

function advanceDialogue() {
  if (dialogueQueue.length === 0) {
    isDialoguing = false;
    document.getElementById("dialogue-overlay").style.display = "none";
    document.body.requestPointerLock();
    return;
  }
  const line = dialogueQueue.shift();
  document.getElementById("dialogue-overlay").innerHTML =
    `<div class="dialogue-name">${line.name}</div><div class="dialogue-text">${line.text}</div><div style="text-align:right; font-size:14px; color:#888; margin-top:10px;">[ESPAÇO] Continuar</div>`;
}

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

  const menu = document.getElementById("menu-inicial");
  menu.style.background = "rgba(0, 0, 0, 0.8)";
  menu.style.border = "none";
};

window.iniciarJogoReal = () => {
  console.log("--- INICIANDO JOGO ---");

  try {
    // 1. Limpeza total do Menu e Cinzas
    if (ashInterval) clearInterval(ashInterval);
    document.querySelectorAll(".ash").forEach((a) => a.remove());

    // 2. Parar áudio do Menu
    if (backgroundAudio) {
      backgroundAudio.pause();
      backgroundAudio.currentTime = 0;
      backgroundAudio = null;
    }
    pararMusica();

    // 3. Forçar o "display: none" em todos os overlays de menu
    const menuContainer = document.getElementById("menu-inicial");
    const telaTitulo = document.getElementById("tela-titulo");
    const telaInstrucoes = document.getElementById("tela-instrucoes");

    if (menuContainer) menuContainer.style.display = "none";
    if (telaTitulo) telaTitulo.style.display = "none";
    if (telaInstrucoes) telaInstrucoes.style.display = "none";

    // 4. Iniciar estados do Jogo
    window.jogoIniciado = true;
    introAnimation = true;

    // 5. Resetar Câmera para uma posição visível (perto do chão)
    // Ajustado para altura dos olhos (1.6) e atrás do player (4) para evitar "vista de cima"
    camera.position.set(0, 1.6, 4);
    camera.lookAt(0, 1.5, -10); // Olha para o horizonte/Beron, não para o chão
    scene.background = new THREE.Color(0x010301);
    scene.fog.color.setHex(0x010301);

    // DIAGNÓSTICO: Verificar se objetos essenciais existem
    console.log("Câmera definida em:", camera.position);
    console.log("Player existe?", !!player, "Posição:", player.position);
    console.log("Total de objetos na cena:", scene.children.length);
    if (scene.children.length < 5) {
      console.warn(
        "ALERTA: Cena parece vazia! Verifique a criação dos objetos.",
      );
    }

    // 6. Mostrar a Interface do Usuário (HUD)
    document.getElementById("interface").style.display = "block";
    document.getElementById("legenda").style.display = "block";

    // 7. Preparar contexto e RODAR o Prólogo
    console.log("Criando pistas...");
    pObjetos = createClues(scene);

    // Ocultar pistas da floresta inicialmente (Critical for prologue)
    if (pObjetos && pObjetos.length > 0) {
      pObjetos.forEach((p) => {
        p.mesh.visible = false;
        p.luz.visible = false;
        p.beacon.visible = false;
        p.dot.style.display = "none";
      });
    } else {
      console.error("ERRO: createClues não retornou pistas!");
    }

    // Garantir que inimigos estejam ocultos ao iniciar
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

    const ctx = {
      scene,
      player,
      camera,
      tocarSom,
      startDialogue,
      adicionarEntradaDiario,
      keyMap,
      keys,
      arcoGroup,
      adagaGroup,
      atualizarHUDMunicao,
      pObjetos,
      isMoving: false,
      isCrouching: false,
      unlockBow: () => {
        arcoDesbloqueado = true;
        armaAtual = "arco";
        arcoGroup.visible = true;
        adagaGroup.visible = false;
        document.getElementById("crosshair").style.display = "block";
        atualizarHUDMunicao();
      },
      lockBow: () => {
        arcoDesbloqueado = false;
        armaAtual = "adaga";
        arcoGroup.visible = false;
        adagaGroup.visible = true;
        document.getElementById("crosshair").style.display = "none";
      },
      transitionToForest: () => {
        mapPhase = 1;
        setupForest(ctx);
      },
    };
    window.gameCtx = ctx;

    // IMPORTANTE: Garantir que o Pointer Lock aconteça após o clique
    document.body.requestPointerLock();

    // Iniciar a construção do cenário do prólogo
    console.log("Iniciando Setup do Prólogo...");
    setupPrologue(ctx);

    console.log("--- JOGO INICIADO COM SUCESSO ---");
  } catch (error) {
    console.error("ERRO CRÍTICO AO INICIAR O JOGO:", error);
    alert(
      "Erro ao iniciar o jogo. Verifique o console (F12) para mais detalhes.",
    );
  }
};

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
  setTimeout(() => {
    modal.style.opacity = "1";
  }, 10);

  tocarSom("pergaminho");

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

  if (currentClueIndex === 4) {
    ammoBlack = 10;
    arrowType = "black";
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

    if (bossLairGroup) bossLairGroup.visible = true;
  }

  if (bossSequencePending) {
    iniciarBossSequence();
  }
}

function iniciarBossSequence() {
  bossSequencePending = false;
  if (musicCtx.state === "running") {
    musicGain.gain.cancelScheduledValues(musicCtx.currentTime);
    musicGain.gain.setValueAtTime(0, musicCtx.currentTime);
  }
  const flash = document.getElementById("flash-overlay");
  flash.style.transition = "opacity 0.05s";
  flash.style.opacity = "1";
  for (let i = 0; i < 80; i++) {
    if (graphicsQuality === "low" && i % 3 !== 0) continue;
    const isStone = Math.random() > 0.5;
    const p = new THREE.Mesh(
      particleGeoms.large,
      new THREE.MeshBasicMaterial({
        color: isStone ? 0x555555 : 0x1a2b1a,
        transparent: true,
      }),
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
          r * Math.cos(phi),
        ),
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
  if (bloqueando && armaAtual === "adaga" && Date.now() < parryWindow) {
    tocarSom("parry");
    const count = graphicsQuality === "low" ? 5 : 15;
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(
        particleGeoms.small,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }),
      );
      const offset = new THREE.Vector3(
        Math.random() - 0.5,
        1.3 + (Math.random() - 0.5),
        -0.8,
      ).applyQuaternion(player.quaternion);
      spark.position.copy(player.position).add(offset);
      scene.add(spark);
      particles.push({
        mesh: spark,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5,
        ),
        life: 0.4,
      });
    }

    if (attacker) {
      if (attacker === "boss") {
        bossStunnedUntil = Date.now() + 2000;
        enemyGroup.position.addScaledVector(
          new THREE.Vector3(0, 0, 1).applyQuaternion(player.quaternion),
          2,
        );
      } else if (typeof attacker === "object") {
        attacker.stunnedUntil = Date.now() + 2000;
        attacker.mesh.position.addScaledVector(
          new THREE.Vector3(0, 0, 1).applyQuaternion(player.quaternion),
          1.5,
        );
      }
    }
    return;
  }

  if (bloqueando && armaAtual === "adaga") {
    qtd *= 0.3;
    shake *= 0.5;
    tocarSom("impacto");

    const count = graphicsQuality === "low" ? 3 : 8;
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(
        particleGeoms.small,
        new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true }),
      );
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        1.3 + (Math.random() - 0.5) * 0.3,
        -0.8,
      ).applyQuaternion(player.quaternion);
      spark.position.copy(player.position).add(offset);
      scene.add(spark);
      particles.push({
        mesh: spark,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.2,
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

  let dx = 0,
    dz = 0;
  if (keys[keyMap.forward]) dz -= 1;
  if (keys[keyMap.backward]) dz += 1;
  if (keys[keyMap.left]) dx -= 1;
  if (keys[keyMap.right]) dx += 1;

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
    document.getElementById("ammo-display").innerText = `Flechas: `;
    document.getElementById("ammo-display").style.color = "#ffd700";
  } else {
    document.getElementById("ammo-display").innerText = `Flechas Negras: /10`;
    document.getElementById("ammo-display").style.color = "#a020f0";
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
  podeAtirar = true;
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

  ammoNormal = 20;
  if (typeof pObjetos !== "undefined" && pObjetos[4] && pObjetos[4].achada) {
    ammoBlack = 10;
  }
  atualizarHUDMunicao();

  document.getElementById("vida-cheia").style.width = "100%";
  document.getElementById("stamina-cheia").style.width = "100%";

  player.position.copy(lastCheckpointPos);
  player.rotation.set(0, 0, 0);

  tocarSom("pista");
  const count = graphicsQuality === "low" ? 20 : 60;
  for (let i = 0; i < count; i++) {
    const pm = new THREE.Mesh(
      particleGeoms.medium,
      new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true }),
    );

    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 4 + Math.random() * 2;

    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta) + 1.5;
    const z = r * Math.cos(phi);

    pm.position.copy(lastCheckpointPos).add(new THREE.Vector3(x, y, z));
    scene.add(pm);

    const target = lastCheckpointPos.clone().add(new THREE.Vector3(0, 1.5, 0));
    const vel = new THREE.Vector3()
      .subVectors(target, pm.position)
      .multiplyScalar(0.025);

    particles.push({ mesh: pm, vel: vel, life: 1.0 });
  }

  if (bossAtivo) {
    inimigoVida = maxInimigoVida;
    document.getElementById("inimigo-vida-cheia").style.width = "100%";
    enemyGroup.position.set(0, 0, -650);
    bossState = "chase";

    potions.forEach((p) => {
      p.collected = false;
      scene.add(p.mesh);
      scene.add(p.light);
      p.mesh.visible = true;
      p.light.visible = true;
      p.dot.style.display = "block";
    });
  }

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
  if (acaoSendoConfigurada) {
    e.preventDefault();
    keyMap[acaoSendoConfigurada] = e.code;
    acaoSendoConfigurada = null;
    gerarListaTeclas();
    return;
  }

  if (isDialoguing && e.code === "Space") {
    advanceDialogue();
    return;
  }

  if (e.code === "Escape") {
    if (journalOpen) {
      journalOpen = false;
      document.getElementById("journal-ui").style.display = "none";
      document.body.requestPointerLock();
    }
  }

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

  if (e.code === keyMap.interact) {
    if (mapPhase === 0) {
      handlePrologueInteraction(window.gameCtx);
    }
  }
});
document.addEventListener("keyup", (e) => (keys[e.code] = false));
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement && jogoAtivo) {
    const sens = mirando ? mouseSensitivity * 0.4 : mouseSensitivity;
    targetRotationY -= e.movementX * sens;
    targetCameraPitch -= e.movementY * sens;
    targetCameraPitch = Math.max(-1.2, Math.min(1.2, targetCameraPitch));
  }
});
document.addEventListener("contextmenu", (e) => e.preventDefault());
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

    stamina -= 10;
    tocarSom("tiro");

    const chargeDuration = Date.now() - chargeStartTime;
    const chargeRatio = Math.min(chargeDuration / 1000, 1.0);

    recoilPitch = 1.5 + chargeRatio * 1.0;
    recoilZ = 0.8 + chargeRatio * 0.5;

    atualizarHUDMunicao();

    const corFlecha = arrowType === "normal" ? 0xffff00 : 0x800080;
    let danoFlecha = arrowType === "normal" ? 15 : 40;

    danoFlecha = Math.floor(danoFlecha * (1 + chargeRatio));

    const f = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.6),
      new THREE.MeshBasicMaterial({ color: corFlecha }),
    );

    const spawnPos = player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const rightOffset = new THREE.Vector3(0.5, 0, 0).applyQuaternion(
      player.quaternion,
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
    if (
      window.jogoIniciado &&
      jogoAtivo &&
      !journalOpen &&
      !configReturnTo &&
      !isDialoguing
    ) {
      paused = true;
      document.getElementById("menu-pausa").style.display = "flex";
      keys = {};
      isChargingBow = false;
    }
  }
});

document.addEventListener("mousedown", (e) => {
  if (!document.pointerLockElement || !jogoAtivo) return;

  if (lendoPista) {
    return;
  }

  if (isInvisible) {
    isInvisible = false;
    lastMoveTime = Date.now();
    player.children.forEach((c) => (c.visible = true));
    document.getElementById("blur-overlay").style.backgroundColor =
      "transparent";
  }

  if (e.button === 2) {
    if (armaAtual === "adaga") {
      bloqueando = true;
      if (Date.now() > parryCooldown) {
        parryWindow = Date.now() + 250;
        parryCooldown = Date.now() + 600;
      }
    } else if (armaAtual === "arco") {
      mirando = true;
    }
    return;
  }

  if (stamina < 15) {
    tocarSom("sem-municao");
    return;
  }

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
    stamina -= 6;
    tocarSom("swoosh");

    const trailGeo = new THREE.BoxGeometry(3.5, 0.05, 0.5);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
    });
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.position
      .copy(player.position)
      .add(new THREE.Vector3(0, 1.3, -1.5).applyQuaternion(player.quaternion));
    trail.quaternion.copy(player.quaternion);
    trail.rotateZ((Math.random() - 0.5) * 1.5);
    scene.add(trail);
    trails.push({ mesh: trail, life: 1.0 });

    player.translateZ(-1.5);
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
        hitStopFrame = 5;
        const pushDir = new THREE.Vector3(0, 0, -1)
          .applyQuaternion(player.quaternion)
          .normalize();
        enemyGroup.position.addScaledVector(pushDir, 4);
        const barra = document.getElementById("inimigo-vida-cheia");
        barra.style.width = (inimigoVida / maxInimigoVida) * 100 + "%";
        barra.style.backgroundColor = "#fff";
        setTimeout(() => (barra.style.backgroundColor = "#b8860b"), 100);
      }
    }
    minions.forEach((m) => {
      if (m.active && player.position.distanceTo(m.mesh.position) < 4) {
        const isBackstab = checkBackstab(m.mesh, player.position);
        m.hp -= isBackstab ? 120 : 35;
        tocarSom(isBackstab ? "parry" : "impacto");
        if (isBackstab) showCrit(m.mesh.position);
        if (isBackstab) triggerSlowMo(800);
        hitStopFrame = 3;
        const pushDir = new THREE.Vector3(0, 0, -1)
          .applyQuaternion(player.quaternion)
          .normalize();
        m.mesh.position.addScaledVector(pushDir, 2);
      }
    });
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
  finalSceneTimer = Date.now();
  document.exitPointerLock();
  tocarMusica("vitoria");

  isInvisible = false;
  document.getElementById("blur-overlay").style.backgroundColor = "transparent";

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

  const vic = document.getElementById("victory");
  document.getElementById("blur-overlay").style.backdropFilter = "none";

  document.getElementById("interface").style.display = "none";
  document.getElementById("minimap").style.display = "none";
  document.getElementById("boss-floating-bar").style.display = "none";
  document.getElementById("seta-inimigo").style.display = "none";

  enemyGroup.rotation.x = -Math.PI / 2;
  enemyGroup.rotation.z = 0.5;
  enemyGroup.position.y = 0.2;

  const finalPos = enemyGroup.position.clone().add(new THREE.Vector3(6, 0, 6));
  player.position.copy(finalPos);
  player.lookAt(enemyGroup.position);
  player.position.y = 0.6;

  legLGroup.rotation.x = -Math.PI / 2;
  legLGroup.rotation.y = 0.2;
  legRGroup.rotation.x = -Math.PI / 2;
  legRGroup.rotation.y = -0.2;
  armLGroup.rotation.x = -0.5;
  armRGroup.rotation.x = -0.5;
  player.rotation.z = 0;
  player.rotation.x = 0;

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
  window.finalFirePos = firePos;

  const brooch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.02, 6),
    new THREE.MeshStandardMaterial({
      color: 0xcd7f32,
      metalness: 0.8,
      roughness: 0.4,
    }),
  );
  brooch.rotation.x = Math.PI / 2;
  brooch.position.copy(firePos).add(new THREE.Vector3(0.5, 0.05, 0.5));
  scene.add(brooch);

  const spiritGroup = new THREE.Group();
  const spiritTorso = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.8, 0.3),
    new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const spiritHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.3, 0.3),
    spiritTorso.material,
  );
  spiritHead.position.y = 0.55;
  spiritGroup.add(spiritTorso, spiritHead);
  spiritGroup.position.copy(firePos).add(new THREE.Vector3(0, 0.8, 0));
  scene.add(spiritGroup);
  mentorSpiritMesh = spiritGroup;

  const camOffset = new THREE.Vector3(1.8, 1.4, 3.0).applyQuaternion(
    player.quaternion,
  );
  camera.position.copy(player.position.clone().add(camOffset));
  camera.lookAt(fireGroup.position.clone().add(new THREE.Vector3(0, 0.8, 0)));

  const leg = document.getElementById("legenda");
  leg.style.display = "block";
  leg.style.fontStyle = "italic";
  leg.style.color = "#eee8aa";

  setTimeout(() => {
    leg.innerText = '"Um sinete de Gorlan... as ruínas da cidade traidora."';
    tocarSom("vento_suave");
  }, 1000);

  setTimeout(() => {
    leg.innerText =
      '"Se o mestre Beron foi levado para lá, ele está no lugar mais perigoso do reino."';
  }, 5000);

  setTimeout(() => {
    leg.innerText = '"Eu não tenho escolha. O rastro termina na pedra."';
  }, 9000);

  setTimeout(() => {
    leg.style.display = "none";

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

const checkBackstab = (enemy, attackerPos) => {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(enemy.quaternion);
  const toAttacker = new THREE.Vector3()
    .subVectors(attackerPos, enemy.position)
    .normalize();
  return forward.dot(toAttacker) < -0.2;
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

  const vec = pos
    .clone()
    .add(new THREE.Vector3(0, 2.5, 0))
    .project(camera);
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
  recoilPitch *= 0.85;
  recoilZ *= 0.85;

  let camOffset;
  let targetFOV = 75;

  const baseHeight = isCrouching ? 1.4 : 2.5;

  if (mirando && armaAtual === "arco") {
    camOffset = new THREE.Vector3(0.8, baseHeight - 0.3, 2.0 + recoilZ);
    targetFOV = 45;
    if (isChargingBow) targetFOV = 40;
  } else {
    camOffset = new THREE.Vector3(1.2, baseHeight, 4.0 + recoilZ);
    if (isSprinting) targetFOV = 85;
  }

  const targetCamPos = camOffset.applyMatrix4(player.matrixWorld);

  if (introAnimation) {
    camera.position.lerp(targetCamPos, 0.15);
    if (camera.position.distanceTo(targetCamPos) < 0.5) introAnimation = false;
  } else {
    if (isMoving) {
      const bobIntensity = mirando ? 0.02 : stamina < 30 ? 0.4 : 0.1;
      targetCamPos.y += Math.sin(bobCycle) * bobIntensity;
    }
    camera.position.lerp(targetCamPos, 0.2);

    if (screenShake > 0) {
      camera.position.add(
        new THREE.Vector3(
          (Math.random() - 0.5) * screenShake,
          (Math.random() - 0.5) * screenShake,
          (Math.random() - 0.5) * screenShake,
        ),
      );
      screenShake *= 0.9;
      if (screenShake < 0.01) screenShake = 0;
    }

    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFOV, 0.1);
    camera.updateProjectionMatrix();
  }

  player.updateMatrixWorld();
  const lookTarget = new THREE.Vector3(
    0,
    2.0 + recoilPitch * 5 + Math.tan(cameraPitch) * 30,
    -30,
  ).applyMatrix4(player.matrixWorld);
  camera.lookAt(lookTarget);
}

function animate() {
  requestAnimationFrame(animate);
  try {
    frameCount++;

    if (!window.jogoIniciado) {
      const time = Date.now() * 0.0003;
      camera.position.x = Math.sin(time) * 50;
      camera.position.z = Math.cos(time) * 50 - 50;
      camera.position.y = 15;
      camera.lookAt(0, 0, -50);
      renderer.render(scene, camera);
      return;
    }

    if (cenaFinal) {
      if (window.finalFirePos) {
        for (let k = 0; k < (graphicsQuality === "low" ? 1 : 2); k++) {
          if (Math.random() > 0.3) {
            const p = new THREE.Mesh(
              particleGeoms.tiny,
              new THREE.MeshBasicMaterial({
                color: 0xff5500,
                transparent: true,
              }),
            );
            p.position
              .copy(window.finalFirePos)
              .add(
                new THREE.Vector3(
                  (Math.random() - 0.5) * 0.4,
                  0.1 + Math.random() * 0.2,
                  (Math.random() - 0.5) * 0.4,
                ),
              );
            scene.add(p);
            fireParticles.push({
              mesh: p,
              vel: new THREE.Vector3(
                (Math.random() - 0.5) * 0.015,
                0.02 + Math.random() * 0.04,
                (Math.random() - 0.5) * 0.015,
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
        p.mesh.position.x += Math.sin(Date.now() * 0.005 + p.life) * 0.002;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          fireParticles.splice(i, 1);
        }
      });

      if (window.finalFireLight) {
        window.finalFireLight.intensity = 4 + Math.random() * 2;
      }

      if (mentorSpiritMesh) {
        const finalTime = Date.now() - finalSceneTimer;
        const spiritStartTime = 4000;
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
          mentorSpiritMesh.position.y += 0.003;
          mentorSpiritMesh.position.x =
            window.finalFirePos.x + Math.sin(finalTime * 0.0005) * 0.5;

          let opacity = 0;
          if (finalTime < spiritStartTime + spiritFadeInDuration) {
            opacity =
              ((finalTime - spiritStartTime) / spiritFadeInDuration) * 0.4;
          } else if (
            finalTime >
            spiritStartTime + spiritFadeInDuration + spiritHoldDuration
          ) {
            opacity =
              (1 -
                (finalTime -
                  (spiritStartTime +
                    spiritFadeInDuration +
                    spiritHoldDuration)) /
                  spiritFadeOutDuration) *
              0.4;
          } else {
            opacity = 0.4;
          }
          mentorSpiritMesh.children.forEach(
            (c) => (c.material.opacity = opacity),
          );
        }
      }

      renderer.render(scene, camera);
      return;
    }

    if (!jogoAtivo) return;

    if (hitStopFrame > 0) {
      hitStopFrame--;
      renderer.render(scene, camera);
      return;
    }

    if (paused) {
      renderer.render(scene, camera);
      return;
    }

    if (journalOpen) {
      renderer.render(scene, camera);
      return;
    }

    const isMoving =
      keys[keyMap.forward] ||
      keys[keyMap.backward] ||
      keys[keyMap.left] ||
      keys[keyMap.right];
    isCrouching = keys[keyMap.crouch];
    const isSprinting = keys[keyMap.sprint] && isMoving && stamina > 0;

    // O prólogo usa isMoving e isCrouching: só pode rodar depois que eles são calculados
    // (antes, o acesso caía na "zona morta" do const e derrubava o loop no primeiro quadro).
    if (mapPhase === 0) {
      if (window.gameCtx) {
        window.gameCtx.isMoving = isMoving;
        window.gameCtx.isCrouching = isCrouching;
        updatePrologue(window.gameCtx);
      }
    }

    rotationY = THREE.MathUtils.lerp(rotationY, targetRotationY, 0.2);
    cameraPitch = THREE.MathUtils.lerp(cameraPitch, targetCameraPitch, 0.2);

    player.rotation.y = rotationY;

    const isSlowMo = Date.now() < slowMoEndTime;
    if (isSlowMo && frameCount % 4 !== 0) {
      updateCamera(isMoving, isSprinting);
      renderer.render(scene, camera);
      return;
    }

    if (cloakUnlocked) {
      if (!isMoving && !bloqueando && !keys[keyMap.jump] && !esquivando) {
        if (!isInvisible && Date.now() - lastMoveTime > 800) {
          isInvisible = true;
          invisibleStart = Date.now();
          tocarSom("swoosh");

          player.traverse((child) => {
            if (child.isMesh) {
              child.material.transparent = true;
              child.material.opacity = 0.3;
              child.material.color.setHex(0x00ff00);
              child.material.emissive.setHex(0x004400);
            }
          });
          aljava.visible = false;

          document.getElementById("blur-overlay").style.backgroundColor =
            "rgba(0, 20, 40, 0.3)";
        }

        if (
          isInvisible &&
          Math.random() < (graphicsQuality === "low" ? 0.1 : 0.3)
        ) {
          const p = new THREE.Mesh(
            particleGeoms.magic,
            new THREE.MeshBasicMaterial({
              color: Math.random() > 0.5 ? 0x00ffff : 0x8a2be2,
              transparent: true,
              opacity: 0.8,
            }),
          );
          const offset = new THREE.Vector3(
            (Math.random() - 0.5) * 0.8,
            Math.random() * 1.8,
            (Math.random() - 0.5) * 0.8,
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
        }
      }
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
        tocarSom("cansado");
      }
    }

    if (isSprinting) {
      stamina -= 0.4;
      if (stamina < 0) stamina = 0;
    } else if (stamina < 100 && !bloqueando) {
      stamina += 0.3;
    }
    document.getElementById("stamina-cheia").style.width = stamina + "%";

    if (vida < 100 && vida > 0 && Date.now() - lastRegen > 4000) {
      vida += 1;
      document.getElementById("vida-cheia").style.width = vida + "%";
      lastRegen = Date.now();
    }

    if (player.position.y > 0.3 || velocityY !== 0) {
      velocityY -= 0.015;
      player.position.y += velocityY;
      if (player.position.y < 0.3) {
        player.position.y = 0.3;
        velocityY = 0;
      }
    }

    if (stamina < 30 && Date.now() - lastBreath > 2500) {
      tocarSom("cansado");
      lastBreath = Date.now();
    }

    if (vida < 40 && vida > 0) {
      const beatInterval = 200 + vida * 20;
      if (Date.now() - lastHeartbeat > beatInterval) {
        tocarSom("coracao");
        lastHeartbeat = Date.now();
      }
    }

    if (stamina < 30) {
      document.getElementById("blur-overlay").style.backdropFilter = `blur(${
        (30 - stamina) * 0.15
      }px)`;
    } else {
      document.getElementById("blur-overlay").style.backdropFilter = "none";
    }

    if (lendoPista || introAnimation) {
    } else if (esquivando) {
      player.translateX(dodgeVec.x * 0.5);
      player.translateZ(dodgeVec.z * 0.5);
    } else {
      let speedMult = stamina < 30 ? 0.5 : 1.0;
      if (isSprinting) speedMult = 1.6;
      if (bloqueando && armaAtual === "adaga") speedMult *= 0.5;
      if (isCrouching) speedMult *= 0.4;

      if (isMoving) {
        let stepTime = stamina < 30 ? 600 : 350;
        if (isSprinting) stepTime = 250;
        if (Date.now() - lastStep > stepTime) {
          tocarSom("passo");
          lastStep = Date.now();
        }
        let bobSpeed = stamina < 30 ? 0.04 : 0.15;
        if (isSprinting) bobSpeed = 0.25;
        bobCycle += bobSpeed;

        legLGroup.rotation.x = Math.sin(bobCycle) * 0.8;
        legRGroup.rotation.x = Math.sin(bobCycle + Math.PI) * 0.8;
        armLGroup.rotation.x = Math.sin(bobCycle + Math.PI) * 0.6;
      } else {
        bobCycle = 0;
        legLGroup.rotation.x = 0;
        legRGroup.rotation.x = 0;
        armLGroup.rotation.x = 0;
      }

      if (bloqueando && armaAtual === "adaga") {
        armRGroup.rotation.x = THREE.MathUtils.lerp(
          armRGroup.rotation.x,
          -Math.PI / 2,
          0.2,
        );
        armRGroup.rotation.y = THREE.MathUtils.lerp(
          armRGroup.rotation.y,
          -0.1,
          0.2,
        );
        adagaGroup.rotation.z = THREE.MathUtils.lerp(
          adagaGroup.rotation.z,
          0,
          0.2,
        );
        adagaGroup.rotation.x = THREE.MathUtils.lerp(
          adagaGroup.rotation.x,
          Math.PI / 2,
          0.2,
        );
      } else {
        adagaGroup.rotation.z = THREE.MathUtils.lerp(
          adagaGroup.rotation.z,
          0,
          0.2,
        );
        adagaGroup.rotation.x = THREE.MathUtils.lerp(
          adagaGroup.rotation.x,
          0,
          0.2,
        );

        if (isMoving) {
          armRGroup.rotation.x = Math.sin(bobCycle) * 0.6;
          armRGroup.rotation.y = 0;
        } else {
          armRGroup.rotation.x = THREE.MathUtils.lerp(
            armRGroup.rotation.x,
            0,
            0.1,
          );
          armRGroup.rotation.y = THREE.MathUtils.lerp(
            armRGroup.rotation.y,
            0,
            0.1,
          );
        }
      }
      if (keys[keyMap.forward]) player.translateZ(-0.18 * speedMult);
      if (keys[keyMap.backward]) player.translateZ(0.18 * speedMult);
      if (keys[keyMap.left]) player.translateX(-0.15 * speedMult);
      if (keys[keyMap.right]) player.translateX(0.15 * speedMult);

      const targetHeight = isCrouching ? 0.9 : 1.5;

      trees.forEach((t) => {
        const dist = new THREE.Vector2(
          player.position.x,
          player.position.z,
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
    lanterna.position.copy(player.position).y = 1.5;

    let lShakeX = 0,
      lShakeY = 0;
    if (isSprinting) {
      lShakeX = Math.sin(Date.now() * 0.02) * 0.6 + (Math.random() - 0.5) * 0.3;
      lShakeY =
        Math.cos(Date.now() * 0.025) * 0.6 + (Math.random() - 0.5) * 0.3;
    } else if (isMoving) {
      lShakeX = Math.sin(Date.now() * 0.005) * 0.1;
      lShakeY = Math.cos(Date.now() * 0.006) * 0.1;
    }
    lanterna.target.position.copy(
      new THREE.Vector3(lShakeX, -1 + lShakeY, -5).applyMatrix4(
        player.matrixWorld,
      ),
    );

    if (Math.random() < 0.005) {
      lanterna.intensity = Math.random() * 20;
    } else {
      lanterna.intensity = THREE.MathUtils.lerp(lanterna.intensity, 150, 0.2);
    }

    const compassScale = 200;
    const center = 200;

    let pRot = rotationY % (Math.PI * 2);
    if (pRot < 0) pRot += Math.PI * 2;

    directions.forEach((d) => {
      let diff = d.angle - pRot;
      if (diff < -Math.PI) diff += Math.PI * 2;
      if (diff > Math.PI) diff -= Math.PI * 2;

      const x = center - diff * compassScale;

      d.element.style.left = x + "px";

      const dist = Math.abs(x - center);
      const opacity = 1 - Math.min(dist / 180, 1);
      d.element.style.opacity = opacity;
      d.element.style.display = opacity <= 0 ? "none" : "block";
    });

    const questMarker = document.getElementById("compass-quest-marker");
    let targetPos = null;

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

      let clampedX = x;
      if (x < 10) clampedX = 10;
      if (x > 390) clampedX = 390;

      questMarker.style.left = clampedX + "px";
      questMarker.style.opacity = 1;
      questMarker.style.display = "block";

      const distMetros = Math.round(player.position.distanceTo(targetPos));
      compassDist.innerText = distMetros + "m";
    } else {
      questMarker.style.display = "none";
      compassDist.innerText = "";
    }

    const mapScale = 1.5;
    const updateMapPos = (objPos, dot) => {
      const dx = objPos.x - player.position.x;
      const dz = objPos.z - player.position.z;
      const cos = Math.cos(player.rotation.y),
        sin = Math.sin(player.rotation.y);
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      dot.style.left = 60 + rx * mapScale + "px";
      dot.style.top = 60 + rz * mapScale + "px";
      dot.style.opacity =
        Math.abs(rx * mapScale) > 55 || Math.abs(rz * mapScale) > 55 ? 0 : 1;
    };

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

        const count = graphicsQuality === "low" ? 5 : 15;
        for (let k = 0; k < count; k++) {
          const pm = new THREE.Mesh(
            particleGeoms.small,
            new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true }),
          );
          pm.position
            .copy(p.mesh.position)
            .add(
              new THREE.Vector3(
                Math.random() - 0.5,
                Math.random() * 0.5,
                Math.random() - 0.5,
              ),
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

    pObjetos.forEach((p) => {
      if (!p.revealed) return;
      updateMapPos(p.mesh.position, p.dot);
      if (p.achada) p.dot.style.backgroundColor = "#555";

      if (!p.achada) {
        p.mesh.rotation.y += 0.02;
        p.mesh.position.y = p.originalY + Math.sin(Date.now() * 0.003) * 0.5;
      }
      if (!p.achada && player.position.distanceTo(p.mesh.position) < 5) {
        p.achada = true;
        pistasAchadas++;
        tocarSom("pista");

        lastCheckpointPos.copy(p.mesh.position);
        lastCheckpointPos.y = 0.3;

        mostrarPista(p, pObjetos.indexOf(p));

        const entry = document.createElement("li");

        const title = document.createElement("div");
        title.className = "journal-entry-title";
        title.innerText = "➤ " + p.data.titulo;

        const text = document.createElement("div");
        text.className = "journal-entry-text";
        text.innerHTML = p.data.journal;
        text.style.display = "none";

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

        const progress = pistasAchadas / pObjetos.length;

        if (graphicsQuality === "high") {
          const targetColor = new THREE.Color(0x010301);
          scene.background.lerp(targetColor, 0.5);
          scene.fog.color.lerp(targetColor, 0.5);
          scene.fog.density = 0.02 + progress * 0.04;
        }

        p.mesh.traverse((child) => {
          if (child.isMesh) {
            child.material.color.set(0x888888);
            child.material.emissive.set(0x444444);
            child.material.emissiveIntensity = 0.5;
          }
        });
        p.luz.color.set(0xcccccc);
        p.luz.intensity = 2;
        p.beacon.visible = false;

        const count = graphicsQuality === "low" ? 8 : 20;
        for (let k = 0; k < count; k++) {
          const pm = new THREE.Mesh(
            particleGeoms.medium,
            new THREE.MeshBasicMaterial({ color: 0xffffaa, transparent: true }),
          );
          pm.position
            .copy(p.mesh.position)
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 1.5,
                Math.random(),
                (Math.random() - 0.5) * 1.5,
              ),
            );
          scene.add(pm);
          particles.push({
            mesh: pm,
            vel: new THREE.Vector3(0, 0.05 + Math.random() * 0.1, 0),
            life: 1.0,
          });
        }

        const currentIndex = pObjetos.indexOf(p);
        const nextIndex = currentIndex + 1;

        if (nextIndex < pObjetos.length) {
          const nextP = pObjetos[nextIndex];
          nextP.revealed = true;
          nextP.mesh.visible = true;
          nextP.luz.visible = true;
          nextP.beacon.visible = true;
          nextP.dot.style.display = "block";
        }

        if (currentIndex === 1) {
          minions.forEach((m) => {
            m.active = true;
            m.mesh.visible = true;
          });
          tocarSom("rugido");
        }
        if (currentIndex === 3) {
          shooters.forEach((s) => {
            s.active = true;
            s.mesh.visible = true;
          });
          tocarSom("rugido");
        }
        if (currentIndex === 5) {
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

    if (bossAtivo && inimigoVida > 0) {
      updateMapPos(enemyGroup.position, bossDot);

      const arenaCenter = new THREE.Vector3(0, 0, -600);
      const distToCenter = player.position.distanceTo(arenaCenter);
      if (distToCenter > 34) {
        const pushIn = arenaCenter.clone().sub(player.position).normalize();
        pushIn.y = 0;
        player.position.add(pushIn.multiplyScalar(0.2));
      }

      let isStunned = false;
      if (Date.now() < bossStunnedUntil) {
        enemyGroup.position.x += (Math.random() - 0.5) * 0.1;
        isStunned = true;
      }

      if (inimigoVida / maxInimigoVida <= 0.33) {
        for (let k = 0; k < (graphicsQuality === "low" ? 1 : 2); k++) {
          const pm = new THREE.Mesh(
            particleGeoms.medium,
            new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true }),
          );
          pm.position
            .copy(enemyGroup.position)
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 1.2,
                Math.random() * 2.5,
                (Math.random() - 0.5) * 1.2,
              ),
            );
          scene.add(pm);
          particles.push({
            mesh: pm,
            vel: new THREE.Vector3(
              (Math.random() - 0.5) * 0.05,
              0.1 + Math.random() * 0.1,
              (Math.random() - 0.5) * 0.05,
            ),
            life: 0.8,
          });
        }
      }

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
          for (let i = 0; i < 3; i++) {
            const angle = (i / 3) * Math.PI * 2;
            const spawnPos = enemyGroup.position
              .clone()
              .add(
                new THREE.Vector3(Math.cos(angle) * 8, 0, Math.sin(angle) * 8),
              );
            minions.push(criarMinion(spawnPos.x, 0, spawnPos.z));
            const count = graphicsQuality === "low" ? 4 : 10;
            for (let k = 0; k < count; k++) {
              const p = new THREE.Mesh(
                particleGeoms.xlarge,
                new THREE.MeshBasicMaterial({ color: 0x00ff00 }),
              );
              p.position.copy(spawnPos).add(new THREE.Vector3(0, 1, 0));
              scene.add(p);
              particles.push({
                mesh: p,
                vel: new THREE.Vector3(
                  (Math.random() - 0.5) * 0.2,
                  Math.random() * 0.3,
                  (Math.random() - 0.5) * 0.2,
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

        if (hpPercent <= 0.66 && hpPercent > 0.33) {
          if (!isInvisible)
            enemyGroup.lookAt(
              player.position.x,
              enemyGroup.position.y,
              player.position.z,
            );

          const dist = player.position.distanceTo(enemyGroup.position);
          const idealDist = 18;

          if (dist > idealDist + 5 && !isInvisible) {
            enemyGroup.translateZ(0.18);
          } else if (dist < idealDist - 5) {
            enemyGroup.translateZ(-0.08);
          } else {
            enemyGroup.translateX(Math.sin(Date.now() * 0.002) * 0.12);
            enemyGroup.translateZ(Math.cos(Date.now() * 0.001) * 0.05);
          }

          bossParts.armR.rotation.x = -Math.PI / 2 - 0.5;
          bossParts.armL.rotation.x = 0.5;
          bossParts.legL.rotation.x = Math.sin(Date.now() * 0.01) * 0.3;
          bossParts.legR.rotation.x = Math.cos(Date.now() * 0.01) * 0.3;

          if (Date.now() - lastBossShot > 1500 && !isInvisible) {
            lastBossShot = Date.now();
            tocarSom("swoosh");

            const axe = new THREE.Mesh(
              new THREE.BoxGeometry(1.0, 0.1, 1.0),
              new THREE.MeshStandardMaterial({
                color: 0xff0000,
                emissive: 0x550000,
              }),
            );
            const spawnOffset = new THREE.Vector3(0, 3.5, 1.5).applyQuaternion(
              enemyGroup.quaternion,
            );
            axe.position.copy(enemyGroup.position).add(spawnOffset);

            axe.lookAt(
              player.position.x,
              player.position.y + 1.2,
              player.position.z,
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
        } else {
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

          const walkCycle = Date.now() * (hpPercent > 0.66 ? 0.01 : 0.005);
          bossParts.legL.rotation.x = Math.sin(walkCycle) * 0.5;
          bossParts.legR.rotation.x = Math.cos(walkCycle) * 0.5;
          bossParts.armL.rotation.x = Math.cos(walkCycle) * 0.5;
          bossParts.armR.rotation.x = Math.sin(walkCycle) * 0.5;

          if (
            player.position.distanceTo(enemyGroup.position) < 2.5 &&
            !esquivando
          ) {
            aplicarDano(hpPercent > 0.66 ? 0.2 : 0.15, 0.4, "boss");
          }

          if (hpPercent <= 0.33) {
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
        enemyGroup.position.y = 0;
        enemyGroup.scale.y = 1.0;

        enemyGroup.rotation.y += 0.2;
        bossParts.armL.rotation.z = Math.PI - 0.5;
        bossParts.armR.rotation.z = -Math.PI + 0.5;

        if (inimigoVida < maxInimigoVida) {
          inimigoVida += 0.8;
          if (inimigoVida > maxInimigoVida) inimigoVida = maxInimigoVida;
          document.getElementById("inimigo-vida-cheia").style.width =
            (inimigoVida / maxInimigoVida) * 100 + "%";

          if (Math.random() > 0.5) {
            const p = new THREE.Mesh(
              particleGeoms.large,
              new THREE.MeshBasicMaterial({
                color: 0x00ff00,
                transparent: true,
              }),
            );
            p.position
              .copy(enemyGroup.position)
              .add(
                new THREE.Vector3(
                  (Math.random() - 0.5) * 2,
                  Math.random() * 3,
                  (Math.random() - 0.5) * 2,
                ),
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
        enemyGroup.lookAt(player.position);
        enemyGroup.scale.y = 0.8 + Math.sin(Date.now() * 0.02) * 0.1;
      } else if (!isStunned && bossState === "leaping") {
        enemyGroup.scale.y = 1.0;
        const dir = new THREE.Vector3().subVectors(
          bossLeapTarget,
          enemyGroup.position,
        );
        dir.y = 0;
        if (dir.length() > 1)
          enemyGroup.position.addScaledVector(dir.normalize(), 0.5);

        enemyGroup.position.y += bossLeapVel;
        bossLeapVel -= 0.03;

        if (enemyGroup.position.y <= 0) {
          enemyGroup.position.y = 0;
          bossState = "landing";
          tocarSom("impacto");
          screenShake = 2.0;
          if (
            player.position.distanceTo(enemyGroup.position) < 10 &&
            !esquivando
          ) {
            aplicarDano(25);
          }
          setTimeout(() => (bossState = "chase"), 1000);
        }
      } else if (!isStunned) {
        enemyGroup.scale.y = 0.7;
      }

      if (vida < 30 && vida > 0) {
        document.getElementById("damage-overlay").style.opacity =
          Math.sin(Date.now() * 0.008) * 0.3 + 0.6;
      } else {
        document.getElementById("damage-overlay").style.opacity = 0;
      }

      const seta = document.getElementById("seta-inimigo");
      seta.style.display = "block";
      const vetorInimigo = enemyGroup.position.clone().project(camera);
      const x = (vetorInimigo.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-vetorInimigo.y * 0.5 + 0.5) * window.innerHeight;
      const margem = 50;
      const screenX = Math.min(Math.max(x, margem), window.innerWidth - margem);
      const screenY = Math.min(
        Math.max(y, margem),
        window.innerHeight - margem,
      );
      seta.style.left = screenX + "px";
      seta.style.top = screenY + "px";
      const angle = Math.atan2(y - screenY, x - screenX);
      seta.style.transform = `translate(-50%, -50%) rotate(${
        angle + Math.PI / 4
      }rad)`;

      const floatBar = document.getElementById("boss-floating-bar");
      const headPos = enemyGroup.position
        .clone()
        .add(new THREE.Vector3(0, 3.8, 0));
      headPos.project(camera);

      if (
        headPos.z < 1 &&
        player.position.distanceTo(enemyGroup.position) < 40
      ) {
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

    for (let i = flechas.length - 1; i >= 0; i--) {
      const f = flechas[i];
      f.mesh.position.add(f.vel);
      if (f.isRotating) f.mesh.rotation.y += 0.5;

      if (f.isEnemy) {
        if (f.mesh.position.distanceTo(player.position) < 1.5 && !esquivando) {
          aplicarDano(f.damage || 15, 0.5);
          scene.remove(f.mesh);
          flechas.splice(i, 1);
          continue;
        }
      } else {
        if (f.mesh.position.distanceTo(enemyGroup.position) < 5 && bossAtivo) {
          if (bossState === "summoning") {
            tocarSom("parry");
            scene.remove(f.mesh);
            flechas.splice(i, 1);
            continue;
          }
          inimigoVida -= f.damage || 15;
          tocarSom("impacto");
          hitStopFrame = 2;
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

      trees.forEach((t) => {
        const distTree = new THREE.Vector2(
          f.mesh.position.x,
          f.mesh.position.z,
        ).distanceTo(new THREE.Vector2(t.group.position.x, t.group.position.z));
        if (distTree < 0.5 && f.mesh.position.y < 4) {
          scene.remove(f.mesh);
          flechas.splice(i, 1);
        }
      });

      if (mapPhase === 0 && window.gameCtx) {
        if (checkTargetHit(window.gameCtx, f.mesh)) {
          scene.remove(f.mesh);
          flechas.splice(i, 1);
          continue;
        }
      }
    }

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

    fogParticles.forEach((p) => {
      p.mesh.position.x += p.speed;
      p.mesh.rotation.y += p.rot;
      if (p.mesh.position.x > 60) p.mesh.position.x = -60;
      if (p.mesh.position.x < -60) p.mesh.position.x = 60;
    });

    trails.forEach((t, i) => {
      t.life -= 0.12;
      t.mesh.material.opacity = t.life;
      t.mesh.scale.x += 0.1;
      t.mesh.position.add(
        new THREE.Vector3(0, 0, -0.3).applyQuaternion(t.mesh.quaternion),
      );
      if (t.life <= 0) {
        scene.remove(t.mesh);
        trails.splice(i, 1);
      }
    });

    trees.forEach((t) => {
      t.group.position.add(t.velocity);
      t.group.rotation.x = t.velocity.z * 0.3;
      t.group.rotation.z = -t.velocity.x * 0.3;
      t.velocity.multiplyScalar(0.9);
      t.group.position.lerp(t.originalPos, 0.05);
    });

    shooters.forEach((s) => {
      if (!s.active) return;
      updateEnemyBar(s);
      s.mesh.lookAt(player.position.x, s.mesh.position.y, player.position.z);
      if (
        player.position.distanceTo(s.mesh.position) < (isInvisible ? 15 : 80)
      ) {
        if (Date.now() - s.lastShot > 2500) {
          s.lastShot = Date.now();
          const arrow = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.1, 0.6),
            new THREE.MeshBasicMaterial({ color: 0xffffff }),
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

        const dist = player.position.distanceTo(s.mesh.position);
        if (dist > 25) {
          s.mesh.translateZ(0.06);
        } else if (dist < 15) {
          s.mesh.translateZ(-0.04);
        } else {
          s.mesh.translateX(Math.sin(Date.now() * 0.002) * 0.03);
        }
      }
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

            const dropH = new THREE.Mesh(
              new THREE.BoxGeometry(0.5, 0.5, 0.5),
              new THREE.MeshBasicMaterial({ color: 0xff0000 }),
            );
            dropH.position.copy(s.mesh.position);
            scene.add(dropH);
            drops.push({ mesh: dropH, type: "health" });

            const dropA = new THREE.Mesh(
              new THREE.BoxGeometry(0.5, 0.5, 0.5),
              new THREE.MeshBasicMaterial({ color: 0xffff00 }),
            );
            dropA.position
              .copy(s.mesh.position)
              .add(new THREE.Vector3(0.5, 0, 0));
            scene.add(dropA);
            drops.push({ mesh: dropA, type: "arrow" });
            triggerCheckpoint();
            unlockBestiary("shooter");
          }
        }
      });
    });

    spies.forEach((s, i) => {
      if (!s.active) return;

      s.mesh.lookAt(player.position);

      const dist = player.position.distanceTo(s.mesh.position);
      const dirToSpy = new THREE.Vector3()
        .subVectors(s.mesh.position, player.position)
        .normalize();
      const playerDir = new THREE.Vector3(0, 0, -1).applyQuaternion(
        player.quaternion,
      );
      const dot = playerDir.dot(dirToSpy);

      if (dist < 25 || (dist < 60 && dot > 0.95)) {
        s.active = false;
        scene.remove(s.mesh);
        spies.splice(i, 1);

        const count = graphicsQuality === "low" ? 5 : 15;
        for (let k = 0; k < count; k++) {
          const p = new THREE.Mesh(
            particleGeoms.medium,
            new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true }),
          );
          p.position
            .copy(s.mesh.position)
            .add(
              new THREE.Vector3(
                Math.random() - 0.5,
                Math.random() * 2,
                Math.random() - 0.5,
              ),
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

        const leg = document.getElementById("legenda");
        leg.innerText = '"Tenho a impressão de que estou sendo vigiado..."';
        leg.style.fontStyle = "italic";
        leg.style.color = "#aaa";

        setTimeout(() => {
          if (leg.innerText.includes("vigiado")) {
            leg.innerText = "";
            leg.style.fontStyle = "normal";
            leg.style.color = "#f0e68c";
          }
        }, 4000);
      }
    });

    wolves.forEach((w) => {
      if (!w.active) return;
      updateEnemyBar(w);
      if (w.stunnedUntil && Date.now() < w.stunnedUntil) return;

      w.mesh.position.add(w.velocity);
      if (w.mesh.position.y > 0) {
        w.velocity.y -= 0.025;
      } else {
        w.mesh.position.y = 0;
        w.velocity.set(0, 0, 0);
        if (w.state === "jumping") w.state = "chase";
      }

      flechas.forEach((f, fi) => {
        if (!f.isEnemy && f.mesh.position.distanceTo(w.mesh.position) < 3.0) {
          w.hp -= 35;
          tocarSom("impacto");
          scene.remove(f.mesh);
          flechas.splice(fi, 1);
        }
      });

      const dist = player.position.distanceTo(w.mesh.position);

      if (w.state === "chase" && dist < (isInvisible ? 8 : 60)) {
        w.mesh.lookAt(player.position);
        if (dist > 8) {
          if (dist < 25) {
            w.mesh.translateX(0.08 * w.flankDir);
          }
          w.mesh.translateZ(0.14);
          const wolfCycle = Date.now() * 0.02;
          w.parts.pFE.rotation.x = Math.sin(wolfCycle) * 0.8;
          w.parts.pTD.rotation.x = Math.sin(wolfCycle) * 0.8;
          w.parts.pFD.rotation.x = Math.cos(wolfCycle) * 0.8;
          w.parts.pTE.rotation.x = Math.cos(wolfCycle) * 0.8;
        } else if (dist < 8 && Math.random() < 0.03) {
          w.state = "jumping";
          w.velocity.y = 0.25;
          w.velocity.add(
            new THREE.Vector3(0, 0, 1.2).applyQuaternion(w.mesh.quaternion),
          );
          tocarSom("rugido");
        }
      }

      if (dist < 1.5 && !esquivando) {
        aplicarDano(5, 0.3, w);
        const push = w.mesh.position
          .clone()
          .sub(player.position)
          .normalize()
          .multiplyScalar(2);
        w.mesh.position.add(push);
      }

      if (w.hp <= 0) {
        w.active = false;
        scene.remove(w.mesh);
        if (w.bar) w.bar.remove();

        const dropMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.5, 0.5),
          new THREE.MeshBasicMaterial({ color: 0xff0000 }),
        );
        dropMesh.position.copy(w.mesh.position);
        scene.add(dropMesh);
        drops.push({ mesh: dropMesh, type: "health" });
        triggerCheckpoint();
        unlockBestiary("wolf");
      }
    });

    minions.forEach((m) => {
      if (!m.active) return;
      updateEnemyBar(m);
      if (m.stunnedUntil && Date.now() < m.stunnedUntil) return;
      flechas.forEach((f, fi) => {
        if (!f.isEnemy && f.mesh.position.distanceTo(m.mesh.position) < 3.0) {
          m.hp -= 35;
          tocarSom("impacto");
          scene.remove(f.mesh);
          flechas.splice(fi, 1);
        }
      });

      const dist = player.position.distanceTo(m.mesh.position);
      if (dist < (isInvisible ? 5 : 40) && dist > 1.5) {
        m.mesh.lookAt(player.position);
        m.mesh.translateZ(0.08);
        const walkCycle = Date.now() * 0.015;
        m.parts.pernaE.rotation.x = Math.sin(walkCycle) * 0.8;
        m.parts.pernaD.rotation.x = Math.cos(walkCycle) * 0.8;
        m.parts.bracoE.rotation.x = Math.cos(walkCycle) * 0.8;
        m.parts.bracoD.rotation.x = Math.sin(walkCycle) * 0.8;
      }
      if (dist < 1.5) {
        aplicarDano(0.5, 0.2, m);
      }

      if (m.hp <= 0) {
        m.active = false;
        scene.remove(m.mesh);
        if (m.bar) m.bar.remove();
        minionsMortos++;

        const dropMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.5, 0.5),
          new THREE.MeshBasicMaterial({ color: 0xff0000 }),
        );
        dropMesh.position.copy(m.mesh.position);
        scene.add(dropMesh);
        drops.push({ mesh: dropMesh, type: "health" });
        triggerCheckpoint();
        unlockBestiary("minion");
      }
    });

    drops.forEach((d, i) => {
      d.mesh.rotation.y += 0.05;
      if (player.position.distanceTo(d.mesh.position) < 2) {
        tocarSom("pista");
        if (d.type === "arrow") {
          ammoNormal += 5;
          atualizarHUDMunicao();
        } else {
          numHealthPotions++;
          if (document.getElementById("hp-pot-count"))
            document.getElementById("hp-pot-count").innerText =
              numHealthPotions;
        }
        scene.remove(d.mesh);
        drops.splice(i, 1);
      }
    });

    const rPositions = rainSystem.geometry.attributes.position.array;
    for (let i = 0; i < rainCount; i++) {
      rPositions[i * 3 + 1] -= rainVel[i];
      if (rPositions[i * 3 + 1] < 0) {
        rPositions[i * 3 + 1] = 60;
        rPositions[i * 3] = player.position.x + (Math.random() - 0.5) * 120;
        rPositions[i * 3 + 2] = player.position.z + (Math.random() - 0.5) * 120;
      }
    }
    rainSystem.geometry.attributes.position.needsUpdate = true;

    if (Math.random() < 0.001) {
      tocarSom("trovao");
    }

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
        document.getElementById("inimigo-vida-barra").style.display = "none";
        document.getElementById("boss-floating-bar").style.display = "none";
        document.getElementById("seta-inimigo").style.display = "none";
      }

      const elapsed = Date.now() - bossDeathTimer;

      if (elapsed < 1500) {
        const t = elapsed / 1500;
        enemyGroup.rotation.x = (-Math.PI / 2) * t;
        if (elapsed > 1200 && screenShake < 0.5) {
          screenShake = 1.0;
          tocarSom("impacto");
        }
      } else if (elapsed < 3500) {
        enemyGroup.rotation.x = -Math.PI / 2;
        enemyGroup.position.y = 0.2;
      } else if (elapsed < 4500) {
        const overlay = document.getElementById("flash-overlay");
        overlay.style.backgroundColor = "black";
        overlay.style.transition = "opacity 1s";
        overlay.style.opacity = "1";
      } else {
        setupFinalScene();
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
  } catch (e) {
    console.error("Erro no loop de animação:", e);
    window.jogoIniciado = false; // Para o loop em caso de erro
  }
}
animate();
