import { serve, upgradeWebSocket, type WebSocketLike } from '@hono/node-server'
import { WebSocketServer } from 'ws'
import { Hono } from 'hono'
import type { WSContext } from 'hono/ws'

const app = new Hono()
let clients: WSContext<WebSocketLike>[] = []

app.get(
  '/ws',
  upgradeWebSocket(() => ({
    onOpen(event, ws) {
      console.log('New client connected');
      clients.push(ws);
    },

    onMessage(event, ws) {
      const message = event.data;
      console.log(`Received: ${message}`);
      clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
              client.send(message as ArrayBuffer);
          }
      });
      ws.send(event.data as ArrayBuffer)
    },

    onClose(event, ws){
      console.log('Client disconnected');
      clients = clients.filter(client => client !== ws);
    }
  }))
)

const wss = new WebSocketServer({ noServer: true })
serve({
  fetch: app.fetch,
  websocket: { server: wss },
})