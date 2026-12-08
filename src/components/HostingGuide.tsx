import React, { useState } from 'react';
import {
  Server,
  Terminal,
  Cloud,
  Check,
  Copy,
  Layers,
  Cpu,
  ShieldCheck,
  ExternalLink,
  Zap,
  Box,
} from 'lucide-react';

export const HostingGuide: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'bot_hosting' | 'vps_python' | 'vps_docker' | 'railway'>('bot_hosting');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyCode = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const botHostingAiPrompt = `Запускай только легковесный файл bot.js (команда запуска: node bot.js) или запускай server.ts с переменной окружения BOT_ONLY=true и NODE_ENV=production без запуска Vite dev server. Удали тяжелые фронтенд-пакеты (vite, react, tailwindcss, lucide-react, jspdf) из package.json, чтобы освободить память и диск.`;

  const systemdServiceCode = `[Unit]
Description=Telegram Bot V8 Service
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/root/v8-bot
ExecStart=/usr/bin/python3 /root/v8-bot/sto_bot.py
Restart=always
RestartSec=5
EnvironmentFile=/root/v8-bot/.env

[Install]
WantedBy=multi-user.target`;

  const dockerfileCode = `FROM python:3.11-slim

WORKDIR /app

RUN pip install --no-cache-dir aiogram python-dotenv

COPY sto_bot.py /app/
COPY .env /app/

CMD ["python", "sto_bot.py"]`;

  const dockerComposeCode = `version: '3.8'

services:
  v8-telegram-bot:
    build: .
    restart: always
    env_file:
      - .env
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"`;

  const envFileCode = `BOT_TOKEN="7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM"
# Головні майстри (Ростислав + другий акаунт):
MASTER_CHAT_IDS="6719507893,966701112"
BOT_ONLY="true"
NODE_ENV="production"
# Опціонально для розпізнавання VIN по фото (Gemini Vision):
GEMINI_API_KEY=""`;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-sky-400" />
            <span>Інструкція: Як захостити бота V8 service 24/7</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Рішення помилки пам'яті (Out of Memory) на bot-hosting.net та налаштування цілодобової роботи.
          </p>
        </div>

        {/* Method selector */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('bot_hosting')}
            className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
              activeTab === 'bot_hosting'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ⚡ bot-hosting.net (Без збою пам'яті)
          </button>
          <button
            onClick={() => setActiveTab('vps_python')}
            className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
              activeTab === 'vps_python'
                ? 'bg-sky-500 text-white font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            VPS (Ubuntu + Systemd)
          </button>
          <button
            onClick={() => setActiveTab('vps_docker')}
            className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
              activeTab === 'vps_docker'
                ? 'bg-sky-500 text-white font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Docker Контейнер
          </button>
          <button
            onClick={() => setActiveTab('railway')}
            className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
              activeTab === 'railway'
                ? 'bg-sky-500 text-white font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Railway / Render
          </button>
        </div>
      </div>

      {activeTab === 'bot_hosting' && (
        <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold mb-1.5">
                Виправлення помилки «Приложение принудительно завершено: оно использовало больше памяти»
              </span>
              <h3 className="text-sm font-bold text-white">
                Чому виник збій на bot-hosting.net і як його прибрати за 30 секунд:
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Контейнер на <b>bot-hosting.net</b> має ліміт оперативної пам'яті (~128–256 МБ) та диску (500 МБ). Коли туди завантажився весь веб-сайт разом із <code>Vite</code> та <code>React</code> (486.5 МБ), сервер намагався зібрати фронтенд-сайт у пам'яті й перевищив ліміт RAM.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5">
              <div className="font-semibold text-emerald-400">
                Варіант 1 (Найпростіший — через «Попросить ассистента» на bot-hosting.net)
              </div>
              <p className="text-slate-300 text-[11px]">
                Натисніть синю кнопку <b>«Попросить ассистента посмотреть»</b> (або вкладку <b>ИИ / Ask AI</b>) на bot-hosting.net і відправте йому це повідомлення:
              </p>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-emerald-300">
                {botHostingAiPrompt}
              </div>
              <button
                onClick={() => copyCode('bh_prompt', botHostingAiPrompt)}
                className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiedKey === 'bh_prompt' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Скопійовано! Вставте в Ask AI на bot-hosting.net</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Скопіювати команду для ИИ-асистента bot-hosting</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2.5">
              <div className="font-semibold text-sky-400">
                Варіант 2 (Оновлений легкий файл bot.js — лише 25 МБ RAM)
              </div>
              <p className="text-slate-300 text-[11px]">
                У проект додано автономний файл <code>bot.js</code>, який працює без жодних важких бібліотек (використовує лише <b>25 МБ пам'яті</b> замість 486 МБ) і містить усі функції СТО «V8 service»:
              </p>
              <ul className="text-[11px] text-slate-400 space-y-1 list-disc list-inside">
                <li>Обидва майстер-акаунти (<code>6719507893</code> та <code>966701112</code>)</li>
                <li>Вибір збереженого авто клієнта або додавання нового</li>
                <li>Розпізнавання VIN-коду по фото + точна карта Волинська, 65</li>
                <li>Прямий зв'язок з Ростиславом (<code>@V8_Service</code> / <code>+380934712010</code>)</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Recommended Providers Banner */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between font-semibold text-white">
            <span>Hetzner Cloud / Contabo</span>
            <span className="text-emerald-400 font-mono">від 3.5 €/міс</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Найкраще співвідношення ціни та стабільності в Європі (локації Німеччина/Фінляндія).
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between font-semibold text-white">
            <span>Українські VPS (CityHost, TheHost)</span>
            <span className="text-sky-400 font-mono">від 120 ₴/міс</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Сервери в Києві, оплата в гривні, мінімальний пінг до клієнтів в Україні.
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between font-semibold text-white">
            <span>DigitalOcean / Linode</span>
            <span className="text-indigo-400 font-mono">від $4/міс</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Зручний інтерфейс створення сервера в 1 клік та резервні копії.
          </p>
        </div>
      </div>

      {/* METHOD 1: UBUNTU VPS + SYSTEMD */}
      {activeTab === 'vps_python' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Terminal className="w-4 h-4 text-sky-400" />
              <span>Покроковий запуск на Ubuntu 22.04 / 24.04</span>
            </h3>

            {/* Step 1 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  Крок 1. Підключіться до сервера та встановіть Python:
                </span>
                <button
                  onClick={() =>
                    copyCode(
                      'step1',
                      'sudo apt update && sudo apt install -y python3 python3-pip git\npip install aiogram python-dotenv'
                    )
                  }
                  className="text-sky-400 hover:text-sky-300 text-[11px] flex items-center gap-1"
                >
                  {copiedKey === 'step1' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>Скопіювати</span>
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-950 font-mono text-slate-200 text-[11px] overflow-x-auto border border-slate-800">
                <code>{`sudo apt update && sudo apt install -y python3 python3-pip git
pip install aiogram python-dotenv`}</code>
              </pre>
            </div>

            {/* Step 2 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  Крок 2. Створіть папку бота та завантажте файл:
                </span>
                <button
                  onClick={() =>
                    copyCode(
                      'step2',
                      'mkdir -p /root/v8-bot && cd /root/v8-bot\nnano sto_bot.py'
                    )
                  }
                  className="text-sky-400 hover:text-sky-300 text-[11px] flex items-center gap-1"
                >
                  {copiedKey === 'step2' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>Скопіювати</span>
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-950 font-mono text-slate-200 text-[11px] overflow-x-auto border border-slate-800">
                <code>{`mkdir -p /root/v8-bot && cd /root/v8-bot
# Вставте код з вкладки «Експорт коду» (файл sto_bot.py)
nano sto_bot.py`}</code>
              </pre>
            </div>

            {/* Step 3 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  Крок 3. Створіть файл конфігурації .env:
                </span>
                <button
                  onClick={() => copyCode('step3', envFileCode)}
                  className="text-sky-400 hover:text-sky-300 text-[11px] flex items-center gap-1"
                >
                  {copiedKey === 'step3' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>Скопіювати .env</span>
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-950 font-mono text-amber-300 text-[11px] overflow-x-auto border border-slate-800">
                <code>{envFileCode}</code>
              </pre>
            </div>

            {/* Step 4 Systemd */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  Крок 4. Налаштуйте автозапуск 24/7 через Systemd (щоб бот не вимикався):
                </span>
                <button
                  onClick={() => copyCode('step4', systemdServiceCode)}
                  className="text-sky-400 hover:text-sky-300 text-[11px] flex items-center gap-1"
                >
                  {copiedKey === 'step4' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>Скопіювати v8_bot.service</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Виконайте команду: <code>nano /etc/systemd/system/v8_bot.service</code> та вставте:
              </p>
              <pre className="p-3 rounded-xl bg-slate-950 font-mono text-slate-300 text-[11px] overflow-x-auto border border-slate-800">
                <code>{systemdServiceCode}</code>
              </pre>

              <div className="pt-2">
                <p className="font-semibold text-slate-200 mb-1">
                  Запустіть та увімкніть службу:
                </p>
                <pre className="p-3 rounded-xl bg-slate-950 font-mono text-emerald-400 text-[11px] overflow-x-auto border border-slate-800">
                  <code>{`sudo systemctl daemon-reload
sudo systemctl enable v8_bot
sudo systemctl start v8_bot

# Перевірка статусу:
sudo systemctl status v8_bot`}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* METHOD 2: DOCKER */}
      {activeTab === 'vps_docker' && (
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Box className="w-4 h-4 text-sky-400" />
            <span>Запуск в ізольованому Docker контейнері</span>
          </h3>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">1. Файл Dockerfile:</span>
              <button
                onClick={() => copyCode('dockerfile', dockerfileCode)}
                className="text-sky-400 text-[11px] flex items-center gap-1"
              >
                {copiedKey === 'dockerfile' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Скопіювати</span>
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 font-mono text-slate-200 text-[11px] border border-slate-800">
              <code>{dockerfileCode}</code>
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">2. Файл docker-compose.yml:</span>
              <button
                onClick={() => copyCode('dockercompose', dockerComposeCode)}
                className="text-sky-400 text-[11px] flex items-center gap-1"
              >
                {copiedKey === 'dockercompose' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Скопіювати</span>
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 font-mono text-slate-200 text-[11px] border border-slate-800">
              <code>{dockerComposeCode}</code>
            </pre>
          </div>

          <div className="space-y-1">
            <span className="font-semibold text-slate-200">3. Команда запуску:</span>
            <pre className="p-3 rounded-xl bg-slate-950 font-mono text-emerald-400 text-[11px] border border-slate-800">
              <code>docker compose up -d --build</code>
            </pre>
          </div>
        </div>
      )}

      {/* METHOD 3: RAILWAY / RENDER */}
      {activeTab === 'railway' && (
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Cloud className="w-4 h-4 text-purple-400" />
            <span>Деплой без налаштування сервера (Railway або Render)</span>
          </h3>

          <ol className="list-decimal pl-5 space-y-2 text-slate-300">
            <li>
              Завантажте збережений код у приватний репозиторій на <b>GitHub</b>.
            </li>
            <li>
              Зареєструйтеся на сайті <a href="https://railway.app" target="_blank" rel="noreferrer" className="text-sky-400 underline">railway.app</a> або <a href="https://render.com" target="_blank" rel="noreferrer" className="text-sky-400 underline">render.com</a>.
            </li>
            <li>
              Натисніть <b>New Project ➔ Deploy from GitHub repo</b> та оберіть ваш репозиторій.
            </li>
            <li>
              У розділі <b>Variables (Змінні середовища)</b> додайте:
              <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-amber-300 text-[11px] mt-1 space-y-0.5">
                <p>CLIENT_BOT_TOKEN=ваш_токен</p>
                <p>MASTER_CHAT_ID=ваш_chat_id</p>
              </div>
            </li>
            <li>
              Хмара автоматично підніме контейнер, і бот почне приймати замовлення 24/7!
            </li>
          </ol>
        </div>
      )}
    </div>
  );
};
