export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const PADDLE_WIDTH = 10;
export const PADDLE_HEIGHT = 100;
export const BALL_SIZE = 10;
export const TICK_RATE = 1000 / 60;
export const PLAYER_START_Y = 250;
export const NUM_ROOMS = 4;

export enum MsgType {
    MOVE = 0x01,
    JOIN_ROOM = 0x02,
    LOBBY = 0x10,
    GAME = 0x11,
    JOINED = 0x12
}