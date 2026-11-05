window.Investigacao = {
  xp: 0,
  nivel: 1,
  pistasColetadas: 0,

  verificarPistas: function (pos, scene, teclaAcao) {
    let encontrouPerto = false;
    const pistas = scene.children.filter((obj) => obj.userData.isPista);

    for (const obj of pistas) {
      const dist = pos.distanceTo(obj.position);
      if (dist < 3) {
        encontrouPerto = true;
        const legenda = document.getElementById("legenda");
        if (legenda) {
          legenda.innerText = "Pressione ESPAÇO para examinar";
          legenda.style.color = "#ffff00";
        }

        if (teclaAcao) {
          this.coletar(obj, scene);
          if (legenda) {
            legenda.innerText =
              "Investigue os rastros brilhantes na floresta...";
            legenda.style.color = "";
          }
        }
        break; // Foca em uma pista por vez
      }
    }

    if (!encontrouPerto) {
      const legenda = document.getElementById("legenda");
      if (legenda && legenda.innerText.includes("Pressione ESPAÇO")) {
        legenda.innerText = "Investigue os rastros brilhantes na floresta...";
        legenda.style.color = "";
      }
    }
  },

  coletar: function (obj, scene) {
    const dados = obj.userData;
    document.getElementById("texto-narrativo").innerHTML = `
            <div class="clue-desc">${dados.msg || "Pista ilegível..."}</div>
            <div class="clue-thought">${dados.pensam || "..."}</div>
        `;
    document.getElementById("dialogo-box").classList.remove("hidden");
    document.exitPointerLock(); // Libera o mouse para clicar no botão

    // Efeito de delay para a intuição aparecer
    setTimeout(() => {
      const thought = document.querySelector(".clue-thought");
      if (thought) thought.style.opacity = "1";
    }, 800);

    scene.remove(obj);
    this.pistasColetadas++;
    this.ganharXP(150);
    if (typeof tocarSom === "function") tocarSom("pista");
  },

  fecharDialogo: function () {
    document.getElementById("dialogo-box").classList.add("hidden");
    document.body.requestPointerLock(); // Retoma o controle do jogo
    const faseInfo = Mundo.dados[Mundo.faseAtual];
    if (this.pistasColetadas >= faseInfo.pistas.length) {
      this.proximaFase();
    }
  },

  ganharXP: function (qtd) {
    this.xp += qtd;
    const xpEl = document.getElementById("xp-txt");
    if (xpEl) xpEl.innerText = this.xp;

    if (this.xp >= this.nivel * 500) {
      this.nivel++;
      const lvlEl = document.getElementById("lvl-txt");
      if (lvlEl) lvlEl.innerText = this.nivel;
    }
  },

  proximaFase: function () {
    this.pistasColetadas = 0;
    Mundo.faseAtual++;
    if (Mundo.faseAtual <= 4) Motor.carregarFase();
  },
};
