// Frontend
import { GAME_WIDTH, GAME_HEIGHT, PADDLE_HEIGHT, PADDLE_WIDTH, MsgType, NUM_ROOMS, PLAYER_START_Y } from "@projekt_websocket/common";
import "./style.css";

const BASE_MOVEMENT = 7;

class GameState {
    public inGame = false;
    public side = -1;
    public p1y = PLAYER_START_Y;
    public p2y = PLAYER_START_Y;
    public ballX = GAME_WIDTH / 2;
    public ballY = GAME_HEIGHT / 2;
    public ballVX = 0;
    public ballVY = 0;
    public score1 = 0;
    public score2 = 0;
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

        this.ctx.fillRect(20, drawP1Y, PADDLE_WIDTH, PADDLE_HEIGHT);
        this.ctx.fillRect(this.canvas.width - 30, drawP2Y, PADDLE_WIDTH, PADDLE_HEIGHT);

        // Piłka
        this.ctx.beginPath(); 
        this.ctx.arc(state.ballX, state.ballY, 10, 0, Math.PI * 2); 
        this.ctx.fill();
    }
}

class NetworkManager {
    public ws: WebSocket;
    
    constructor(sessionId: string, onMessageCallback: (view: DataView) => void) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const isLocalhost = window.location.hostname === 'localhost';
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

    public sendMove(y: number) {
        if (this.ws.readyState === WebSocket.OPEN) {
            const buffer = new ArrayBuffer(3);
            const view = new DataView(buffer);
            view.setUint8(0, MsgType.MOVE);
            view.setInt16(1, y);
            this.ws.send(buffer);
        }
    }
}

class LobbyUI {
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

    public hide() {
        const lobby = document.getElementById('lobby');
        if (lobby) lobby.style.display = 'none';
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
    private syncedAfterRefresh = false;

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

    private handleNetworkMessage(view: DataView) {
        const type = view.getUint8(0);

        if (type === MsgType.LOBBY) {
            this.lobbyUI.update(view);
        }
        else if (type === MsgType.JOINED) {
            this.state.side = view.getUint8(1);
            this.state.inGame = true;
            this.lobbyUI.hide();
            
            const gameCont = document.getElementById('game-container');
            if (gameCont) gameCont.style.display = 'block';
            
            requestAnimationFrame(() => this.gameLoop());
        }
        else if (type === MsgType.MOVE) {
            // Odbiór mikropakietu z ruchem przeciwnika
            const side = view.getUint8(1);
            const y = view.getInt16(2);
            if (side === 0) this.state.p1y = y;
            else if (side === 1) this.state.p2y = y;
        }
        else if (type === MsgType.GAME) {
            this.state.p1y = view.getInt16(1);
            this.state.p2y = view.getInt16(3);
            this.state.ballX = view.getInt16(5);
            this.state.ballY = view.getInt16(7);
            this.state.score1 = view.getUint8(9);
            this.state.score2 = view.getUint8(10);
            this.state.ballVX = view.getFloat32(11);
            this.state.ballVY = view.getFloat32(15);

            // Pobierz pozycję od serwera w pierwszej klatce np. przy powrocie po odświeżeniu
            if (!this.syncedAfterRefresh) {
                this.myY = this.state.side === 0 ? this.state.p1y : this.state.p2y;
                this.syncedAfterRefresh = true;
            }
        }
    }

    private gameLoop() {
        if (!this.state.inGame) return;

        // Lokalne przewidywanie ruchu piłki (Dead Reckoning)
        this.state.ballX += this.state.ballVX;
        this.state.ballY += this.state.ballVY;

        // Prosta lokalna fizyka dla ścian (chroni przed rwaniem pomiędzy odbiciami serwera)
        if (this.state.ballY <= 0 || this.state.ballY >= GAME_HEIGHT - 10) {
            this.state.ballVY *= -1;
            this.state.ballY = this.state.ballY <= 0 ? 0 : GAME_HEIGHT - 10;
        }

        // Sterowanie
        if (this.input.keys.ArrowUp) this.myY -= BASE_MOVEMENT;
        if (this.input.keys.ArrowDown) this.myY += BASE_MOVEMENT;

        // Ograniczenie planszy
        if (this.myY < 0) this.myY = 0;
        if (this.myY > GAME_HEIGHT - PADDLE_HEIGHT) this.myY = GAME_HEIGHT - PADDLE_HEIGHT;

        // Aktualizacja u serwera jeżeli zaszła zmiana
        if (this.myY !== this.lastSentY) {
            this.network.sendMove(this.myY);
            this.lastSentY = this.myY;
        }

        this.renderer.draw(this.state, this.myY);
        requestAnimationFrame(() => this.gameLoop());
    }
}

new PongClient();