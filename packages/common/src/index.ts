export enum MSG_TYPE {
    MSG_JOIN = 1,
    MSG_LEAVE = 3,
    MSG_MOVED = 5,
}


export function sendMovement(ws: any, x: number, y: number, playerid: number) {
    const buffer = new ArrayBuffer(5); 
    const view = new DataView(buffer);

    view.setUint8(0, MSG_TYPE.MSG_MOVED + playerid);
    view.setInt16(1, x);
    view.setInt16(3, y);

    ws.send(buffer);
}

export function sendJoin(ws: any, x: number, y: number, playerid: number) {
    const buffer = new ArrayBuffer(5);
    const view = new DataView(buffer);

    view.setUint8(0, MSG_TYPE.MSG_JOIN + playerid);
    view.setInt16(1, x);
    view.setInt16(3, y);

    ws.send(buffer);
}



export function parseMessageType(rawMessageType: number){
    const playerId = rawMessageType % 2
    const messageType = Math.floor(rawMessageType / 2)
    return {playerId, messageType}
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