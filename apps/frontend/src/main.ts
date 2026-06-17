import './style.css'

let sessionId = localStorage.getItem('pong_session');
if (!sessionId) {
    sessionId = Math.random().toString(36).substring(2, 15);
    localStorage.setItem('pong_session', sessionId);
}

const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const isLocalhost = window.location.hostname === 'localhost';
const wsHost = isLocalhost ? 'localhost:8080' : window.location.host;

const wsUrl = `${protocol}//${wsHost}/ws?session=${sessionId}`;

console.log(`Próba połączenia WS z: ${wsUrl}`);


const MSG_MOVE = 0x01;
const MSG_JOIN_ROOM = 0x02;
const MSG_LOBBY = 0x10;
const MSG_GAME = 0x11;
const MSG_JOINED = 0x12;

const state = { inGame: false, side: -1, p1y: 250, p2y: 250, ballX: 400, ballY: 300, score1: 0, score2: 0 };
let myY = 250;
let syncedAfterRefresh = false;
const keys = { ArrowUp: false, ArrowDown: false };
const PADDLE_HEIGHT = 100;
const GAME_HEIGHT = 600;

const ws: WebSocket = new WebSocket(wsUrl);
ws.binaryType = 'arraybuffer';
const lobby = document.getElementById('lobby')!;
const gameCont = document.getElementById('game-container')!;

function joinRoom(roomId: number) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        const buffer = new ArrayBuffer(2);
        const view = new DataView(buffer);
        view.setUint8(0, MSG_JOIN_ROOM);
        view.setUint8(1, roomId);
        ws.send(buffer);
    }
};

function drawButton(id: number){
    const button = document.createElement("button") as HTMLButtonElement;
    button.className = "room-btn"
    button.id = `btn-room-${id}`;
    button.onclick = () => joinRoom(id);
    button.innerText = `Pokój ${id} (0/2)`;
    return button;
}

const buttonsDiv = document.getElementById('buttons')!;
for (let i = 1; i<= 4 ; i++){
    buttonsDiv.appendChild(drawButton(i))
}

ws.onmessage = (event) => {
    const view = new DataView(event.data);
    const type = view.getUint8(0);

    if (type === MSG_LOBBY) {
    for (let i = 0; i < 4; i++) {
        const count = view.getUint8(i + 1);
        const btn = document.getElementById(`btn-room-${i}`) as HTMLButtonElement;
        btn.innerText = `Pokój ${i + 1} (${count}/2)`;
        btn.disabled = count >= 2;
    }
    }
    else if (type === MSG_JOINED) {
        state.side = view.getUint8(1);
        state.inGame = true;
        lobby.style.display = 'none';
        gameCont.style.display = 'block';
        requestAnimationFrame(gameLoop);
    }
    else if (type === MSG_GAME) {
        state.p1y = view.getInt16(1);
        state.p2y = view.getInt16(3);
        state.ballX = view.getInt16(5);
        state.ballY = view.getInt16(7);
        state.score1 = view.getUint8(9);
        state.score2 = view.getUint8(10);

        if (!syncedAfterRefresh) {
            myY = state.side === 0 ? state.p1y : state.p2y;
            syncedAfterRefresh = true;
        }
    }
};

window.addEventListener('keydown', e => { if (keys.hasOwnProperty(e.code)) keys[e.code as 'ArrowUp'|'ArrowDown'] = false; });
window.addEventListener('keyup', e => { if (keys.hasOwnProperty(e.code)) keys[e.code as 'ArrowUp'|'ArrowDown'] = false; });

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function drawGame() {
    ctx.fillStyle = '#000000';
    
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#333';
    ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#4CAF50';
    ctx.fillText(`${state.score1}`, canvas.width / 4, 60);
    ctx.fillText(`${state.score2}`, (canvas.width / 4) * 3, 60);

    ctx.fillStyle = '#FFFFFF';
    const drawP1Y = state.side === 0 ? myY : state.p1y;
    const drawP2Y = state.side === 1 ? myY : state.p2y;

    ctx.fillRect(20, drawP1Y, 10, PADDLE_HEIGHT);
    ctx.fillRect(canvas.width - 30, drawP2Y, 10, PADDLE_HEIGHT);

    ctx.beginPath(); ctx.arc(state.ballX, state.ballY, 10, 0, Math.PI * 2); ctx.fill();
}

let lastY = -1;
function gameLoop() {
    if (!state.inGame) return;

    if (keys.ArrowUp) myY -= 7;
    if (keys.ArrowDown) myY += 7;

    if (myY < 0) myY = 0;
    if (myY > GAME_HEIGHT - PADDLE_HEIGHT) myY = GAME_HEIGHT - PADDLE_HEIGHT;

    if (myY !== lastY && ws.readyState === WebSocket.OPEN) {
        const buffer = new ArrayBuffer(3);
        const view = new DataView(buffer);
        view.setUint8(0, MSG_MOVE);
        view.setInt16(1, myY);
        ws.send(buffer);
        lastY = myY;
    }

    drawGame();
    requestAnimationFrame(gameLoop);
}
