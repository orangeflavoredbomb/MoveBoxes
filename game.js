const levels = [
  [
    "  #####   ",
    "###   #   ",
    "# $ # ### ",
    "# #  .  # ",
    "#  @ #  # ",
    "###  #  # ",
    "  #  ###  ",
    "  ####    ",
    "          ",
    "          "
],
  [
    " #####    ",
    " #   #    ",
    " #   #    ",
    "## $$##   ",
    "#  $  #   ",
    "# ... #   ",
    "#  @  #   ",
    "#######   ",
    "          ",
    "          "
],
  [
    "          ",
    " ####     ",
    " #@ ###   ",
    " # $  #   ",
    "###   ##  ",
    "#.#    #  ",
    "#.$  # #  ",
    "#.   $ #  ",
    "########  ",
    "          "
],
  [
    " ####     ",
    "##  #     ",
    "# @$#     ",
    "##$ ##    ",
    "## $ #    ",
    "#.$  #    ",
    "#..*.#    ",
    "######    ",
    "          ",
    "          "
]
];
// 简单的第一个关卡，方便测试
let level1 = [
    "  #####",
    "###   #",
    "# @$  #",
    "#  $. #",
    "### . #",
    "  #####"
];

const TILES = {
    FLOOR: ' ',
    WALL: '#',
    TARGET: '.',
    BOX: '$',
    PLAYER: '@',
    BOX_ON_TARGET: '*',
    PLAYER_ON_TARGET: '+'
};

let currentLevelIndex = 0;
let map = [];
let playerPos = { x: 0, y: 0 };

const gameBoard = document.getElementById('game-board');
const levelNumDisplay = document.getElementById('level-num');
const resetBtn = document.getElementById('reset-btn');
const levelSelect = document.getElementById('level-select');
const toggleEditorBtn = document.getElementById('toggle-editor-btn');
const editorPanel = document.getElementById('editor-panel');
const editorBoard = document.getElementById('editor-board');
const editorStats = document.getElementById('editor-stats');
const editorNewBtn = document.getElementById('editor-new');
const editorLoadBtn = document.getElementById('editor-load-current');
const editorSaveNewBtn = document.getElementById('editor-save-new');
const editorSaveOverBtn = document.getElementById('editor-save-over');
const editorUndoBtn = document.getElementById('editor-undo');
const bgmAudio = document.getElementById('bgm-audio');
const toggleBgmBtn = document.getElementById('toggle-bgm-btn');
const editorExportBtnId = 'editor-export-code';
const btnUp = document.getElementById('btn-up');
const btnDown = document.getElementById('btn-down');
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');

function setupLevelSelect() {
    if (!levelSelect) return;
    levelSelect.innerHTML = '';
    const total = 1 + levels.length; // level1 + levels[]
    for (let i = 0; i < total; i++) {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = `第 ${i + 1} 关`;
        levelSelect.appendChild(opt);
    }
    levelSelect.value = String(currentLevelIndex);
    levelSelect.addEventListener('change', () => {
        const idx = parseInt(levelSelect.value, 10) || 0;
        initLevel(idx);
    });
}

// ---------- Editor ----------
let editorMode = false;
const EDITOR_W = 10, EDITOR_H = 10;
// cell: { wall, box, target, player }
let editorData = [];
let editorTool = 'wall';
let wallDrawing = false;
let wallStartArmed = false;
let editorHistory = [];
const EDITOR_HISTORY_LIMIT = 50;

function snapshotEditor() {
    // deep copy
    const snap = JSON.parse(JSON.stringify(editorData));
    editorHistory.push(snap);
    if (editorHistory.length > EDITOR_HISTORY_LIMIT) editorHistory.shift();
}

function initEditorData(blank = true) {
    editorData = [];
    for (let y = 0; y < EDITOR_H; y++) {
        const row = [];
        for (let x = 0; x < EDITOR_W; x++) {
            row.push({ wall: false, box: false, target: false, player: false });
        }
        editorData.push(row);
    }
    if (!blank) {
        loadLevelIntoEditor(currentLevelIndex);
    }
    renderEditor();
}

function countEditorItems() {
    let boxes = 0, targets = 0, players = 0;
    for (let y = 0; y < EDITOR_H; y++) {
        for (let x = 0; x < EDITOR_W; x++) {
            const c = editorData[y][x];
            if (c.box) boxes++;
            if (c.target) targets++;
            if (c.player) players++;
        }
    }
    return { boxes, targets, players };
}

