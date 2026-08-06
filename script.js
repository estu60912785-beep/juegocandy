const SIZE = 6;

const SYMBOLS = ["💖", "🌙", "⭐", "🌸", "💎"];

const HEART_MASK = [
  [0, 1, 1, 0, 1, 1],
  [1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1],
  [0, 1, 1, 1, 1, 0],
  [0, 0, 1, 1, 0, 0],
  [0, 0, 1, 1, 0, 0],
];

const LEVELS = [
  { moves: 18, target: 700 },
  { moves: 17, target: 1000 },
  { moves: 16, target: 1300 },
  { moves: 15, target: 1600 },
];

const UNLOCKS = [
  "Nivel 2: mariposa mágica 🦋",
  "Nivel 3: fondo Aurora 🌈",
  "Nivel 4: corona brillante 👑",
  "Premio final: corazón dorado 💛",
];

const $ = (selector) => document.querySelector(selector);

let board = [];
let selected = null;
let locked = true;
let level = 0;
let moves = 0;
let score = 0;
let soundOn = true;
let audio = null;
let musicTimer = null;
let musicNote = 0;

/* CREAR UNA FIGURA */

function candy(type, special = "") {
  return { type, special };
}

function randomCandy() {
  const type = Math.floor(Math.random() * SYMBOLS.length);
  return candy(type);
}

function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/* SONIDOS DEL JUEGO */

function playSound(name) {
  if (!soundOn) return;

  audio ||= new (
    window.AudioContext ||
    window.webkitAudioContext
  )();

  const sounds = {
    select: [520, 0.06],
    move: [650, 0.08],
    match: [850, 0.14],
    bad: [170, 0.15],
    win: [1000, 0.4],
    lose: [140, 0.4],
    special: [1250, 0.25],
  };

  const sound = sounds[name] || sounds.select;
  const frequency = sound[0];
  const duration = sound[1];

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type =
    name === "bad" || name === "lose"
      ? "sawtooth"
      : "sine";

  oscillator.frequency.value = frequency;
  gain.gain.value = 0.1;

  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audio.currentTime + duration
  );

  oscillator.connect(gain);
  gain.connect(audio.destination);

  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
}

/* MÚSICA DE FONDO */

function startMusic() {
  if (!soundOn || musicTimer) return;

  audio ||= new (
    window.AudioContext ||
    window.webkitAudioContext
  )();

  const melody = [
    262,
    330,
    392,
    330,
    294,
    349,
    440,
    349,
  ];

  musicTimer = setInterval(() => {
    if (!soundOn) return;

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = "sine";

    oscillator.frequency.value =
      melody[musicNote % melody.length];

    musicNote++;

    gain.gain.value = 0.025;

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + 0.45
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + 0.45);
  }, 520);
}

function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = null;
}

/* INICIAR NIVEL */

function startLevel() {
  moves = LEVELS[level].moves;
  score = 0;
  selected = null;
  locked = false;

  // Crea un tablero hasta encontrar uno con jugadas.
  do {
    createBoard();
  } while (!hasPossibleMove());

  render();

  updateMessage(
    "Forma grupos de 3 figuras iguales."
  );

  $("#resultScreen").classList.add("hidden");
  $("#pauseScreen").classList.add("hidden");
}

/* CREAR TABLERO EN FORMA DE CORAZÓN */

function createBoard() {
  board = Array.from(
    { length: SIZE },
    () => Array(SIZE).fill(null)
  );

  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      if (!HEART_MASK[row][column]) {
        board[row][column] = null;
        continue;
      }

      let newCandy;
      let horizontalMatch;
      let verticalMatch;

      do {
        newCandy = randomCandy();

        horizontalMatch =
          column >= 2 &&
          HEART_MASK[row][column - 1] &&
          HEART_MASK[row][column - 2] &&
          board[row][column - 1] !== null &&
          board[row][column - 2] !== null &&
          newCandy.type ===
            board[row][column - 1].type &&
          newCandy.type ===
            board[row][column - 2].type;

        verticalMatch =
          row >= 2 &&
          HEART_MASK[row - 1][column] &&
          HEART_MASK[row - 2][column] &&
          board[row - 1][column] !== null &&
          board[row - 2][column] !== null &&
          newCandy.type ===
            board[row - 1][column].type &&
          newCandy.type ===
            board[row - 2][column].type;

      } while (horizontalMatch || verticalMatch);

      board[row][column] = newCandy;
    }
  }
}

/* MOSTRAR EL TABLERO */

