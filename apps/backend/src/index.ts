// Backend
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { WebSocketServer, WebSocket } from 'ws';
import * as http from 'http';
import { GAME_WIDTH, GAME_HEIGHT, PADDLE_HEIGHT, PADDLE_WIDTH, BALL_SIZE, TICK_RATE, PLAYER_START_Y, NUM_ROOMS, MsgType } from "@projekt_websocket/common";

class GameRoom {
    public id: number;
    public players: [string | null, string | null] = [null, null];
    public p1y: number = PLAYER_START_Y;
    public p2y: number = PLAYER_START_Y;
    public ball = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2, vx: 5, vy: 5 };
    public score = { p1: 0, p2: 0 };
    public active: boolean = false;
    private interval: NodeJS.Timeout | null = null;

    constructor(id: number) {
        this.id = id;
    }

    public addPlayer(sessionId: string): number {
        if (this.players[0] === null) { this.players[0] = sessionId; return 0; }
        if (this.players[1] === null) { this.players[1] = sessionId; return 1; }
        return -1;
    }

    public get playerCount(): number {
        return this.players.filter(p => p !== null).length;
    }

    public start() {
        if (this.interval) return;
        this.active = true;
        this.resetBall();
        this.interval = setInterval(() => this.tick(), TICK_RATE);
    }

    private tick() {
        this.updatePhysics();
        this.broadcastState();
    }

    private updatePhysics() {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;

        // Odbicia od góry/dołu
        if (this.ball.y <= 0 || this.ball.y >= GAME_HEIGHT - BALL_SIZE) {
            this.ball.vy *= -1;
        }

        // Kolizja z lewą paletką
        if (this.ball.x <= 20 + PADDLE_WIDTH && this.ball.x >= 20 && 
            this.ball.y >= this.p1y && this.ball.y <= this.p1y + PADDLE_HEIGHT) {
            this.ball.vx *= -1.05;
            this.ball.x = 20 + PADDLE_WIDTH + 1;
        }
        
        // Kolizja z prawą paletką
        if (this.ball.x >= GAME_WIDTH - 30 - PADDLE_WIDTH && this.ball.x <= GAME_WIDTH - 30 && 
            this.ball.y >= this.p2y && this.ball.y <= this.p2y + PADDLE_HEIGHT) {
            this.ball.vx *= -1.05;
            this.ball.x = GAME_WIDTH - 30 - PADDLE_WIDTH - 1;
        }

        // Punkty
        if (this.ball.x < 0) { this.score.p2++; this.resetBall(); } 
        else if (this.ball.x > GAME_WIDTH) { this.score.p1++; this.resetBall(); }
    }

    private resetBall() {
        this.ball.x = GAME_WIDTH / 2;
        this.ball.y = GAME_HEIGHT / 2;
        this.ball.vx = 5 * (Math.random() > 0.5 ? 1 : -1);
        this.ball.vy = 5 * (Math.random() > 0.5 ? 1 : -1);
    }

    private broadcastState() {
        const buf = Buffer.alloc(11);
        buf.writeUInt8(MsgType.GAME, 0);
        buf.writeInt16BE(this.p1y, 1);
        buf.writeInt16BE(this.p2y, 3);
        buf.writeInt16BE(this.ball.x, 5);
        buf.writeInt16BE(this.ball.y, 7);
        buf.writeUInt8(this.score.p1, 9);
        buf.writeUInt8(this.score.p2, 10);

        this.players.forEach(sessionId => {
            if (sessionId) sessionManager.sendTo(sessionId, buf);
        });
    }
}

class SessionManager {
    private sessions = new Map<string, { ws: WebSocket, roomId: number | null, side: number | null }>();

    public register(sessionId: string, ws: WebSocket) {
        let session = this.sessions.get(sessionId);
        if (session) {
            session.ws = ws; // Aktualizacja gniazda (reconnect)
            if (session.roomId !== null) {
                this.sendJoined(ws, session.side!);
            }
        } else {
            session = { ws, roomId: null, side: null };
            this.sessions.set(sessionId, session);
        }
        return session;
    }

    public sendJoined(ws: WebSocket, side: number) {
        const buf = Buffer.alloc(2);
        buf.writeUInt8(MsgType.JOINED, 0);
        buf.writeUInt8(side, 1);
        ws.send(buf, { binary: true });
    }

    public sendTo(sessionId: string, data: Buffer) {
        const session = this.sessions.get(sessionId);
        if (session && session.ws.readyState === WebSocket.OPEN) {
            session.ws.send(data, { binary: true });
        }
    }

    public broadcastLobby(rooms: GameRoom[]) {
        const buf = Buffer.alloc(1 + NUM_ROOMS);
        buf.writeUInt8(MsgType.LOBBY, 0);
        for (let i = 0; i < NUM_ROOMS; i++) {
            buf.writeUInt8(rooms[i].playerCount, i + 1);
        }
        
        this.sessions.forEach((session) => {
            if (session.ws.readyState === WebSocket.OPEN && session.roomId === null) {
                session.ws.send(buf, { binary: true });
            }
        });
    }
}

const sessionManager = new SessionManager();
const rooms: GameRoom[] = Array.from({ length: NUM_ROOMS }, (_, i) => new GameRoom(i));

const app = new Hono()
  .use('/*', cors())
  .get('/api/status', (c) => c.json({ status: 'ok', activeGames: rooms.filter(r => r.active).length }));
const server = serve({ fetch: app.fetch, port: 8080 });
const wss = new WebSocketServer({ server: server, path: "/ws"});


wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const urlParams = new URLSearchParams(req.url?.split('?')[1] || '');
    const sessionId = urlParams.get('session');

    if (!sessionId) return ws.close();

    const session = sessionManager.register(sessionId, ws);
    if (session.roomId === null) sessionManager.broadcastLobby(rooms);

    ws.on('message', (message: Buffer) => {
        if (!Buffer.isBuffer(message) || message.length === 0) return;
        
        const type = message.readUInt8(0);

        if (type === MsgType.JOIN_ROOM && message.length === 2 && session.roomId === null) {
            const roomId = message.readUInt8(1);
            const room = rooms[roomId];
            
            if (!room) return;

            const side = room.addPlayer(sessionId);
            if (side !== -1) {
                session.roomId = roomId;
                session.side = side;
                sessionManager.sendJoined(ws, side);
                sessionManager.broadcastLobby(rooms);

                if (room.playerCount === 2) {
                    room.start();
                }
            }
        } 
        else if (type === MsgType.MOVE && message.length === 3 && session.roomId !== null) {
            const newY = message.readInt16BE(1);
            const room = rooms[session.roomId];
            
            if (session.side === 0) room.p1y = newY;
            else if (session.side === 1) room.p2y = newY;
        }
    });
});


console.log('Serwer działa na porcie 8080');