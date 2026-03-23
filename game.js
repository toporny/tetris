const canvas = document.getElementById('tetris-canvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreElement = document.getElementById('final-score');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const playerNameInput = document.getElementById('player-name');
const saveBtn = document.getElementById('save-btn');
const saveScoreSection = document.getElementById('save-score-section');
const leaderboardList = document.getElementById('leaderboard-list');
const nextPieceCanvas = document.getElementById('next-piece-canvas');
const nextPieceCtx = nextPieceCanvas.getContext('2d');

// Size setup
const COLS = 10;
const ROWS = 20;
let BLOCK_SIZE = 30;

function resizeCanvas() {
    const container = document.getElementById('game-container');
    const maxWidth = container.clientWidth;
    const maxHeight = container.clientHeight - 50; // 50px na pasek wyników

    // Najpierw sprawdź czy jest miejsce (może się zdarzyć przy init przed layoutem)
    if (maxWidth <= 0 || maxHeight <= 0) return;

    BLOCK_SIZE = Math.floor(Math.min(maxWidth / COLS, maxHeight / ROWS));

    canvas.width = BLOCK_SIZE * COLS;
    canvas.height = BLOCK_SIZE * ROWS;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const COLORS = [
    null,
    '#00FFFF', // I
    '#0000FF', // J
    '#FFA500', // L
    '#FFFF00', // O
    '#00FF00', // S
    '#800080', // T
    '#FF0000'  // Z
];

const SHAPES = [
    [],
    [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
    [[2, 0, 0], [2, 2, 2], [0, 0, 0]], // J
    [[0, 0, 3], [3, 3, 3], [0, 0, 0]], // L
    [[4, 4], [4, 4]], // O
    [[0, 5, 5], [5, 5, 0], [0, 0, 0]], // S
    [[0, 6, 0], [6, 6, 6], [0, 0, 0]], // T
    [[7, 7, 0], [0, 7, 7], [0, 0, 0]]  // Z
];

let board = [];
let score = 0;
let level = 1;
let animationId;
let isGameOver = false;

let piece = {
    matrix: [],
    x: 0,
    y: 0,
    visualY: 0,
    visualX: 0
};

let nextPieceMatrix = [];

let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let fastDrop = false; // Połączony stan (klawiatura + dotyk)
let isKeyboardFastDrop = false;
let isTouchFastDrop = false;
let lastTouchX = 0;
let lastTouchY = 0;
let lastTouchYForDrop = 0; // Próg dla ręcznego opuszczania klocka
let lastTouchMoveTime = 0;
let lastTapTime = 0;

let moveDir = 0; // -1 dla lewo, 1 dla prawo, 0 brak ruchu
let moveCounter = 0;
let isFirstMoveDelay = true;
const MOVE_DELAY = 150; // opóźnienie przed pierwszym powtórzeniem (DAS)
const MOVE_INTERVAL = 80; // czas między kolejnymi przeskokami

let shakeTime = 0;
let shakeMagnitude = 0;

let gameState = 'PLAYING';
let clearingRows = [];
let clearTimer = 0;
const CLEAR_DURATION = 300;
let visualRowOffsets = new Array(20).fill(0);

function createMatrix(w, h) {
    const matrix = [];
    while (h--) {
        matrix.push(new Array(w).fill(0));
    }
    return matrix;
}

function collide(board, piece) {
    const m = piece.matrix;
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < m[y].length; ++x) {
            if (m[y][x] !== 0 &&
                (board[y + piece.y] && board[y + piece.y][x + piece.x]) !== 0) {
                return true;
            }
        }
    }
    return false;
}

function merge(board, piece) {
    piece.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                board[y + piece.y][x + piece.x] = value;
            }
        });
    });
}