function renderEditor() {
    if (!editorBoard) return;
    editorBoard.innerHTML = '';
    const { boxes, targets, players } = countEditorItems();
    if (editorStats) {
        editorStats.textContent = `箱子:${boxes}  目标:${targets}  人:${players}`;
    }
    for (let y = 0; y < EDITOR_H; y++) {
        for (let x = 0; x < EDITOR_W; x++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.x = String(x);
            cell.dataset.y = String(y);
            const c = editorData[y][x];
            if (c.wall) {
                cell.classList.add('cell-wall');
            } else {
                cell.classList.add('cell-floor');
                if (c.target) {
                    const tg = document.createElement('div');
                    tg.classList.add('target');
                    cell.appendChild(tg);
                }
                if (c.box) {
                    const bx = document.createElement('div');
                    bx.classList.add('box');
                    if (c.target) bx.classList.add('box-on-target');
                    cell.appendChild(bx);
                }
                if (c.player) {
                    const pl = document.createElement('div');
                    pl.classList.add('player');
                    cell.appendChild(pl);
                }
            }
            cell.addEventListener('click', () => {
                onEditorCellClick(x, y, true);
            });
            editorBoard.appendChild(cell);
        }
    }
}

// 还原为单点放置：不使用墙的拖绘和点击结束模式

function onEditorCellClick(x, y, pushHistory) {
    const cell = editorData[y][x];
    if (pushHistory) snapshotEditor();
    if (editorTool === 'wall') {
        Object.assign(cell, { wall: true, box: false, target: false, player: false });
    } else if (editorTool === 'eraser') {
        Object.assign(cell, { wall: false, box: false, target: false, player: false });
    } else if (editorTool === 'box') {
        if (cell.wall) cell.wall = false;
        cell.box = true;
    } else if (editorTool === 'target') {
        if (cell.wall) cell.wall = false;
        cell.target = true;
    } else if (editorTool === 'player') {
        if (cell.wall) cell.wall = false;
        // ensure unique player
        if (pushHistory) snapshotEditor();
        for (let yy = 0; yy < EDITOR_H; yy++) {
            for (let xx = 0; xx < EDITOR_W; xx++) {
                editorData[yy][xx].player = false;
            }
        }
        cell.player = true;
    }
    renderEditor();
}

function setupEditorUI() {
    if (!toggleEditorBtn) return;
    toggleEditorBtn.addEventListener('click', () => {
        editorMode = !editorMode;
        if (editorPanel) editorPanel.style.display = editorMode ? 'block' : 'none';
        toggleEditorBtn.textContent = editorMode ? '退出编辑器' : '进入编辑器';
        if (editorMode) {
            initEditorData(false);
            editorHistory = [];
        }
    });
    // tools
    const toolRadios = document.querySelectorAll('input[name="tool"]');
    toolRadios.forEach(r => {
        r.addEventListener('change', () => {
            if (r.checked) editorTool = r.value;
        });
    });
    if (editorNewBtn) {
        editorNewBtn.addEventListener('click', () => initEditorData(true));
    }
    if (editorLoadBtn) {
        editorLoadBtn.addEventListener('click', () => {
            initEditorData(false);
        });
    }
    if (editorUndoBtn) {
        editorUndoBtn.addEventListener('click', () => {
            if (editorHistory.length > 0) {
                const snap = editorHistory.pop();
                editorData = snap;
                renderEditor();
            }
        });
    }
    if (editorSaveNewBtn) {
        editorSaveNewBtn.addEventListener('click', () => {
            const level = buildLevelFromEditor();
            if (!level) return;
            levels.push(level);
            setupLevelSelect();
            // 选到新关并加载
            initLevel(levels.length); // 因为 index 0 是 level1
            alert('已保存为新关卡');
        });
    }
    if (editorSaveOverBtn) {
        editorSaveOverBtn.addEventListener('click', () => {
            const level = buildLevelFromEditor();
            if (!level) return;
            if (currentLevelIndex === 0) {
                // 覆盖 level1
                level1 = level;
            } else {
                levels[currentLevelIndex - 1] = level;
            }
            setupLevelSelect();
            initLevel(currentLevelIndex);
            alert('已覆盖当前关卡');
        });
    }
}

