import React, { useState } from 'react';
import { BotConfig } from '../types/bot';
import { generateSTOGrammyCode, generateSTOPythonCode } from '../utils/stoCodeGenerator';
import {
  FileCode,
  Copy,
  Check,
  Download,
  Terminal,
  Boxes,
  Car,
  Wrench,
} from 'lucide-react';

interface CodeExportModalProps {
  bot?: BotConfig;
}

export const CodeExportModal: React.FC<CodeExportModalProps> = () => {
  const [lang, setLang] = useState<'python' | 'grammy'>('python');
  const [copied, setCopied] = useState(false);

  const code = lang === 'python' ? generateSTOPythonCode() : generateSTOGrammyCode();

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const filename = lang === 'python' ? 'sto_bot.py' : 'sto_bot.ts';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FileCode className="w-5 h-5 text-sky-400" />
            <span>Экспорт автономного кода ботов СТО</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Готовый рабочий код системы из двух ботов: клиентского мастера записи и мастер-бота уведомлений.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Language selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setLang('python')}
              className={`px-3 py-1.5 rounded transition-colors font-medium ${
                lang === 'python'
                  ? 'bg-sky-500 text-white font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Python (aiogram 3)
            </button>
            <button
              onClick={() => setLang('grammy')}
              className={`px-3 py-1.5 rounded transition-colors font-medium ${
                lang === 'grammy'
                  ? 'bg-sky-500 text-white font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Node.js (grammY)
            </button>
          </div>

          <button
            onClick={handleCopy}
            className="px-3.5 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 rounded-lg transition-colors flex items-center gap-1.5"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Скопировано!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Скопировать</span>
              </>
            )}
          </button>

          <button
            onClick={handleDownload}
            className="px-3.5 py-1.5 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-white rounded-lg transition-colors flex items-center gap-1.5 shadow-sm shadow-sky-500/20"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Скачать {lang === 'python' ? 'sto_bot.py' : 'sto_bot.ts'}</span>
          </button>
        </div>
      </div>

      {/* Code Viewer */}
      <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-xl">
        <div className="px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
            <span className="font-mono text-slate-300 ml-2">
              {lang === 'python' ? 'sto_bot.py' : 'sto_bot.ts'}
            </span>
          </div>

          <span className="text-[11px] text-slate-400">
            {lang === 'python' ? 'Python 3.10+ (Асинхронный aiogram)' : 'Node.js & TypeScript (grammY)'}
          </span>
        </div>

        <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[500px] leading-relaxed selection:bg-sky-500/30">
          <code>{code}</code>
        </pre>
      </div>

      {/* Deployment guide */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-2">
          <h4 className="font-semibold text-white flex items-center gap-1.5">
            <Terminal className="w-4 h-4 text-sky-400" />
            <span>Инструкция по запуску</span>
          </h4>
          {lang === 'python' ? (
            <div className="space-y-1.5 text-slate-400 font-mono text-[11px] bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <p># 1. Установите библиотеку aiogram</p>
              <p className="text-white">pip install aiogram python-dotenv</p>
              <p># 2. Запустите бота</p>
              <p className="text-white">python sto_bot.py</p>
            </div>
          ) : (
            <div className="space-y-1.5 text-slate-400 font-mono text-[11px] bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <p># 1. Установите зависимости</p>
              <p className="text-white">npm install grammy dotenv</p>
              <p># 2. Запустите скрипт</p>
              <p className="text-white">npx tsx sto_bot.ts</p>
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-2">
          <h4 className="font-semibold text-white flex items-center gap-1.5">
            <Boxes className="w-4 h-4 text-emerald-400" />
            <span>Конфигурация в файле .env</span>
          </h4>
          <div className="space-y-1 text-slate-400 font-mono text-[11px] bg-slate-950 p-2.5 rounded-lg border border-slate-800">
            <p>CLIENT_BOT_TOKEN="123456:ABC-DEF_от_BotFather"</p>
            <p>MASTER_BOT_TOKEN="123456:ABC-DEF_от_BotFather"</p>
            <p>MASTER_CHAT_ID="78901234" # ID вашего Telegram</p>
          </div>
          <p className="text-[11px] text-slate-400">
            Узнать свой Telegram ID можно в боте <code>@userinfobot</code>. Все новые заявки от клиентов будут моментально приходить вам в личные сообщения или в закрытую группу мастеров СТО!
          </p>
        </div>
      </div>
    </div>
  );
};
