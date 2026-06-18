import { GAME_WIDTH, GAME_HEIGHT, PADDLE_HEIGHT, PADDLE_WIDTH, MsgType, NUM_ROOMS, PLAYER_START_Y, PADDLE_SPEED, BALL_SIZE } from "@projekt_websocket/common";
import "./style.css";

class GameState {
    public inGame = false;
    public side = -1;
    public p1y = PLAYER_START_Y;
    public p2y = PLAYER_START_Y;
    public p1dir = 0;
    public p2dir = 0;
    public ballX = GAME_WIDTH / 2;
    public ballY = GAME_HEIGHT / 2;
    public ballVX = 0;
    public ballVY = 0;
    public score1 = 0;
    public score2 = 0;
    public p1active = false;
    public p2active = false;
}

class InputManager {
    public keys = { ArrowUp: false, ArrowDown: false };
    
    constructor() {
        window.addEventListener('keydown', e => { 
            if (e.code in this.keys) this.keys[e.code as keyof typeof this.keys] = true; 
        });
        window.addEventListener('keyup', e => { 
            if (e.code in this.keys) this.keys[e.code as keyof typeof this.keys] = false; 
        });
    }
}

class Renderer {
    private ctx: CanvasRenderingContext2D;
    private canvas: HTMLCanvasElement;

    constructor(canvasId: string) {
        this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;
    }

    public draw(state: GameState, myY: number) {
        // Tło
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Środek boiska
        this.ctx.strokeStyle = '#333';
        this.ctx.setLineDash([10, 10]);
        this.ctx.beginPath(); 
        this.ctx.moveTo(this.canvas.width / 2, 0); 
        this.ctx.lineTo(this.canvas.width / 2, this.canvas.height); 
        this.ctx.stroke();
        this.ctx.setLineDash([]);

        // Wynik
        this.ctx.fillStyle = '#4CAF50';
        this.ctx.font = '48px Consolas, monospace';
        this.ctx.fillText(`${state.score1}`, this.canvas.width / 4, 60);
        this.ctx.fillText(`${state.score2}`, (this.canvas.width / 4) * 3, 60);

        // Rakietki
        this.ctx.fillStyle = '#FFFFFF';
        const drawP1Y = state.side === 0 ? myY : state.p1y;
        const drawP2Y = state.side === 1 ? myY : state.p2y;

        if (state.p1active)
            this.ctx.fillRect(20, drawP1Y, PADDLE_WIDTH, PADDLE_HEIGHT);

        if (state.p2active)
            this.ctx.fillRect(this.canvas.width - 30, drawP2Y, PADDLE_WIDTH, PADDLE_HEIGHT);

        // Piłka
        this.ctx.fillStyle = '#FFFFFF';
        this.ctx.beginPath(); 
        this.ctx.arc(state.ballX, state.ballY, BALL_SIZE, 0, Math.PI * 2); 
        this.ctx.fill();
    }
}

class NetworkManager {
    public ws: WebSocket;
    
    constructor(sessionId: string, onMessageCallback: (view: DataView) => void) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        const wsHost = isLocalhost ? 'localhost:8080' : window.location.host;
        const wsUrl = `${protocol}//${wsHost}/ws?session=${sessionId}`;

        this.ws = new WebSocket(wsUrl);
        this.ws.binaryType = 'arraybuffer';
        this.ws.onmessage = (e) => onMessageCallback(new DataView(e.data));
    }

    public joinRoom(roomId: number) {
        if (this.ws.readyState === WebSocket.OPEN) {
            const buffer = new ArrayBuffer(2);
            const view = new DataView(buffer);
            view.setUint8(0, MsgType.JOIN_ROOM);
            view.setUint8(1, roomId);
            this.ws.send(buffer);
        }
    }

    public leaveRoom() {
        if (this.ws.readyState === WebSocket.OPEN) {
            const buffer = new ArrayBuffer(1);
            const view = new DataView(buffer);
            view.setUint8(0, MsgType.LEAVE_ROOM);
            this.ws.send(buffer);
        }
    }

    public sendMove(y: number, dir: number) {
        if (this.ws.readyState === WebSocket.OPEN) {
            const buffer = new ArrayBuffer(4);
            const view = new DataView(buffer);
            view.setUint8(0, MsgType.MOVE);
            view.setInt16(1, Math.round(y));
            view.setInt8(3, dir);
            this.ws.send(buffer);
        }
    }
}

class LobbyUI {
    public intentionalLeave: boolean = false;
    private network: NetworkManager;
    
    constructor(network: NetworkManager) {
        this.network = network;
    }