function loadLevelIntoEditor(index) {
    // Start from blank
    for (let y = 0; y < EDITOR_H; y++) {
        for (let x = 0; x < EDITOR_W; x++) {
            editorData[y][x] = { wall: false, box: false, target: false, player: false };
        }
    }
    const levelData = (index === 0) ? level1 : levels[index - 1];
    const h = Math.min(EDITOR_H, levelData.length);
    for (let y = 0; y < h; y++) {
        const row = levelData[y];
        const w = Math.min(EDITOR_W, row.length);
        for (let x = 0; x < w; x++) {
            const ch = row[x];
            const c = editorData[y][x];
            if (ch === '#') c.wall = true;
            else if (ch === '.') c.target = true;
            else if (ch === '$') c.box = true;
            else if (ch === '@') c.player = true;
            else if (ch === '*') { c.box = true; c.target = true; }
            else if (ch === '+') { c.player = true; c.target = true; }
        }
    }
    renderEditor();
}

function buildLevelFromEditor() {
    const { boxes, targets, players } = countEditorItems();
    if (players !== 1) {
        alert('必须且只能有 1 个玩家起点');
        return null;
    }
    if (boxes < 1) {
        alert('至少需要 1 个箱子');
        return null;
    }
    if (targets !== boxes) {
        alert('目标数量必须与箱子数量相等');
        return null;
    }
    // Convert to char map
    const rows = [];
    for (let y = 0; y < EDITOR_H; y++) {
        let s = '';
        for (let x = 0; x < EDITOR_W; x++) {
            const c = editorData[y][x];
            let ch = ' ';
            if (c.wall) ch = '#';
            else if (c.player && c.target) ch = '+';
            else if (c.box && c.target) ch = '*';
            else if (c.player) ch = '@';
            else if (c.box) ch = '$';
            else if (c.target) ch = '.';
            s += ch;
        }
        rows.push(s);
    }
    return rows;
}

function getTile(x, y) {
    if (y < 0 || y >= map.length) return TILES.WALL;
    if (x < 0 || x >= map[y].length) return TILES.WALL;
    return map[y][x];
}

function setTile(x, y, value) {
    if (y < 0 || y >= map.length) return;
    if (x < 0 || x >= map[y].length) return;
    map[y][x] = value;
}

function isWall(x, y) {
    return getTile(x, y) === TILES.WALL;
}

function isDeadSquareForBox(x, y) {
    if (getTile(x, y) === TILES.TARGET) return false;
    const horizontalWalls = isWall(x - 1, y) && isWall(x + 1, y);
    const verticalWalls = isWall(x, y - 1) && isWall(x, y + 1);
    const corner1 = isWall(x - 1, y) && isWall(x, y - 1);
    const corner2 = isWall(x + 1, y) && isWall(x, y - 1);
    const corner3 = isWall(x - 1, y) && isWall(x, y + 1);
    const corner4 = isWall(x + 1, y) && isWall(x, y + 1);
    return horizontalWalls || verticalWalls || corner1 || corner2 || corner3 || corner4;
}

function initLevel(index) {
    currentLevelIndex = index;
    levelNumDisplay.textContent = index + 1;
    if (levelSelect) levelSelect.value = String(currentLevelIndex);
    
    // 使用 level1 作为演示，或者从 levels 数组中选取
    const levelData = (index === 0) ? level1 : levels[index - 1];
    
    map = levelData.map(row => row.split(''));
    
    // Find player position
    for (let y = 0; y < map.length; y++) {
        for (let x = 0; x < map[y].length; x++) {
            if (map[y][x] === TILES.PLAYER || map[y][x] === TILES.PLAYER_ON_TARGET) {
                playerPos = { x, y };
            }
        }
    }
    
    render();
}

