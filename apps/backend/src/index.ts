import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { GAME_WIDTH, GAME_HEIGHT, PADDLE_HEIGHT, PADDLE_WIDTH, BALL_SIZE, TICK_RATE, PLAYER_START_Y, NUM_ROOMS, MsgType, BALL_BASE_SPEED_X, BALL_BASE_SPEED_Y, KICK_TIMEOUT_MS, PADDLE_SPEED } from '@projekt_websocket/common';

class GameRoom {
    public id: number;
    public players: [string | null, string | null] = [null, null];
    public p1y: number = PLAYER_START_Y;
    public p2y: number = PLAYER_START_Y;
    public p1dir: number = 0;
    public p2dir: number = 0;
    public ball = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2, vx: 0, vy: 0 };
    public score = { p1: 0, p2: 0 };
    public active: boolean = false;
    
    private timeoutId: NodeJS.Timeout | null = null;
    private resetTimeoutId: NodeJS.Timeout | null = null;
    private lastTickTime: number = 0;

    constructor(id: number) {
        this.id = id;
    }

    public addPlayer(sessionId: string): number {
        if (this.players[0] === null) { this.players[0] = sessionId; return 0; }
        if (this.players[1] === null) { this.players[1] = sessionId; return 1; }
        return -1;
    }

    public removePlayer(sessionId: string) {
        if (this.players[0] === sessionId) this.players[0] = null;
        else if (this.players[1] === sessionId) this.players[1] = null;
        
        if (this.playerCount < 2) {
            this.stop();
        }
    }

    public get playerCount(): number {
        return this.players.filter(p => p !== null).length;
    }

    public broadcastMessage(type: MsgType) {
        const buf = Buffer.alloc(1);
        buf.writeUInt8(type, 0);
        this.players.forEach(p => {
            if (p) sessionManager.sendTo(p, buf);
        });
    }

    public start() {
        if (this.active) return;
        this.active = true;
        this.score = { p1: 0, p2: 0 };
        this.resetBall();
        
        this.lastTickTime = performance.now();
        this.broadcastState(); 
        this.loop();
    }

    public stop() {
        this.active = false;
        if (this.timeoutId) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
        if (this.resetTimeoutId) {
            clearTimeout(this.resetTimeoutId);
            this.resetTimeoutId = null;
        }
        this.resetBallImmediate();
        this.score = { p1: 0, p2: 0 };
        this.p1y = PLAYER_START_Y;
        this.p2y = PLAYER_START_Y;
        this.p1dir = 0;
        this.p2dir = 0;
    }

    public pause() {
        this.active = false;
        if (this.timeoutId) {
            clearTimeout(this.timeoutId);
            this.timeoutId = null;
        }
        if (this.resetTimeoutId) {
            clearTimeout(this.resetTimeoutId);
            this.resetTimeoutId = null;
        }
        this.broadcastMessage(MsgType.PLAYER_DISCONNECTED);
    }

    public resume() {
        if (this.active) return;
        this.active = true;
        this.lastTickTime = performance.now();
        
        this.broadcastMessage(MsgType.PLAYER_RECONNECTED);
        
        if (this.ball.vx === 0 && this.ball.vy === 0) {
            this.resetBall();
        } else {
            this.broadcastState();
            this.loop();
        }
    }

    public forceEndAndKick() {
        const playersToKick = [...this.players];
        this.players = [null, null];
        this.stop();

        playersToKick.forEach(playerId => {
            if (playerId) {
                const s = sessionManager.getSession(playerId);
                if (s) {
                    s.roomId = null;
                    s.side = null;
                    sessionManager.sendLeft(s.ws, 0);
                }
            }
        });
        sessionManager.broadcastLobby(rooms);
    }

    private loop() {
        if (!this.active) return;

        const now = performance.now();
        const delta = (now - this.lastTickTime) / 1000; // sekundy
        this.lastTickTime = now;

        this.updatePhysics(delta);

        const nextTickDelay = Math.max(0, TICK_RATE - (performance.now() - now));
        this.timeoutId = setTimeout(() => this.loop(), nextTickDelay);
    }

    private updatePhysics(delta: number) {
        let syncRequired = false;
        let collision = false;

        this.ball.x += this.ball.vx * delta;
        this.ball.y += this.ball.vy * delta;
        this.p1y += this.p1dir * PADDLE_SPEED * delta;
        this.p2y += this.p2dir * PADDLE_SPEED * delta;

        // Odbicia od góry/dołu
        if (this.ball.y <= 0 || this.ball.y >= GAME_HEIGHT - BALL_SIZE) {
            this.ball.vy *= -1;
            this.ball.y = this.ball.y <= 0 ? 0 : GAME_HEIGHT - BALL_SIZE;
        }

        // Kolizja z lewą paletką
        if (this.ball.vx < 0 && this.ball.x <= 20 + PADDLE_WIDTH && this.ball.x >= 20 && 
            this.ball.y + BALL_SIZE >= this.p1y && this.ball.y <= this.p1y + PADDLE_HEIGHT) {
            this.ball.vx *= -1.05;
            this.ball.x = 20 + PADDLE_WIDTH + 1;
            // syncRequired = true;
            collision = true;
        }
        
        // Kolizja z prawą paletką
        if (this.ball.vx > 0 && this.ball.x >= GAME_WIDTH - 30 - PADDLE_WIDTH && this.ball.x <= GAME_WIDTH - 30 && 
            this.ball.y + BALL_SIZE >= this.p2y && this.ball.y <= this.p2y + PADDLE_HEIGHT) {
            this.ball.vx *= -1.05;
            this.ball.x = GAME_WIDTH - 30 - PADDLE_WIDTH - 1;
            // syncRequired = true;
            collision = true;
        }

        if (collision){
            const buf = Buffer.alloc(13); 
            buf.writeUInt8(MsgType.BALL, 0);
            buf.writeInt16BE(this.ball.x,1);
            buf.writeInt16BE(this.ball.y,3);
            buf.writeFloatBE(this.ball.vx,5);
            buf.writeFloatBE(this.ball.vy,9);
            this.players.forEach(sessionId => {
                if (sessionId) {
                    sessionManager.sendTo(sessionId, buf);
                }
            });
            return;
        }

        // Punkty
        if (this.ball.x < 0) { this.score.p2++; this.resetBall(); syncRequired = true; } 
        else if (this.ball.x > GAME_WIDTH) { this.score.p1++; this.resetBall(); syncRequired = true; }

        if (this.score.p1 >= 10){
            this.active = false;
            const buf = Buffer.alloc(2); 
            buf.writeUInt8(MsgType.END, 0);
            buf.writeUInt8(0, 1);
            this.players.forEach(sessionId => {
                if (sessionId) {
                    sessionManager.sendTo(sessionId, buf);
                    const s = sessionManager.getSession(sessionId);
                    if (s) { s.roomId = null; s.side = null; }
                }
            });
            this.players = [null, null];
            this.stop();
            sessionManager.broadcastLobby(rooms);
            return;
        }
        if (this.score.p2 >= 10) {
            this.active = false;
            const buf = Buffer.alloc(2); 
            buf.writeUInt8(MsgType.END, 0);
            buf.writeUInt8(1, 1);
            this.players.forEach(sessionId => {
                if (sessionId) {
                    sessionManager.sendTo(sessionId, buf);
                    const s = sessionManager.getSession(sessionId);
                    if (s) { s.roomId = null; s.side = null; }
                }
            });
            this.players = [null, null];
            this.stop();
            sessionManager.broadcastLobby(rooms);
            return;
        }

        if (syncRequired) {
            this.broadcastState();
        }
    }

    private resetBallImmediate() {
        this.ball.x = GAME_WIDTH / 2;
        this.ball.y = GAME_HEIGHT / 2;
        this.ball.vx = 0;
        this.ball.vy = 0;
    }

    private resetBall() {
        this.resetBallImmediate();
        if (this.resetTimeoutId) clearTimeout(this.resetTimeoutId);
        
        this.resetTimeoutId = setTimeout(() => {
            if (!this.active) return;
            this.ball.vx = BALL_BASE_SPEED_X * (Math.random() > 0.5 ? 1 : -1);
            this.ball.vy = BALL_BASE_SPEED_Y * (Math.random() > 0.5 ? 1 : -1);
            this.broadcastState();
        }, 1000);
    }

    public getFullStateBuffer(): Buffer {
        const buf = Buffer.alloc(21);
        buf.writeUInt8(MsgType.GAME, 0);
        buf.writeInt16BE(Math.round(this.p1y), 1);
        buf.writeInt16BE(Math.round(this.p2y), 3);
        buf.writeInt16BE(Math.round(this.ball.x), 5);
        buf.writeInt16BE(Math.round(this.ball.y), 7);
        buf.writeUInt8(this.score.p1, 9);
        buf.writeUInt8(this.score.p2, 10);
        buf.writeFloatBE(this.ball.vx, 11);
        buf.writeFloatBE(this.ball.vy, 15);
        buf.writeInt8(this.p1dir, 19);
        buf.writeInt8(this.p2dir, 20);
        return buf;
    }

    private broadcastState() {
        const buf = this.getFullStateBuffer();
        this.players.forEach(sessionId => {
            if (sessionId) sessionManager.sendTo(sessionId, buf);
        });
    }
}