    public init() {
        const buttonsDiv = document.getElementById('buttons');
        if(!buttonsDiv) return;
        
        for (let i = 0; i < NUM_ROOMS; i++) {
            buttonsDiv.appendChild(this.createButton(i));
        }

        const leaveBtn = document.getElementById('leave-btn');
        if (leaveBtn) {
            leaveBtn.onclick = () => {
                this.intentionalLeave = true;
                this.network.leaveRoom();
            };
        }
    }

    private createButton(id: number): HTMLButtonElement {
        const button = document.createElement("button");
        button.className = "room-btn";
        button.id = `btn-room-${id}`;
        button.onclick = () => this.network.joinRoom(id);
        button.innerText = `Pokój ${id + 1} (0/2)`;
        return button;
    }

    public update(view: DataView) {
        for (let i = 0; i < NUM_ROOMS; i++) {
            const count = view.getUint8(i + 1);
            const btn = document.getElementById(`btn-room-${i}`) as HTMLButtonElement;
            if (btn) {
                btn.innerText = `Pokój ${i + 1} (${count}/2)`;
                btn.disabled = count >= 2;
            }
        }
    }

    public showLobby() {
        const lobby = document.getElementById('lobby');
        const gameCont = document.getElementById('game-container');
        if (lobby) lobby.style.display = 'flex';
        if (gameCont) gameCont.style.display = 'none';
    }

    public hideLobby() {
        const lobby = document.getElementById('lobby');
        const gameCont = document.getElementById('game-container');
        if (lobby) lobby.style.display = 'none';
        if (gameCont) gameCont.style.display = 'block';
    }
}

class PongClient {
    private state = new GameState();
    private input = new InputManager();
    private renderer = new Renderer('gameCanvas');
    private network: NetworkManager;
    private lobbyUI: LobbyUI;

    private myY = PLAYER_START_Y;
    private lastSentY = -1;
    private lastSentDir = 0;
    private syncedAfterRefresh = false;
    private waitingForOpponent = false;

    private lastTime = 0;
    private animationFrameId: number | null = null;

    constructor() {
        let sessionId = localStorage.getItem('pong_session');
        if (!sessionId) {
            sessionId = Math.random().toString(36).substring(2, 15);
            localStorage.setItem('pong_session', sessionId);
        }

        this.network = new NetworkManager(sessionId, this.handleNetworkMessage.bind(this));
        this.lobbyUI = new LobbyUI(this.network);
        this.lobbyUI.init();
    }

    private showStatus(text: string, timeout = 0) {
        let div = document.getElementById('game-status-msg')!;
        
        if (text === "") {
            div.style.opacity = '0';
            return;
        }

        div.innerText = text;
        div.style.opacity = '1';

        const winAny = window as any;
        if (winAny.statusTimeout) clearTimeout(winAny.statusTimeout);
        if (timeout > 0) {
            winAny.statusTimeout = setTimeout(() => {
                div!.style.opacity = '0';
            }, timeout);
        }
    }

