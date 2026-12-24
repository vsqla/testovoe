const http = require('node:http');
const { appendFileSync, existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

const PORT = Number(process.env.MOCK_PORT || 4000);
const LOG_FILE = join(__dirname, 'received.jsonl');

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/events') {
    const lines = existsSync(LOG_FILE)
      ? readFileSync(LOG_FILE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
      : [];
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(lines));
    return;
  }

  if (req.method !== 'POST' || req.url !== '/webhook') {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    try {
      const payload = JSON.parse(body);
      const record = {
        receivedAt: new Date().toISOString(),
        event: req.headers['x-event'],
        deliveryId: req.headers['x-delivery-id'],
        signature: req.headers['x-signature'],
        payload,
      };
      appendFileSync(LOG_FILE, JSON.stringify(record) + '\n');
      // В консоли Windows только ASCII, полный payload (UTF-8) пишется в received.jsonl
      console.log(`[webhook] ${record.event} booking #${payload.bookingId} (${payload.date} ${payload.startTime})`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } catch (error) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
    }
  });
});

server.listen(PORT, () => {
  console.log(`Mock webhook receiver: http://localhost:${PORT}/webhook (GET /events)`);
});
