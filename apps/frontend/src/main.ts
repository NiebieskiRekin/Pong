import './style.css'
// import typescriptLogo from './assets/typescript.svg'
// import viteLogo from './assets/vite.svg'
// import heroImg from './assets/hero.png'
// import { setupCounter } from './counter.ts'


// Initialize the WebSocket client
const ws = new WebSocket('ws://localhost:3000/ws');

// Get the canvas and its context
const canvas = document.getElementById('canvas')! as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// Player object
type Player = {
    x: number,
    y: number,
    color: string,
    speed: number
};

let player: Player = {
  x: 0,
  y: 0,
  color: '#' + Math.floor(Math.random()*16777215).toString(16),
  speed: 5
};

// Store all players
let players: Map<String,Player> = new Map();

// Handle WebSocket messages
ws.onmessage = (event) => {
    console.log(event.data)
    const data = JSON.parse(event.data) ;

    if (data.type === 'playerConnected') {
        console.log('New player connected:', data.id);
        players.set(data.id, {
          x: data.x, y: data.y, color: data.color,
          speed: 0
        });
    } else if (data.type === 'playerDisconnected') {
        console.log('Player disconnected:', data.id);
        players.delete(data.id)
    } else if (data.type === 'playerMoved') {
        let p = players.get(data.id)
        if (p != undefined){
          p.x = data.x
          p.y = data.y
          players.set(data.id, p)
        }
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

    // Send the updated position to the server
    ws.send(JSON.stringify({
        type: 'playerMoved',
        id: window.location.search.split('id=')[1],
        x: player.x,
        y: player.y
    }));
});

// Draw the game state
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw the local player
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, 20, 20);

    // 2. Correctly iterate over the Map for remote players
    players.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 20, 20);
    });

    requestAnimationFrame(draw);
}
draw()