function render(marked = new Set(), falling = false) {
  $("#board").innerHTML = "";

  board.forEach((row, rowNumber) => {
    row.forEach((item, columnNumber) => {
      const button = document.createElement("button");

      button.className = "cell";

      if (!HEART_MASK[rowNumber][columnNumber]) {
        button.classList.add("heart-hole");
        button.disabled = true;
        $("#board").append(button);
        return;
      }

      button.setAttribute(
        "aria-label",
        `Figura fila ${rowNumber + 1}, columna ${columnNumber + 1}`
      );

      if (
        selected?.r === rowNumber &&
        selected?.c === columnNumber
      ) {
        button.classList.add("selected");
      }

      if (marked.has(`${rowNumber}-${columnNumber}`)) {
        button.classList.add("matched");
      }

      if (falling) {
        button.classList.add("falling");
      }

      if (item) {
        const specialClass = item.special
          ? `special-${item.special}`
          : "";

        button.innerHTML = `
          <span class="symbol ${specialClass}">
            ${SYMBOLS[item.type]}
          </span>
        `;
      }

      button.onclick = () => {
        choose(rowNumber, columnNumber);
      };

      $("#board").append(button);
    });
  });

  updateHud();
}

/* SELECCIONAR E INTERCAMBIAR FIGURAS */

async function choose(row, column) {
  if (locked) return;

  if (!selected) {
    selected = { r: row, c: column };
    playSound("select");
    render();
    return;
  }

  if (
    selected.r === row &&
    selected.c === column
  ) {
    selected = null;
    render();
    return;
  }

  const next = {
    r: row,
    c: column,
  };

  const distance =
    Math.abs(selected.r - row) +
    Math.abs(selected.c - column);

  if (distance !== 1) {
    selected = next;

    updateMessage(
      "Elige una figura que esté a su lado."
    );

    render();
    return;
  }

  locked = true;

  playSound("move");

  swap(selected, next);
  render();

  await wait(220);

  const specialMatches =
    activateSpecials(selected, next);

  const matches = findMatches();

  specialMatches.forEach((position) => {
    matches.add(position);
  });

  // El movimiento no creó una combinación.
  if (!matches.size) {
    swap(selected, next);

    selected = null;
    locked = false;

    playSound("bad");

    updateMessage(
      "Ese movimiento no forma una combinación."
    );

    render();
    return;
  }

  moves--;

  const specialPosition = { ...next };

  selected = null;

  await removeMatches(
    matches,
    specialPosition
  );

  locked = false;

  render();
  checkResult();
}

/* INTERCAMBIAR DOS CASILLAS */

function swap(first, second) {
  const temporary =
    board[first.r][first.c];

  board[first.r][first.c] =
    board[second.r][second.c];

  board[second.r][second.c] =
    temporary;
}

/* ACTIVAR FIGURAS ESPECIALES */

function activateSpecials(first, second) {
  const result = new Set();

  for (const position of [first, second]) {
    const item =
      board[position.r][position.c];

    if (!item?.special) continue;

    result.add(
      `${position.r}-${position.c}`
    );

    if (item.special === "striped") {
      for (
        let column = 0;
        column < SIZE;
        column++
      ) {
        if (HEART_MASK[position.r][column]) {
          result.add(
            `${position.r}-${column}`
          );
        }
      }
    }

    if (item.special === "rainbow") {
      const other =
        position === first
          ? board[second.r][second.c]
          : board[first.r][first.c];

      board.forEach((row, rowNumber) => {
        row.forEach((figure, columnNumber) => {
          if (figure?.type === other?.type) {
            result.add(
              `${rowNumber}-${columnNumber}`
            );
          }
        });
      });
    }
  }

  if (result.size) {
    playSound("special");
  }

  return result;
}

/* BUSCAR COMBINACIONES */

function findMatches() {
  const found = new Set();

  // Buscar combinaciones horizontales.
  for (let row = 0; row < SIZE; row++) {
    let column = 0;

    while (column < SIZE) {
      const item = board[row][column];

      if (!item) {
        column++;
        continue;
      }

      let end = column + 1;

      while (
        end < SIZE &&
        board[row][end] &&
        board[row][end].type === item.type
      ) {
        end++;
      }

      if (end - column >= 3) {
        for (
          let position = column;
          position < end;
          position++
        ) {
          found.add(`${row}-${position}`);
        }
      }

      column = end;
    }
  }

  // Buscar combinaciones verticales.
  for (let column = 0; column < SIZE; column++) {
    let row = 0;

    while (row < SIZE) {
      const item = board[row][column];

      if (!item) {
        row++;
        continue;
      }

      let end = row + 1;

      while (
        end < SIZE &&
        board[end][column] &&
        board[end][column].type === item.type
      ) {
        end++;
      }

      if (end - row >= 3) {
        for (
          let position = row;
          position < end;
          position++
        ) {
          found.add(`${position}-${column}`);
        }
      }

      row = end;
    }
  }

  return found;
}

