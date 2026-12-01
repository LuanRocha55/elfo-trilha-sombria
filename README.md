# Elfo: A Trilha Sombria

Jogo 3D em primeira pessoa feito no navegador com JavaScript e [Three.js](https://threejs.org/), com visual em blocos. A história mistura a série de livros *Rangers: A Ordem dos Arqueiros* (Araluen, Will, Halt) com o clima dos filmes do *Senhor dos Anéis* (orcs, floresta sombria).

**Jogar no navegador:** https://luanrocha55.github.io/elfo-trilha-sombria/

> Protótipo feito entre 12 e 16 de janeiro de 2026 e recuperado de um backup do OneDrive. Projeto pausado.

## História

Você é um Aprendiz de Ranger em sua primeira missão solo, sozinho na mata e armado apenas com uma adaga. O mentor, Beron, conduz o treino antes da entrada no Bosque do Silêncio.

1. **Prólogo (acampamento):** encontrar 3 pistas usando o instinto, acertar 3 alvos de palha e se aproximar do Beron agachado, sem ser ouvido.
2. **Bosque do Silêncio:** encontrar as 8 pistas narrativas que revelam onde está o inimigo, enfrentando orcs pelo caminho.
3. **Chefe:** luta final, com pulos, disparos e momentos de atordoamento.

## Comandos

| Tecla | Ação |
|---|---|
| W A S D | Mover |
| Shift | Correr (segurar) / esquivar (2x) |
| Espaço | Pular / interagir |
| Ctrl | Agachar (andar em silêncio) |
| Q | Trocar arma |
| R | Alternar flechas |
| Botão esquerdo | Atacar / carregar o arco |
| Botão direito | Bloquear / mirar |
| 1 / 2 | Poções de vida / energia |
| J | Diário |

## Como rodar

O jogo usa módulos JavaScript, então **não abre com duplo clique** no `index.html`: é preciso um servidor local. Qualquer um destes serve, na pasta do projeto:

```bash
npx serve .
# ou
python -m http.server 8000
```

Depois abra `http://localhost:3000` (serve) ou `http://localhost:8000` (Python). No VS Code, a extensão Live Server também funciona.

O Three.js (0.160.0) e as fontes vêm da internet, então é preciso estar conectado.

## Estrutura

```
.
├── index.html          # telas: menu, missão, comandos, configurações, HUD
├── game.js             # motor principal: jogador, combate, inimigos, chefe
├── js/
│   ├── prologue.js     # treino no acampamento
│   └── forest.js       # Bosque do Silêncio e pistas
├── styles.css
├── audio/              # trilha: início, chefe, vitória, derrota
├── package.json        # configuração de janela (formato NW.js), não instala nada
└── versoes/            # versões anteriores, para consulta
```

## Versões

| Pasta | O que é |
|---|---|
| raiz | Versão mais organizada: o prólogo e a floresta ficam em arquivos separados. |
| `versoes/arquivo-unico-2026-01-14` | Mesmo jogo, com tudo em um único `game.js` maior. Usa a pasta `audio/` da raiz. |
| `versoes/vinganca-de-araluen-2026-01-16` | Outra tentativa, chamada *Ranger: A Vingança de Araluen*: estrutura modular (`engine.js`, `fases.js`, `investigacao.js`, `personagens.js`), com Will, Lukas e Alyss como personagens. |

## Problemas conhecidos

- **Vingança de Araluen:** o código procura arquivos que não estavam no backup (`assets/fog.png`, `assets/passo.mp3` e `assets/sounds/pista.mp3`, `sussurro.mp3`, `tiro.mp3`). O jogo abre, mas fica sem esses sons e sem a textura de névoa. O backup tinha apenas `passo.wav`.
- O `package.json` aponta para um `icone.png` que não existe.

## Alterações em relação ao backup

- As três versões foram reunidas em um único repositório, e as músicas repetidas ficaram só na pasta `audio/` da raiz.
- Na versão `arquivo-unico-2026-01-14`, os caminhos das músicas passaram de `audio/` para `../../audio/`.

O resto do código não foi alterado.

## Próximos passos (ideia)

- Trocar os blocos por modelos 3D, mesmo que simples.
- Avaliar motores prontos, de preferência com IA integrada.
