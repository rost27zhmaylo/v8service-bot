// ============================================================================
// СТО «V8 service» — Lightweight Launcher (bot.js -> index.js)
// Strictly reads BOT_TOKEN from environment variables (.env / hosting secrets)
// ============================================================================

import 'dotenv/config';
import http from 'http';
import { startV8Bot } from './index.js';

const BOT_TOKEN = process.env.BOT_TOKEN || process.env.CLIENT_BOT_TOKEN || '';

const healthPort = Number(process.env.SERVER_PORT || process.env.PORT || 0);
if (healthPort > 0) {
  http
    .createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('V8 service Telegram Bot is active 24/7 (bot.js Low-RAM Mode)');
    })
    .listen(healthPort, '0.0.0.0', () => {
      console.log(`🌐 Health-check server active on port ${healthPort}`);
    });
}

if (!BOT_TOKEN) {
  console.error('❌ Не задана переменная окружения BOT_TOKEN!');
} else {
  startV8Bot().catch((err) => {
    console.error('[bot.js Boot Error]', err);
  });
}