function drawBlock(colorId, x, visualY, fadeToWhite = 0) {
    const px = x * BLOCK_SIZE;
    const py = visualY * BLOCK_SIZE;

    ctx.fillStyle = COLORS[colorId];
    ctx.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);

    if (fadeToWhite > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${fadeToWhite})`;
        ctx.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);
    }

    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.strokeRect(px, py, BLOCK_SIZE, BLOCK_SIZE);

    if (fadeToWhite < 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(px, py, BLOCK_SIZE, 4);
        ctx.fillRect(px, py, 4, BLOCK_SIZE);

        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(px, py + BLOCK_SIZE - 4, BLOCK_SIZE, 4);
        ctx.fillRect(px + BLOCK_SIZE - 4, py, 4, BLOCK_SIZE);
    }
}

function drawGrid() {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < COLS; i++) {
        for (let j = 0; j < ROWS; j++) {
            ctx.strokeRect(i * BLOCK_SIZE, j * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
    }
}

function draw() {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid();

    const fade = Math.min(clearTimer / CLEAR_DURATION, 1.0);
    for (let y = 0; y < ROWS; y++) {
        let isClearing = gameState === 'CLEARING' && clearingRows.includes(y);
        let fadeAmount = isClearing ? fade : 0;
        let vOffset = visualRowOffsets[y] || 0;

        for (let x = 0; x < COLS; x++) {
            if (board[y][x] !== 0) {
                drawBlock(board[y][x], x, y + vOffset, fadeAmount);
            }
        }
    }

    if (gameState === 'PLAYING') {
        piece.matrix.forEach((row, dy) => {
            row.forEach((value, dx) => {
                if (value !== 0) {
                    drawBlock(value, piece.visualX + dx, piece.visualY + dy, 0);
                }
            });
        });
    }
}

function playerDrop() {
    piece.y++;
    if (collide(board, piece)) {
        piece.y--;
        merge(board, piece);
        if (!checkLines()) {
            resetPiece();
            AudioManager.playDrop();
        }
    }
    dropCounter = 0;
}

function playerMove(offset) {
    piece.x += offset;
    if (collide(board, piece)) {
        piece.x -= offset;
    } else {
        AudioManager.playMove();
    }
}

function rotateMatrix(matrix, dir) {
    for (let y = 0; y < matrix.length; ++y) {
        for (let x = 0; x < y; ++x) {
            [
                matrix[x][y],
                matrix[y][x],
            ] = [
                    matrix[y][x],
                    matrix[x][y],
                ];
        }
    }
    if (dir > 0) {
        matrix.forEach(row => row.reverse());
    } else {
        matrix.reverse();
    }
}

function playerRotate(dir) {
    const pos = piece.x;
    let offset = 1;
    rotateMatrix(piece.matrix, dir);

    while (collide(board, piece)) {
        piece.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > piece.matrix[0].length) {
            rotateMatrix(piece.matrix, -dir);
            piece.x = pos;
            return;
        }
    }
    AudioManager.playRotate();
}

function getRandomShape() {
    const typeId = Math.floor(Math.random() * 7) + 1;
    return { matrix: JSON.parse(JSON.stringify(SHAPES[typeId])) };
}

function drawNextPiece() {
    const PREVIEW_SIZE = Math.floor(BLOCK_SIZE / 2);
    const cols = nextPieceMatrix[0].length;
    const rows = nextPieceMatrix.length;
    nextPieceCanvas.width = cols * PREVIEW_SIZE;
    nextPieceCanvas.height = rows * PREVIEW_SIZE;

    nextPieceCtx.clearRect(0, 0, nextPieceCanvas.width, nextPieceCanvas.height);

    nextPieceMatrix.forEach((row, y) => {
        row.forEach((val, x) => {
            if (val !== 0) {
                const px = x * PREVIEW_SIZE;
                const py = y * PREVIEW_SIZE;
                nextPieceCtx.fillStyle = COLORS[val];
                nextPieceCtx.fillRect(px, py, PREVIEW_SIZE, PREVIEW_SIZE);
                nextPieceCtx.strokeStyle = '#111';
                nextPieceCtx.lineWidth = 1;
                nextPieceCtx.strokeRect(px, py, PREVIEW_SIZE, PREVIEW_SIZE);

                // Blask
                nextPieceCtx.fillStyle = `rgba(255,255,255,0.2)`;
                nextPieceCtx.fillRect(px + 1, py + 1, PREVIEW_SIZE * 0.4, PREVIEW_SIZE * 0.3);
            }
        });
    });
}

function resetPiece() {
    if (nextPieceMatrix.length === 0) {
        // Pierwsze uruchomienie - wygeneruj następny od razu
        nextPieceMatrix = getRandomShape().matrix;
    }

    piece.matrix = nextPieceMatrix;
    nextPieceMatrix = getRandomShape().matrix;
    piece.y = 0;
    piece.visualY = 0;
    piece.x = (Math.floor(COLS / 2)) - (Math.floor(piece.matrix[0].length / 2));
    piece.visualX = piece.x; // od razu na środku, bez animacji ślizgania

    drawNextPiece();

    if (collide(board, piece)) {
        gameOver();
    }
}

function checkLines() {
    clearingRows = [];
    for (let y = ROWS - 1; y >= 0; --y) {
        let isFull = true;
        for (let x = 0; x < COLS; ++x) {
            if (board[y][x] === 0) {
                isFull = false;
                break;
            }
        }
        if (isFull) {
            clearingRows.push(y);
        }
    }

    if (clearingRows.length > 0) {
        gameState = 'CLEARING';
        clearTimer = 0;

        let linesCount = clearingRows.length;
        AudioManager.playClear(linesCount);

        // Telefon wibruje zależnie od liczby zbitych linii
        if (navigator.vibrate) {
            if (linesCount === 1) navigator.vibrate(50);
            else if (linesCount === 2) navigator.vibrate([100, 50, 100]);
            else if (linesCount === 3) navigator.vibrate([200, 50, 200]);
            else if (linesCount >= 4) navigator.vibrate([300, 50, 300, 50, 300]);
        }

        shakeTime = 0.5; // 0.5s shake time
        if (linesCount === 1) shakeMagnitude = 2;       // minimalny
        else if (linesCount === 2) shakeMagnitude = 6;  // delikatny
        else if (linesCount === 3) shakeMagnitude = 12; // bardzo silne
        else if (linesCount >= 4) shakeMagnitude = 25;  // mega

        return true;
    }
    return false;
}

function finishClearLines() {
    let linesCleared = clearingRows.length;

    let newBoard = createMatrix(COLS, ROWS);
    visualRowOffsets = new Array(ROWS).fill(0);

    let destY = ROWS - 1;
    for (let srcY = ROWS - 1; srcY >= 0; srcY--) {
        if (!clearingRows.includes(srcY)) {
            newBoard[destY] = [...board[srcY]];
            visualRowOffsets[destY] = (srcY - destY);
            destY--;
        }
    }

    board = newBoard;

    let points = 0;
    if (linesCleared === 1) points = 40;
    if (linesCleared === 2) points = 100;
    if (linesCleared === 3) points = 300;
    if (linesCleared === 4) points = 1200;
    score += points;
    scoreElement.innerText = score;

    level = Math.floor(score / 500) + 1;
    levelElement.innerText = level;

    dropInterval = Math.max(150, 1000 - ((level - 1) * 80));

    // Aktualizuj muzykę w tle w zależności od obecnego poziomu 
    AudioManager.playLevelMusic(level);

    gameState = 'DROPPING';
}

function gameOver() {
    isGameOver = true;
    cancelAnimationFrame(animationId);
    finalScoreElement.innerText = score;
    gameOverScreen.classList.remove('hidden');
    saveScoreSection.style.display = 'flex'; // Zresetuj widoczność panelu na wypadek nowej gry
    AudioManager.playGameOver();
}

function update(time = 0) {
    if (isGameOver) return;

    const deltaTime = time - lastTime;
    lastTime = time;

    if (shakeTime > 0) {
        shakeTime -= deltaTime / 1000;
        const container = document.getElementById('game-container');
        if (shakeTime > 0) {
            let shakeX = (Math.random() - 0.5) * 2 * shakeMagnitude;
            let shakeY = (Math.random() - 0.5) * 2 * shakeMagnitude;
            container.style.top = `${shakeY}px`;
            container.style.left = `${shakeX}px`;
        } else {
            container.style.top = '0px';
            container.style.left = '0px';
        }
    }

    if (gameState === 'CLEARING') {
        clearTimer += deltaTime;
        if (clearTimer >= CLEAR_DURATION) {
            finishClearLines();
        }
        draw();
        animationId = requestAnimationFrame(update);
        return;
    }

    if (gameState === 'DROPPING') {
        let allZero = true;
        const dropSpeed = deltaTime * 0.015;
        for (let y = 0; y < ROWS; y++) {
            if (visualRowOffsets[y] < 0) {
                visualRowOffsets[y] += dropSpeed;
                if (visualRowOffsets[y] >= 0) {
                    visualRowOffsets[y] = 0;
                } else {
                    allZero = false;
                }
            }
        }
        if (allZero) {
            gameState = 'PLAYING';
            resetPiece();
        }

        draw();
        animationId = requestAnimationFrame(update);
        return;
    }

    // Sprawdź czy ruch dotykowy wygasł (brak touchmove przez >80ms)
    if (performance.now() - lastTouchMoveTime > 80) {
        isTouchFastDrop = false;
    }

    fastDrop = isKeyboardFastDrop || isTouchFastDrop;

    const d = fastDrop ? dropInterval / 20 : dropInterval;

    dropCounter += deltaTime;
    if (dropCounter > d) {
        playerDrop();
    }

    if (moveDir !== 0) {
        moveCounter += deltaTime;
        let limit = isFirstMoveDelay ? MOVE_DELAY : MOVE_INTERVAL;
        if (moveCounter > limit) {
            playerMove(moveDir);
            moveCounter = 0;
            isFirstMoveDelay = false;
        }
    }

    // Eksponencjalny lerp (ease-out) dla Y i X
    // Wsp. 0.88 oznacza że co klatkę pozostała odległość kurczy się o 12%
    // Im dłuższy deltaTime, tym silniejsza korekcja (niezalezne od fps)
    const lerpFactor = 1 - Math.pow(0.88, deltaTime / 16.67);

    const targetY = piece.y;
    const targetX = piece.x;

    if (fastDrop) {
        piece.visualY = piece.y;
    } else {
        piece.visualY += (targetY - piece.visualY) * Math.min(1, lerpFactor * 1.2);
        if (Math.abs(piece.visualY - targetY) < 0.005) piece.visualY = targetY;
    }

    piece.visualX += (targetX - piece.visualX) * Math.min(1, lerpFactor * 1.8);
    if (Math.abs(piece.visualX - targetX) < 0.005) piece.visualX = targetX;

    draw();
    animationId = requestAnimationFrame(update);
}

function startGame() {
    AudioManager.init();
    board = createMatrix(COLS, ROWS);
    score = 0;
    level = 1;
    dropInterval = 1000;
    scoreElement.innerText = score;
    levelElement.innerText = level;
    isGameOver = false;
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');

    gameState = 'PLAYING';
    clearingRows = [];
    clearTimer = 0;
    visualRowOffsets = new Array(ROWS).fill(0);

    resetPiece();
    lastTime = performance.now();
    update();

    // Rozpocznij muzykę w tle odpowiednio dla pierwszego levelu
    AudioManager.playLevelMusic(level);
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', () => {
    fetchLeaderboard(); // Odświeża tablice przed ewentualnym powrotem do menu po Game overze 
    startGame();
});

// Zapis wyników do bazy
saveBtn.addEventListener('click', () => {
    let name = playerNameInput.value.trim();
    if (!name) name = "Anonymous";

    // Zapisz czasowo przycisk by nie spamować API
    saveBtn.disabled = true;
    saveBtn.innerText = "SAVING...";

    fetch('api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, score: score })
    })
        .then(response => response.json())
        .then(data => {
            if (data.status === 'success') {
                saveScoreSection.style.display = 'none';
                // Zaktualizuj widok interfejsu w tle
                renderLeaderboard(data.data);
            }
        })
        .catch(error => {
            console.error("Save error:", error);
            alert("Connection error!");
        })
        .finally(() => {
            saveBtn.disabled = false;
            saveBtn.innerText = "SAVE SCORE";
        });
});

// Obsługa tablicy wyników
function renderLeaderboard(scoresData) {
    leaderboardList.innerHTML = '';
    if (scoresData.length === 0) {
        leaderboardList.innerHTML = '<li>No scores yet. Be the first!</li>';
        return;
    }

    scoresData.forEach(entry => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="score-name">${entry.name}</span> <span class="score-val">${entry.score} pts</span>`;
        leaderboardList.appendChild(li);
    });
}

