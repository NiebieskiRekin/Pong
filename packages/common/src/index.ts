export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const PADDLE_WIDTH = 10;
export const PADDLE_HEIGHT = 100;
export const BALL_SIZE = 10;
export const TICK_RATE = 1000 / 60;
export const PLAYER_START_Y = 250;
export const NUM_ROOMS = 4;
export const KICK_TIMEOUT_MS = 30000;

// Prędkości bazowe podane w pikselach na sekundę
export const BALL_BASE_SPEED_X = 200; 
export const BALL_BASE_SPEED_Y = 200;
export const PADDLE_SPEED = 400; 

export enum MsgType {
    MOVE = 0x01,
    JOIN_ROOM = 0x02,
    LEAVE_ROOM = 0x03,
    LOBBY = 0x10,
    GAME = 0x11,
    JOINED = 0x12,
    END = 0x13,
    SESSION_MOVED = 0x14,
    PLAYER_DISCONNECTED = 0x15,
    PLAYER_RECONNECTED = 0x16,
    BALL = 0x17
}