/* ELIMINAR COMBINACIONES */

async function removeMatches(
  matches,
  specialPosition
) {
  const amount = matches.size;

  const special =
    amount >= 5
      ? "rainbow"
      : amount === 4
        ? "striped"
        : "";

  render(matches);

  playSound("match");
  showSweet();

  await wait(600);

  matches.forEach((key) => {
    const [row, column] =
      key.split("-").map(Number);

    board[row][column] = null;
  });

  score += amount * 70;

  dropCandies();
  preventAutomaticMatches();

  // Mezcla automáticamente si ya no quedan jugadas.
  if (!hasPossibleMove()) {
    updateMessage(
      "No quedan movimientos. Mezclando figuras..."
    );

    do {
      createBoard();
    } while (!hasPossibleMove());

    playSound("special");
  }

  // Crea una figura especial.
  if (special) {
    const item =
      board[specialPosition.r][specialPosition.c];

    if (item) {
      board[specialPosition.r][specialPosition.c] =
        candy(item.type, special);

      playSound("special");
    }
  }

  render(new Set(), true);

  await wait(650);

  updateMessage(
    special
      ? "¡Creaste una figura especial!"
      : "¡Muy bien! Realiza otro movimiento."
  );
}

/* HACER CAER LAS FIGURAS */

function dropCandies() {
  for (let column = 0; column < SIZE; column++) {
    const activeRows = [];
    const remaining = [];

    for (
      let row = SIZE - 1;
      row >= 0;
      row--
    ) {
      if (HEART_MASK[row][column]) {
        activeRows.push(row);
      }

      if (
        HEART_MASK[row][column] &&
        board[row][column]
      ) {
        remaining.push(
          board[row][column]
        );
      }
    }

    activeRows.forEach((row, index) => {
      board[row][column] =
        remaining[index] || randomCandy();
    });
  }
}

/* EVITAR COMBINACIONES AUTOMÁTICAS */

function preventAutomaticMatches() {
  let matches = findMatches();
  let tries = 0;

  while (matches.size && tries < 100) {
    matches.forEach((key) => {
      const [row, column] =
        key.split("-").map(Number);

      board[row][column] = randomCandy();
    });

    matches = findMatches();
    tries++;
  }
}

/* COMPROBAR SI HAY MOVIMIENTOS */

function hasPossibleMove() {
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const directions = [
        [0, 1],
        [1, 0],
      ];

      for (
        const [rowChange, columnChange]
        of directions
      ) {
        const nextRow =
          row + rowChange;

        const nextColumn =
          column + columnChange;

        if (
          nextRow >= SIZE ||
          nextColumn >= SIZE
        ) {
          continue;
        }

        if (
          !HEART_MASK[row][column] ||
          !HEART_MASK[nextRow][nextColumn]
        ) {
          continue;
        }

        swap(
          { r: row, c: column },
          { r: nextRow, c: nextColumn }
        );

        const valid =
          findMatches().size > 0;

        swap(
          { r: row, c: column },
          { r: nextRow, c: nextColumn }
        );

        if (valid) {
          return true;
        }
      }
    }
  }

  return false;
}

/* ACTUALIZAR INFORMACIÓN */

function updateHud() {
  const data = LEVELS[level];

  $("#level").textContent = level + 1;
  $("#score").textContent = score;
  $("#moves").textContent = moves;
  $("#target").textContent = data.target;

  $("#unlockText").textContent =
    UNLOCKS[level];
}

function updateMessage(text) {
  $("#message").textContent = text;
  updateHud();
}

/* COMPROBAR SI GANÓ O PERDIÓ */

function checkResult() {
  if (score >= LEVELS[level].target) {
    showResult(true);
    return;
  }

  if (moves <= 0) {
    showResult(false);
  }
}

/* CALCULAR ESTRELLAS */

function earnedStars() {
  const target = LEVELS[level].target;

  if (score >= target && moves >= 8) {
    return 3;
  }

  if (score >= target && moves >= 4) {
    return 2;
  }

  if (score >= target) {
    return 1;
  }

  return 0;
}

/* MOSTRAR RESULTADO */