function fetchLeaderboard() {
    fetch('api.php')
        .then(response => response.json())
        .then(data => renderLeaderboard(data))
        .catch(error => {
            console.error("Leaderboard load error:", error);
            leaderboardList.innerHTML = '<li>Server error.</li>';
        });
}

// Uruchomienie początkowe
fetchLeaderboard();

// Obsługa ekranu splash - dopiero po kliknięciu pokazuje menu i startuje muzykę
const splashHint = document.getElementById('splash-hint');
const mainMenu = document.getElementById('main-menu');

function handleStartScreenClick(e) {
    // Jeśli menu jest jeszcze ukryte, pokonujemy pierwszy ekran (splash)
    if (mainMenu.classList.contains('hidden')) {
        AudioManager.init();
        AudioManager.playStartScreenMusic();
        splashHint.classList.add('hidden');
        mainMenu.classList.remove('hidden');
    } else {
        // Jeśli menu jest już widoczne, każdy klik w tło (lub divy nad nim) startuje grę
        // Ale ignorujemy kliknięcia, które mogłyby być w przyszłości w inne interaktywne elementy (jeśli by doszły)
        if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') {
            startGame();
        }
    }
}

startScreen.addEventListener('click', handleStartScreenClick);


// Klawiatura
document.addEventListener('keydown', event => {
    // Ignoruj wciskane ciągi z systemu operacyjnego (spam)
    if (event.repeat) return;

    if (isGameOver && event.key !== 'Enter') return;
    if (!startScreen.classList.contains('hidden') && event.key === 'Enter') {
        startGame();
        return;
    }
    if (isGameOver && event.key === 'Enter') {
        startGame();
        return;
    }

    if (gameState !== 'PLAYING') return;

    if (event.key === 'ArrowLeft' && moveDir !== -1) {
        moveDir = -1;
        playerMove(-1); // Natychmiastowy ruch pierwszy
        moveCounter = 0;
        isFirstMoveDelay = true;
    } else if (event.key === 'ArrowRight' && moveDir !== 1) {
        moveDir = 1;
        playerMove(1); // Natychmiastowy ruch pierwszy
        moveCounter = 0;
        isFirstMoveDelay = true;
    } else if (event.key === 'ArrowDown') {
        isKeyboardFastDrop = true;
    }

    switch (event.key) {
        case 'q': case 'Q': playerRotate(-1); break;
        case 'w': case 'W': case 'ArrowUp': playerRotate(1); break;
    }
});

