// ============================================================================
// СТО «V8 service» — Lightweight Express Status Server + Unified Bot Launcher
// Strictly reads BOT_TOKEN from environment variables (zero hardcoded secrets)
// ============================================================================

import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import {
  startV8Bot,
  getV8BotInfo,
  getV8Database,
  getMasterChatIds,
  STO_CONFIG,
} from './index.js';

const BOT_TOKEN = process.env.BOT_TOKEN || process.env.CLIENT_BOT_TOKEN || '';

const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Security headers for public status & health endpoints
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'");
  next();
});

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Health check API (no PII, no secrets, no raw admin chat IDs)
app.get('/api/health', (_req: Request, res: Response) => {
  const botInfo = getV8BotInfo();
  res.json({
    ok: true,
    botConfigured: Boolean(BOT_TOKEN),
    station: STO_CONFIG.stationName,
    botUsername: botInfo?.username || 'V8ServiceReminderBot',
    uptimeSec: Math.round(process.uptime()),
  });
});

// Lightweight HTML Status Dashboard (no secrets, no raw admin IDs, no source downloads)
app.get('*', (_req: Request, res: Response) => {
  const db = getV8Database();
  const botInfo = getV8BotInfo();
  const masterCount = getMasterChatIds().length;
  const botUsername = escapeHtml(botInfo?.username || 'V8ServiceReminderBot');
  const totalCars = db.clients.reduce(
    (sum: number, c: { cars?: unknown[] }) => sum + (Array.isArray(c.cars) ? c.cars.length : 0),
    0
  );
  const statusBadge = BOT_TOKEN
    ? '● ACTIVE 24/7 • LOW-RAM ENGINE v2'
    : '⚠ ПОТРІБНО ЗАДАТИ ЗМІННУ ОТОЧЕННЯ BOT_TOKEN';

  const html = `<!doctype html>
<html lang="uk">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>СТО «V8 service» — Telegram Bot Server</title>
  <style>
    body { margin:0; background:#09090b; color:#f4f4f5; font-family:system-ui,-apple-system,sans-serif; padding:24px; }
    .wrap { max-width:780px; margin:0 auto; }
    .card { background:#121216; border:1px solid #27272a; border-radius:14px; padding:22px; margin-bottom:16px; }
    .badge { display:inline-block; background:#064e3b; color:#6ee7b7; font-size:12px; font-weight:700; padding:4px 10px; border-radius:6px; margin-bottom:10px; }
    h1 { font-size:20px; margin:0 0 8px; }
    p { font-size:13px; color:#a1a1aa; margin:4px 0; line-height:1.55; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin-top:16px; }
    .stat { background:#18181b; border:1px solid #27272a; border-radius:10px; padding:12px; }
    .stat-label { font-size:11px; color:#71717a; text-transform:uppercase; }
    .stat-val { font-size:18px; font-weight:700; color:#f4f4f5; margin-top:4px; }
    .btn { display:inline-block; background:#10b981; color:#052e16; font-weight:700; font-size:13px; text-decoration:none; padding:10px 16px; border-radius:8px; margin-right:8px; margin-top:12px; }
    code { background:#18181b; padding:2px 6px; border-radius:4px; color:#38bdf8; font-size:12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <span class="badge">${statusBadge}</span>
      <h1>🏎 СТО «${escapeHtml(STO_CONFIG.stationName)}» — Telegram Bot Server</h1>
      <p>📍 <b>Адреса:</b> ${escapeHtml(STO_CONFIG.city)}, ${escapeHtml(STO_CONFIG.address)}</p>
      <p>📞 <b>Телефон:</b> <code>${escapeHtml(STO_CONFIG.phone)}</code> &nbsp;|&nbsp; 👨‍🔧 <b>Майстер:</b> <a href="${escapeHtml(STO_CONFIG.masterTelegram)}" style="color:#38bdf8">${escapeHtml(STO_CONFIG.masterUsername)}</a></p>
      <p>🤖 <b>Telegram-бот:</b> <a href="https://t.me/${botUsername}" style="color:#10b981">@${botUsername}</a></p>
      <div class="grid">
        <div class="stat">
          <div class="stat-label">Клієнтів у базі</div>
          <div class="stat-val">${db.clients.length}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Авто в гаражах</div>
          <div class="stat-val">${totalCars}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Заявок СТО</div>
          <div class="stat-val">${db.bookings.length}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Підключено майстрів</div>
          <div class="stat-val">${masterCount}</div>
        </div>
      </div>
      <div style="margin-top:14px">
        <a class="btn" href="https://t.me/${botUsername}" target="_blank" rel="noopener noreferrer">Відкрити @${botUsername}</a>
      </div>
    </div>
  </div>
</body>
</html>`;
  res.status(200).send(html);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[V8 service Server] Running on http://0.0.0.0:${PORT} (Low-RAM Backend Mode)`);
  if (!BOT_TOKEN) {
    console.error('❌ Не задана переменная окружения BOT_TOKEN!');
    return;
  }
  startV8Bot().catch((err: unknown) => {
    console.error('[V8 service Bot] Boot error:', err);
  });
});