function render() {
    gameBoard.innerHTML = '';
    const rows = map.length;
    const cols = Math.max(...map.map(row => row.length));
    const maxW = Math.min(window.innerWidth * 0.9, 480);
    const sizeW = Math.floor(maxW / cols);
    const cellSize = Math.max(28, Math.min(48, sizeW));
    gameBoard.style.gridTemplateColumns = `repeat(${cols}, ${cellSize}px)`;
    gameBoard.style.gridTemplateRows = `repeat(${rows}, ${cellSize}px)`;
    
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < (map[y] ? map[y].length : 0); x++) {
            const ch = map[y][x];
            if (ch && ch !== ' ') {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (!isFinite(minX)) { minX = 0; maxX = cols - 1; minY = 0; maxY = rows - 1; }
    
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            
            const ch = (map[y] && map[y][x]) || ' ';
            const outside = (x < minX || x > maxX || y < minY || y > maxY);
            const tile = ch;
            
            if (tile === TILES.WALL) cell.classList.add('cell-wall');
            else if (outside) cell.classList.add('cell-void');
            else cell.classList.add('cell-floor');
            
            if (tile === TILES.TARGET) {
                const target = document.createElement('div');
                target.classList.add('target');
                cell.appendChild(target);
            } else if (tile === TILES.BOX) {
                const box = document.createElement('div');
                box.classList.add('box');
                cell.appendChild(box);
            } else if (tile === TILES.BOX_ON_TARGET) {
                const box = document.createElement('div');
                box.classList.add('box', 'box-on-target');
                cell.appendChild(box);
            } else if (tile === TILES.PLAYER) {
                const player = document.createElement('div');
                player.classList.add('player', 'player-cat');
                cell.appendChild(player);
            } else if (tile === TILES.PLAYER_ON_TARGET) {
                const target = document.createElement('div');
                target.classList.add('target');
                cell.appendChild(target);
                const player = document.createElement('div');
                player.classList.add('player', 'player-cat');
                cell.appendChild(player);
            }
            
            gameBoard.appendChild(cell);
        }
    }
}

function move(dx, dy) {
    const newX = playerPos.x + dx;
    const newY = playerPos.y + dy;
    
    const targetTile = getTile(newX, newY);
    
    // 1. Blocked by wall
    if (targetTile === TILES.WALL) return;

    // 2. Try to push box
    if (targetTile === TILES.BOX || targetTile === TILES.BOX_ON_TARGET) {
        const boxNewX = newX + dx;
        const boxNewY = newY + dy;
        const boxTargetTile = getTile(boxNewX, boxNewY);
        
        if ((boxTargetTile === TILES.FLOOR || boxTargetTile === TILES.TARGET) && !isDeadSquareForBox(boxNewX, boxNewY)) {
            // Move box
            setTile(boxNewX, boxNewY, (boxTargetTile === TILES.TARGET) ? TILES.BOX_ON_TARGET : TILES.BOX);
            // Clear box's old position so player can move into it
            setTile(newX, newY, (targetTile === TILES.BOX_ON_TARGET) ? TILES.TARGET : TILES.FLOOR);
            
            updatePlayerPos(newX, newY);
            checkWin();
        }
    } 
    // 3. Move to floor or target
    else if (targetTile === TILES.FLOOR || targetTile === TILES.TARGET) {
        updatePlayerPos(newX, newY);
    }
    
    render();
}

function updatePlayerPos(newX, newY) {
    // Current tile cleanup (where player WAS)
    const currentTile = getTile(playerPos.x, playerPos.y);
    setTile(playerPos.x, playerPos.y, (currentTile === TILES.PLAYER_ON_TARGET) ? TILES.TARGET : TILES.FLOOR);
    
    // New tile update (where player IS GOING)
    const targetTile = getTile(newX, newY);
    setTile(newX, newY, (targetTile === TILES.TARGET) ? TILES.PLAYER_ON_TARGET : TILES.PLAYER);
    
    playerPos = { x: newX, y: newY };
}

function checkWin() {
    let won = true;
    for (let y = 0; y < map.length; y++) {
        for (let x = 0; x < map[y].length; x++) {
            if (map[y][x] === TILES.BOX) {
                won = false;
                break;
            }
        }
    }
    
    if (won) {
        setTimeout(() => {
            alert('恭喜过关！');
            if (currentLevelIndex < levels.length) {
                initLevel(currentLevelIndex + 1);
            } else {
                alert('你已经通关了所有关卡！');
                initLevel(0);
            }
        }, 100);
    }
}

window.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
            move(0, -1);
            break;
        case 'ArrowDown':
        case 's':
        case 'S':
            move(0, 1);
            break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
            move(-1, 0);
            break;
        case 'ArrowRight':
        case 'd':
        case 'D':
            move(1, 0);
            break;
    }
});

resetBtn.addEventListener('click', () => {
    initLevel(currentLevelIndex);
});

// Initialize first level
setupLevelSelect();
setupEditorUI();
initLevel(0);

if (btnUp) btnUp.addEventListener('click', () => move(0, -1));
if (btnDown) btnDown.addEventListener('click', () => move(0, 1));
if (btnLeft) btnLeft.addEventListener('click', () => move(-1, 0));
if (btnRight) btnRight.addEventListener('click', () => move(1, 0));
window.addEventListener('resize', () => render());

