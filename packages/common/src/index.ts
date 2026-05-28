export enum MSG_TYPE {
    MSG_JOIN = 1,
    MSG_MOVED = 2,
    MSG_BALL = 3,
    MSG_SCORE = 4,
    MSG_LEAVE = 5
}

export type Player = {
    x: number,
    y: number,
    speed: number
};

export type GameRoom = {
  id: string;
  player1Id: number | null;
  player2Id: number | null;
  ball: { x: number; y: number; vx: number; vy: number };
  score: { p1: number; p2: number };
  state: 'waiting' | 'playing' | 'finished';
}

export function encodeState(type: MSG_TYPE, playerId: number, x: number, y: number): ArrayBuffer {
    const buffer = new ArrayBuffer(6);
    const view = new DataView(buffer);
    view.setUint8(0, type);
    view.setUint8(1, playerId);
    view.setInt16(2, Math.round(x));
    view.setInt16(4, Math.round(y));
    return buffer;
}

export function decodeState(buffer: ArrayBuffer) {
    const view = new DataView(buffer);
    return {
        type: view.getUint8(0) as MSG_TYPE,
        playerId: view.getUint8(1),
        x: view.getInt16(2),
        y: view.getInt16(4)
    };
}

export function sendMovement(ws: any, x: number, y: number, playerid: number) {
    const buffer = new ArrayBuffer(6); 
    const view = new DataView(buffer);

    view.setUint8(0, MSG_TYPE.MSG_MOVED);
    view.setUint8(1, playerid);
    view.setInt16(1, x);
    view.setInt16(3, y);

    ws.send(buffer);
}

export function sendJoin(ws: any, x: number, y: number, playerid: number) {
    const buffer = new ArrayBuffer(6);
    const view = new DataView(buffer);

    view.setUint8(0, MSG_TYPE.MSG_JOIN);
    view.setUint8(1, playerid);
    view.setInt16(1, x);
    view.setInt16(3, y);

    ws.send(buffer);
}


export function setXY(view: DataView, x: number, y: number){
    view.setInt16(1, x);
    view.setInt16(3, y);
}

export function getXY(view: DataView){
    const x = view.getInt16(1);
    const y = view.getInt16(3);
    return {x,y}
}