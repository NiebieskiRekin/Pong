// backend
import { serve, upgradeWebSocket } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { WebSocketServer, WebSocket } from 'ws';
import * as http from 'http';

const wss = new WebSocketServer({ noServer: true, path: '/ws' })


wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    if (!req.url?.startsWith('/ws')) {
        ws.close();
        return;
    }

    const urlParams = new URLSearchParams(req.url.split('?')[1]);
    const sessionId = urlParams.get('session');

    if (!sessionId) {
        ws.close();
        return;
    }

    let session = sessions.get(sessionId);
    if (session) {
        session.ws = ws;
        if (session.roomId !== null) {
            const buf = Buffer.alloc(2);
            buf.writeUInt8(MSG_JOINED, 0);
            buf.writeUInt8(session.side!, 1);
            ws.send(buf, { binary: true });
        }
    } else {
        session = { ws, roomId: null, side: null };
        sessions.set(sessionId, session);
    }

    if (session.roomId === null) broadcastLobby();

    ws.on('message', (message: Buffer) => {
        if (Buffer.isBuffer(message) && message.length > 0) {
            const type = message.readUInt8(0);

            if (type === MSG_JOIN_ROOM && message.length === 2) {
                const roomId = message.readUInt8(1);
                const room = rooms[roomId];
                
                if (room && session!.roomId === null) {
                    let side = -1;
                    if (room.players[0] === null) { side = 0; room.players[0] = sessionId; }
                    else if (room.players[1] === null) { side = 1; room.players[1] = sessionId; }

                    if (side !== -1) {
                        session!.roomId = roomId;
                        session!.side = side;

                        const buf = Buffer.alloc(2);
                        buf.writeUInt8(MSG_JOINED, 0);
                        buf.writeUInt8(side, 1);
                        ws.send(buf, { binary: true });

                        broadcastLobby();

                        if (room.players[0] !== null && room.players[1] !== null) {
                            room.active = true;
                            startGameLoop(room);
                        }
                    }
                }
            } 
            else if (type === MSG_MOVE && message.length === 3 && session!.roomId !== null) {
                const newY = message.readInt16BE(1);
                const room = rooms[session!.roomId];
                if (session!.side === 0) room.p1y = newY;
                else if (session!.side === 1) room.p2y = newY;
            }
        }
    });
});

const app = new Hono()
.use('/*', cors())
.get('/api/status', (c) => {
    return c.json({ status: 'ok', activeGames: rooms.filter(r => r.active).length });
}).get(
  '/ws',
  upgradeWebSocket((c) => ({
    onMessage(event, ws) {
      // ws.send()
    },
  }))
)


// Typy
interface PlayerSession {
    ws: WebSocket;
    roomId: number | null;
    side: number | null;
}

interface Room {
    id: number;
    players: [string | null, string | null];
    p1y: number;
    p2y: number;
    ball: { x: number; y: number; vx: number; vy: number };
    score: { p1: number; p2: number };
    active: boolean;
    interval: NodeJS.Timeout | null;
}

// Zmienne gry
const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const PADDLE_HEIGHT = 100;
const BALL_SIZE = 10;
const TICK_RATE = 1000 / 60;
const PLAYER_START_Y = 250;
const NUM_ROOMS = 4;

// Stan serwera
const sessions = new Map<string, PlayerSession>();
const rooms: Room[] = Array.from({ length: NUM_ROOMS }, (_, i) => ({
    id: i,
    players: [null, null],
    p1y: PLAYER_START_Y,
    p2y: PLAYER_START_Y,
    ball: { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2, vx: 5, vy: 5 },
    score: { p1: 0, p2: 0 },
    active: false,
    interval: null
}));

// Typy komunikatów (bajt 0)
const MSG_MOVE = 0x01;
const MSG_JOIN_ROOM = 0x02;
const MSG_LOBBY = 0x10;
const MSG_GAME = 0x11;
const MSG_JOINED = 0x12;

function broadcastLobby() {
    const buf = Buffer.alloc(5);
    buf.writeUInt8(MSG_LOBBY, 0);
    for (let i = 0; i < NUM_ROOMS; i++) {
        const count = rooms[i].players.filter(p => p !== null).length;
        buf.writeUInt8(count, i + 1);
    }
    
    sessions.forEach((session) => {
        if (session.ws.readyState === WebSocket.OPEN && session.roomId === null) {
            session.ws.send(buf, { binary: true });
        }
    });
}

function resetBall(room: Room) {
    room.ball.x = GAME_WIDTH / 2;
    room.ball.y = GAME_HEIGHT / 2;
    room.ball.vx = 5 * (Math.random() > 0.5 ? 1 : -1);
    room.ball.vy = 5 * (Math.random() > 0.5 ? 1 : -1);
}

function startGameLoop(room: Room) {
    if (room.interval) return;
    
    room.ball = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2, vx: 6 * (Math.random() > 0.5 ? 1 : -1), vy: 4 * (Math.random() > 0.5 ? 1 : -1) };
    
    room.interval = setInterval(() => {
        room.ball.x += room.ball.vx;
        room.ball.y += room.ball.vy;

        if (room.ball.y <= 0 || room.ball.y >= GAME_HEIGHT - BALL_SIZE) room.ball.vy *= -1;

        if (room.ball.x <= 30 && room.ball.x >= 20 && room.ball.y >= room.p1y && room.ball.y <= room.p1y + PADDLE_HEIGHT) {
            room.ball.vx *= -1.05;
            room.ball.x = 31;
        }
        
        if (room.ball.x >= GAME_WIDTH - 40 && room.ball.x <= GAME_WIDTH - 30 && room.ball.y >= room.p2y && room.ball.y <= room.p2y + PADDLE_HEIGHT) {
            room.ball.vx *= -1.05;
            room.ball.x = GAME_WIDTH - 41;
        }

        if (room.ball.x < 0) { room.score.p2++; resetBall(room); } 
        else if (room.ball.x > GAME_WIDTH) { room.score.p1++; resetBall(room); }

        const buf = Buffer.alloc(11);
        buf.writeUInt8(MSG_GAME, 0);
        buf.writeInt16BE(room.p1y, 1);
        buf.writeInt16BE(room.p2y, 3);
        buf.writeInt16BE(room.ball.x, 5);
        buf.writeInt16BE(room.ball.y, 7);
        buf.writeUInt8(room.score.p1, 9);
        buf.writeUInt8(room.score.p2, 10);

        room.players.forEach(sessionId => {
            if (!sessionId) return;
            const session = sessions.get(sessionId);
            if (session && session.ws.readyState === WebSocket.OPEN) {
                session.ws.send(buf, { binary: true });
            }
        });
    }, TICK_RATE);
}

const server = serve({
  fetch: app.fetch,
  websocket: {server: wss},
  port: 8080
})