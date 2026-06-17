import { serve, upgradeWebSocket, type WebSocketLike } from '@hono/node-server'
import { WebSocketServer } from 'ws'
import { Hono } from 'hono'
import type { WSContext } from 'hono/ws'
import { sendJoin, type Player } from "@projekt_websocket/common"
import { randomInt } from 'crypto'

const app = new Hono()
const wss = new WebSocketServer({ noServer: true })

const players: Map<number,ExtPlayer> = new Map();
const ws2player = new Map();
let maxPlayerId = 0;


type ExtPlayer = {
  player: Player,
  ws: WSContext<WebSocketLike>
}



app.get(
  '/ws',
  upgradeWebSocket(() => ({
    onOpen(event, ws) {
      console.log('New client connected');
      const playerId = maxPlayerId++; // TODO: lock?
      const p: Player = {
        x: 0, y: randomInt(10), speed: 0
      }
      ws2player.set(ws,playerId)
      players.set(playerId, {player: p, ws: ws});
      players.forEach(client => {
        if (client.ws.readyState === WebSocket.OPEN) {
            sendJoin(client.ws, p.x, p.y,playerId)
        }
      });

    },

    onMessage(event, ws) {
      const message = event.data;
      players.forEach(client => {
          if (client.ws.readyState === WebSocket.OPEN && client.ws !== ws) {
            client.ws.send(message); 
          }
      });
    },

    onClose(event, ws){

      console.log('Client disconnected');
      const pid = ws2player.get(ws)
      if (pid != undefined){
        players.delete(pid)
      }
    }
  }))
)


serve({
  fetch: app.fetch,
  websocket: { server: wss },
})