    private handleNetworkMessage(view: DataView) {
        const type = view.getUint8(0);

        if (type === MsgType.LOBBY) {
            this.lobbyUI.update(view);
            if (this.state.inGame) {
                this.stopGameLoop();
                this.lobbyUI.showLobby();
                this.state.inGame = false;
            }
        }
        else if (type === MsgType.END ){
            this.stopGameLoop();
            this.state.inGame = false;
            this.showStatus("");
            const winPlayer = view.getUint8(1) + 1;
            alert(`Koniec gry! Wygrał gracz ${winPlayer}`);
            this.lobbyUI.showLobby();
        }
        else if (type === MsgType.SESSION_MOVED) {
            this.stopGameLoop();
            this.state.inGame = false;
            alert("Sesja została otwarta w innej karcie. Ten klient zostaje odłączony.");
            this.lobbyUI.showLobby();
            if (this.network.ws) this.network.ws.close();
        }
        else if (type === MsgType.PLAYER_DISCONNECTED) {
            this.showStatus("Przeciwnik rozłączył się. Oczekiwanie (30s)...");
            this.waitingForOpponent = true;
        }
        else if (type === MsgType.PLAYER_RECONNECTED) {
            this.showStatus("Przeciwnik powrócił do gry!", 3000);
            this.waitingForOpponent = false;
        }
        else if (type === MsgType.JOINED) {
            this.state = new GameState();
            this.myY = PLAYER_START_Y;
            this.syncedAfterRefresh = false;
            this.lastSentY = -1;
            this.lastSentDir = 0;
            this.lobbyUI.intentionalLeave = false;

            this.state.side = view.getUint8(1);
            this.state.inGame = true;
            this.lobbyUI.hideLobby();
            if (this.state.side === 0) this.state.p1active = true;
            if (this.state.side === 1) this.state.p2active = true;
            
            this.waitingForOpponent = true;
            this.showStatus("Oczekiwanie na drugiego gracza...");

            this.lastTime = performance.now();
            this.startGameLoop();
        }
        else if (type === MsgType.LEAVE_ROOM) {
            this.state.inGame = false;
            this.state.p1active = false;
            this.state.p2active = false;
            
            this.stopGameLoop();
            this.showStatus(""); 
            
            if (!this.lobbyUI.intentionalLeave) {
                alert("Rozgrywka zakończona - przeciwnik opuścił grę.");
            }
            this.lobbyUI.intentionalLeave = false;
            this.lobbyUI.showLobby();
        }
        else if (type === MsgType.MOVE) {
            const side = view.getUint8(1);
            const y = view.getInt16(2);
            const dir = view.getInt8(4);
            if (side === 0) { this.state.p1y = y; this.state.p1dir = dir; }
            else if (side === 1) { this.state.p2y = y; this.state.p2dir = dir; }
        }
        else if (type === MsgType.GAME) {
            if (this.waitingForOpponent) {
                this.waitingForOpponent = false;
                this.showStatus("Przeciwnik dołączył do gry!", 3000);
            }

            this.state.p1y = view.getInt16(1);
            this.state.p2y = view.getInt16(3);
            this.state.ballX = view.getInt16(5);
            this.state.ballY = view.getInt16(7);
            this.state.score1 = view.getUint8(9);
            this.state.score2 = view.getUint8(10);
            this.state.ballVX = view.getFloat32(11);
            this.state.ballVY = view.getFloat32(15);
            this.state.p1dir = view.getInt8(19);
            this.state.p2dir = view.getInt8(20);
            
            this.state.p1active = true;
            this.state.p2active = true;

            if (!this.syncedAfterRefresh) {
                this.myY = this.state.side === 0 ? this.state.p1y : this.state.p2y;
                this.syncedAfterRefresh = true;
            }
        } else if (type === MsgType.BALL){
            this.state.ballX = view.getInt16(1);
            this.state.ballY = view.getInt16(3);
            this.state.ballVX = view.getFloat32(5);
            this.state.ballVY = view.getFloat32(9);
        }
    }

    private startGameLoop() {
        if (this.animationFrameId === null) {
            this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
        }
    }

    private stopGameLoop() {
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    private gameLoop(timestamp: number) {
        if (!this.state.inGame) return;

        const delta = (timestamp - this.lastTime) / 1000; // s
        this.lastTime = timestamp;

        this.state.ballX += this.state.ballVX * delta;
        this.state.ballY += this.state.ballVY * delta;

        // Lokalna korekta kolizji z sufitami
        if (this.state.ballY <= 0 || this.state.ballY >= GAME_HEIGHT - BALL_SIZE) {
            this.state.ballVY *= -1;
            this.state.ballY = this.state.ballY <= 0 ? 0 : GAME_HEIGHT - BALL_SIZE;
        }

        // Predykcja rakietki przeciwnika
        if (this.state.side === 0) {
            this.state.p2y += this.state.p2dir * PADDLE_SPEED * delta;
            if (this.state.p2y < 0) this.state.p2y = 0;
            if (this.state.p2y > GAME_HEIGHT - PADDLE_HEIGHT) this.state.p2y = GAME_HEIGHT - PADDLE_HEIGHT;
        } else {
            this.state.p1y += this.state.p1dir * PADDLE_SPEED * delta;
            if (this.state.p1y < 0) this.state.p1y = 0;
            if (this.state.p1y > GAME_HEIGHT - PADDLE_HEIGHT) this.state.p1y = GAME_HEIGHT - PADDLE_HEIGHT;
        }

        // Obsługa własnej rakietki
        let currentDir = 0;
        if (this.input.keys.ArrowUp) currentDir -= 1;
        if (this.input.keys.ArrowDown) currentDir += 1;

        this.myY += currentDir * PADDLE_SPEED * delta;
        
        if (this.myY < 0) this.myY = 0;
        if (this.myY > GAME_HEIGHT - PADDLE_HEIGHT) this.myY = GAME_HEIGHT - PADDLE_HEIGHT;

        // if (currentDir !== this.lastSentDir || Math.abs(this.myY - this.lastSentY) > 100) {
        if (currentDir !== this.lastSentDir) {
            this.network.sendMove(this.myY, currentDir);
            this.lastSentDir = currentDir;
            this.lastSentY = this.myY;
            this.lastTime = timestamp;
        }

        this.renderer.draw(this.state, this.myY);
        this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
    }
}

new PongClient();