document.addEventListener('keyup', event => {
    if (event.key === 'ArrowDown') {
        isKeyboardFastDrop = false;
    }
    if ((event.key === 'ArrowLeft' && moveDir === -1) ||
        (event.key === 'ArrowRight' && moveDir === 1)) {
        moveDir = 0;
    }
});

// Sterowanie DOTYKOWE (Gesty)
const gameContainer = document.getElementById('game-container');

gameContainer.addEventListener('touchstart', (e) => {
    // Jeśli ekran startowy jest widoczny, nie blokujemy zdarzeń (żeby kliknięcie/tapnięcie mogło zadziałać)
    if (!startScreen.classList.contains('hidden')) return;

    if (isGameOver) return;
    
    // Zapobiegaj domyślnym akcjom (np. scrollowaniu)
    if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
    }

    const touch = e.touches[0];
    lastTouchX = touch.clientX;
    lastTouchY = touch.clientY;
    lastTouchYForDrop = touch.clientY;

    // Detekcja podwójnego tapnięcia dla obrotu
    const currentTime = new Date().getTime();
    const tapLength = currentTime - lastTapTime;
    if (tapLength < 300 && tapLength > 0) {
        if (gameState === 'PLAYING') {
            playerRotate(1);
        }
    }
    lastTapTime = currentTime;
}, { passive: false });

