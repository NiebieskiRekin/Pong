import './style.css'
import { getXY, MSG_TYPE, parseMessageType, sendMovement } from "@projekt_websocket/common"


const ws = new WebSocket('ws://localhost:3000/ws');
const canvas = document.getElementById('canvas')! as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// Player object
type Player = {
    x: number,
    y: number,
    speed: number
};

let player: Player = {
  x: 0,
  y: 0,
  speed: 5
};

const p1Color = `rgba(250, 97, 87, 1)`;
const p2Color = `rgba(0, 250, 87, 1)`;

// Store all players
let players: Map<number,Player> = new Map();

// Handle WebSocket messages
ws.onmessage = (event) => {
    console.log(event.data)
    try {
        const buffer = event.data as ArrayBuffer;
        const view = new DataView(buffer);
        const {playerId, messageType} = parseMessageType(view.getUint8(0))
         
        switch (messageType) {
            case MSG_TYPE.MSG_JOIN: {
                console.log('New player connected:', playerId);
                const {x,y} = getXY(view);
                players.set(playerId, {
                    x: x, y: y, speed: 0
                });
                break;
            }
            case MSG_TYPE.MSG_LEAVE: {
                console.log('Player disconnected:', playerId);
                players.delete(playerId)
                break;
            }
            case MSG_TYPE.MSG_MOVED: {
                let p = players.get(playerId)
                const {x,y} = getXY(view);
                if (p != undefined){
                    p.x = x
                    p.y = y
                    players.set(playerId, p)
                }
                break;
            }
            default: {
                break;
            }
        }
    } catch (e) {
        console.error(e)
        return
    }
};

// Handle player movement
document.addEventListener('keydown', (event) => {
    const newState = { ...player };

    switch(event.key) {
        case 'ArrowUp':
            newState.y -= player.speed;
            break;
        case 'ArrowDown':
            newState.y += player.speed;
            break;
        case 'ArrowLeft':
            newState.x -= player.speed;
            break;
        case 'ArrowRight':
            newState.x += player.speed;
            break;
    }

    player = newState;

    //  window.location.search.split('id=')[1],
    sendMovement(ws,player.x,player.y,0)
});

// Draw the game state
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw the local player
    ctx.fillStyle = p1Color;
    ctx.fillRect(player.x, player.y, 20, 20);

    // 2. Correctly iterate over the Map for remote players
    players.forEach((p) => {
        ctx.fillStyle = p1Color;
        ctx.fillRect(p.x, p.y, 20, 20);
    });

    requestAnimationFrame(draw);
}
draw()