class SessionManager {
    private sessions = new Map<string, { ws: WebSocket, roomId: number | null, side: number | null }>();
    public disconnectTimeouts = new Map<string, NodeJS.Timeout>();

    public register(sessionId: string, ws: WebSocket) {
        let session = this.sessions.get(sessionId);
        if (session) {
            if (session.ws !== ws && session.ws.readyState === WebSocket.OPEN) {
                const buf = Buffer.alloc(1);
                buf.writeUInt8(MsgType.SESSION_MOVED, 0);
                session.ws.send(buf, { binary: true });
                session.ws.close();
            }

            session.ws = ws; 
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

    public getSession(sessionId: string) {
        return this.sessions.get(sessionId);
    }

    public sendLeft(ws: WebSocket, side: number) {
        const buf = Buffer.alloc(2);
        buf.writeUInt8(MsgType.LEAVE_ROOM, 0);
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

const wss = new WebSocketServer({ path: '/ws', port: 8080 });
wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const urlParams = new URLSearchParams(req.url?.split('?')[1] || '');
    const sessionId = urlParams.get('session');

    if (!sessionId) return ws.close();

    const session = sessionManager.register(sessionId, ws);
    if (session.roomId === null) {
        sessionManager.broadcastLobby(rooms);
    } else {
        const room = rooms[session.roomId];
        if (room) {
            if (sessionManager.disconnectTimeouts.has(sessionId)) {
                clearTimeout(sessionManager.disconnectTimeouts.get(sessionId)!);
                sessionManager.disconnectTimeouts.delete(sessionId);
            }

            sessionManager.sendTo(sessionId, room.getFullStateBuffer());
            
            const p1 = sessionManager.getSession(room.players[0] || "");
            const p2 = sessionManager.getSession(room.players[1] || "");
            const p1Ready = p1 && p1.ws.readyState === WebSocket.OPEN;
            const p2Ready = p2 && p2.ws.readyState === WebSocket.OPEN;
            
            if (p1Ready && p2Ready && !room.active) {
                room.resume();
            }
        }
    }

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
        else if (type === MsgType.LEAVE_ROOM && session.roomId !== null) {
            const room = rooms[session.roomId];
            if (room) {
                room.forceEndAndKick();
            }
        }
        else if (type === MsgType.MOVE && message.length === 4 && session.roomId !== null) {
            const newY = message.readInt16BE(1);
            const dir = message.readInt8(3);
            const room = rooms[session.roomId];
            
            if (session.side === 0) { room.p1y = newY; room.p1dir = dir; }
            else if (session.side === 1) { room.p2y = newY; room.p2dir = dir; }

            const outBuf = Buffer.alloc(5);
            outBuf.writeUInt8(MsgType.MOVE, 0);
            outBuf.writeUInt8(session.side!, 1);
            outBuf.writeInt16BE(newY, 2);
            outBuf.writeInt8(dir, 4);

            const otherPlayerId = room.players[session.side === 0 ? 1 : 0];
            if (otherPlayerId) sessionManager.sendTo(otherPlayerId, outBuf);
        }
    });

    ws.on('close', () => {
        if (session == null || session.roomId == null){
            return;
        }
        if (session.ws !== ws) {
            return;
        }

        const room = rooms[session.roomId];
        room.pause();

        const timeoutId = setTimeout(() => {
            if (session.roomId === room.id) {
                room.forceEndAndKick();
            }
            sessionManager.disconnectTimeouts.delete(sessionId);
        }, KICK_TIMEOUT_MS);

        sessionManager.disconnectTimeouts.set(sessionId, timeoutId);
    });
});

console.log('Serwer działa na porcie 8080');