gameContainer.addEventListener('touchmove', (e) => {
    if (isGameOver || gameState !== 'PLAYING') return;
    
    e.preventDefault();

    const touch = e.touches[0];
    const currentX = touch.clientX;
    const currentY = touch.clientY;
    const dx = currentX - lastTouchX;
    
    // Oblicz dy względem ostatniej pozycji (nie startowej) dla płynnej detekcji ruchu
    const dy = currentY - lastTouchY;
    lastTouchY = currentY;
    lastTouchMoveTime = performance.now();

    // Przesuń klocek poziomo (X)
    const thresholdX = BLOCK_SIZE * 0.8;
    if (Math.abs(dx) >= thresholdX) {
        const moves = Math.floor(Math.abs(dx) / thresholdX);
        const dir = Math.sign(dx);
        for (let i = 0; i < moves; i++) {
            playerMove(dir);
        }
        lastTouchX += dir * moves * thresholdX;
    }

    // Swobodny swipe down dla opuszczania (proporcjonalny do ruchu palca)
    const dyForDrop = currentY - lastTouchYForDrop;
    const thresholdY = BLOCK_SIZE; // Jeden krok opadu co pełną wysokość bloku (1:1)

    if (dyForDrop >= thresholdY) {
        const drops = Math.floor(dyForDrop / thresholdY);
        for (let i = 0; i < drops; i++) {
            playerDrop();
        }
        lastTouchYForDrop += drops * thresholdY;
    }
}, { passive: false });

gameContainer.addEventListener('touchend', (e) => {
    // Brak automatycznego przyspieszenia dla dotyku (poprawka 1:1)
}, { passive: false });

gameContainer.addEventListener('touchcancel', (e) => {
    // Brak automatycznego przyspieszenia dla dotyku (poprawka 1:1)
}, { passive: false });