function showResult(won) {
  locked = true;
  stopMusic();

  const stars = earnedStars();
  const lastLevel =
    level === LEVELS.length - 1;

  $("#resultStars").textContent =
    "★".repeat(stars) +
    "☆".repeat(3 - stars);

  $("#finalScore").textContent = score;

  if (won && lastLevel) {
    $("#resultTitle").textContent =
      "¡Terminaste el juego!";

    $("#resultMessage").textContent =
      `Conseguiste ${stars} estrellas y desbloqueaste el corazón dorado 💛.`;

    $("#continueButton").textContent =
      "JUGAR DE NUEVO";
  } else if (won) {
    $("#resultTitle").textContent =
      "¡Ganaste!";

    $("#resultMessage").textContent =
      `Conseguiste ${stars} estrella${
        stars === 1 ? "" : "s"
      }. ¿Quieres seguir jugando?`;

    $("#continueButton").textContent =
      "SIGUIENTE NIVEL";
  } else {
    $("#resultTitle").textContent =
      "No has ganado todavía";

    $("#resultMessage").textContent =
      `Te faltaron ${Math.max(
        0,
        LEVELS[level].target - score
      )} puntos. ¿Quieres volver a intentarlo?`;

    $("#continueButton").textContent =
      "VOLVER A INTENTAR";
  }

  $("#continueButton").dataset.won = won;
  $("#continueButton").dataset.last = lastLevel;

  $("#resultScreen").classList.remove(
    "hidden"
  );

  playSound(won ? "win" : "lose");
}

/* MENSAJE EXCELENTE */

function showSweet() {
  const text = $("#sweetText");

  text.textContent = "¡EXCELENTE!";

  text.classList.remove("show");

  void text.offsetWidth;

  text.classList.add("show");
}

/* MOSTRAR PISTA */

function showHint() {
  document
    .querySelectorAll(".hinted")
    .forEach((cell) => {
      cell.classList.remove("hinted");
    });

  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const directions = [
        [0, 1],
        [1, 0],
      ];

      for (
        const [rowChange, columnChange]
        of directions
      ) {
        const nextRow =
          row + rowChange;

        const nextColumn =
          column + columnChange;

        if (
          nextRow >= SIZE ||
          nextColumn >= SIZE
        ) {
          continue;
        }

        if (
          !HEART_MASK[row][column] ||
          !HEART_MASK[nextRow][nextColumn]
        ) {
          continue;
        }

        swap(
          { r: row, c: column },
          { r: nextRow, c: nextColumn }
        );

        const valid =
          findMatches().size > 0;

        swap(
          { r: row, c: column },
          { r: nextRow, c: nextColumn }
        );

        if (valid) {
          const cells =
            $("#board").children;

          cells[
            row * SIZE + column
          ].classList.add("hinted");

          cells[
            nextRow * SIZE + nextColumn
          ].classList.add("hinted");

          updateMessage(
            "💡 Intercambia las dos figuras iluminadas."
          );

          return;
        }
      }
    }
  }

  // Si no encuentra movimientos, mezcla el tablero.
  updateMessage(
    "No quedan movimientos. Mezclando figuras..."
  );

  playSound("special");

  setTimeout(() => {
    do {
      createBoard();
    } while (!hasPossibleMove());

    selected = null;

    render();

    updateMessage(
      "¡Tablero mezclado! Ya puedes continuar."
    );

    showHint();
  }, 700);
}

/* BOTONES DEL JUEGO */

$("#playButton").onclick = () => {
  $("#startScreen").classList.add("hidden");

  startLevel();

  locked = true;

  $("#tutorial").classList.remove("hidden");

  playSound("select");
  startMusic();
};

$("#tutorialButton").onclick = () => {
  $("#tutorial").classList.add("hidden");

  locked = false;

  showHint();
};

$("#hintButton").onclick = () => {
  if (!locked) {
    showHint();
  }
};

$("#soundButton").onclick = () => {
  soundOn = !soundOn;

  $("#soundButton").textContent =
    soundOn ? "🔊" : "🔇";

  if (soundOn) {
    playSound("select");
    startMusic();
  } else {
    stopMusic();
  }
};

$("#pauseButton").onclick = () => {
  locked = true;

  stopMusic();

  $("#pauseScreen").classList.remove("hidden");
};

$("#resumeButton").onclick = () => {
  $("#pauseScreen").classList.add("hidden");

  locked = false;

  startMusic();
};

$("#restartButton").onclick = () => {
  startLevel();
  startMusic();
};

$("#continueButton").onclick = (event) => {
  const won =
    event.currentTarget.dataset.won === "true";

  const last =
    event.currentTarget.dataset.last === "true";

  if (won) {
    if (last) {
      level = 0;
    } else {
      level++;
    }
  }

  startLevel();
  startMusic();
};

$("#newGameButton").onclick = () => {
  level = 0;

  startLevel();
  startMusic();
};