// ---------- BGM ----------
const bgmTracks = [
    'audio/satie.m4a',
    'audio/gymnopedie1.mp3',
    'audio/gymnopedie2.mp3',
    'audio/gymnopedie3.mp3'
];
let bgmIndex = 0;
function setupBGM() {
    if (!bgmAudio || !toggleBgmBtn) return;
    bgmAudio.volume = 0.6;
    function applyCurrentTrack() {
        const src = bgmTracks[bgmIndex] || '';
        // 若为 satie.m4a 则单曲循环
        if (src.includes('satie.m4a')) {
            bgmAudio.loop = true;
        } else {
            bgmAudio.loop = false;
        }
        bgmAudio.src = src;
        bgmAudio.load();
    }
    // 不自动播放，等待用户点击
    applyCurrentTrack();
    bgmAudio.addEventListener('ended', () => {
        // 非 loop 模式才切到下一曲；loop=true 时浏览器会自动重头播放
        if (!bgmAudio.loop) {
            bgmIndex = (bgmIndex + 1) % bgmTracks.length;
            applyCurrentTrack();
            bgmAudio.play().catch(() => {});
        }
    });
    bgmAudio.addEventListener('error', () => {
        alert(`音乐文件加载失败：${bgmAudio.currentSrc || bgmAudio.src}\n请检查 audio 目录与文件名/格式是否正确`);
        console.warn('BGM load error for', bgmAudio.currentSrc || bgmAudio.src);
    });
    bgmAudio.addEventListener('play', () => {
        toggleBgmBtn.textContent = '音乐 暂停';
    });
    bgmAudio.addEventListener('pause', () => {
        toggleBgmBtn.textContent = '音乐 开/关';
    });
    toggleBgmBtn.addEventListener('click', () => {
        if (bgmAudio.paused) {
            // 确保已设置当前曲目
            if (!bgmAudio.src) applyCurrentTrack();
            bgmAudio.play().catch(() => {
                // 再试一次设置并播放，避免某些浏览器第一次被阻止
                applyCurrentTrack();
                bgmAudio.play().catch(() => {
                    alert('无法开始播放，请确认浏览器已允许音频播放或文件格式可用');
                });
            });
        } else {
            bgmAudio.pause();
        }
    });
}
setupBGM();

// ---------- Export Levels Code ----------
function stringifyLevelRows(rows) {
    return '[\n' + rows.map(r => '    "' + r.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',\n') + '\n]';
}
function buildLevelsCodeText() {
    const lvl1 = stringifyLevelRows(level1);
    const lvls = '[\n' + levels.map(block => '  ' + stringifyLevelRows(block)).join(',\n') + '\n]';
    return `// 导出的关卡数据\n// 将下方两段替换到 game.js 或单独保存为 levels_export.js 并在 index.html 中引入\nlet level1 = ${lvl1};\nconst levels = ${lvls};\n`;
}
function downloadText(filename, text) {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}
const editorExportBtn = document.getElementById('editor-export-code');
if (editorExportBtn) {
    editorExportBtn.addEventListener('click', async () => {
        const code = buildLevelsCodeText();
        if (window.showSaveFilePicker) {
            try {
                const handle = await window.showSaveFilePicker({
                    suggestedName: 'levels_export.js',
                    types: [{ description: 'JavaScript', accept: { 'text/javascript': ['.js'] } }]
                });
                const writable = await handle.createWritable();
                await writable.write(code);
                await writable.close();
                alert('已保存 levels_export.js，可用于直接替换或引入');
                return;
            } catch (e) {
                // fallback
            }
        }
        downloadText('levels_export.js', code);
        alert('已下载 levels_export.js，请替换到代码库中');
    });
}

let touchStartX = 0;
let touchStartY = 0;
let touchActive = false;
function onTouchStart(e) {
    if (!e.touches || e.touches.length === 0) return;
    touchActive = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
}
function onTouchEnd(e) {
    if (!touchActive) return;
    touchActive = false;
    const touch = e.changedTouches && e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    const threshold = 24;
    if (adx < threshold && ady < threshold) return;
    if (adx > ady) {
        if (dx > 0) move(1, 0); else move(-1, 0);
    } else {
        if (dy > 0) move(0, 1); else move(0, -1);
    }
}
if (gameBoard) {
    gameBoard.addEventListener('touchstart', onTouchStart, { passive: true });
    gameBoard.addEventListener('touchend', onTouchEnd, { passive: true });
}
