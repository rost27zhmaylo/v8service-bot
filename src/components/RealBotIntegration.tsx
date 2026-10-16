import React, { useState } from 'react';
import { BotConfig } from '../types/bot';
import {
  Key,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Send,
  Radio,
  Trash2,
  RefreshCw,
  Copy,
  Check,
  Zap,
  HelpCircle,
  Users,
  ShieldCheck,
} from 'lucide-react';

interface RealBotIntegrationProps {
  bot: BotConfig;
  setBot: React.Dispatch<React.SetStateAction<BotConfig>>;
}

export const RealBotIntegration: React.FC<RealBotIntegrationProps> = ({ bot, setBot }) => {
  const [tokenInput, setTokenInput] = useState(bot.token || '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);

  // Broadcast / Direct message test
  const [targetChatId, setTargetChatId] = useState('6719507893');
  const [broadcastText, setBroadcastText] = useState('👋 Вітаємо з автосервісу V8 service (Київ, вул. Волинська, 65)! Бот успішно підключено до вашого облікового запису.');
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<string | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [pingResult, setPingResult] = useState<string | null>(null);

  const handleTestMasterPing = async () => {
    setIsPinging(true);
    setPingResult(null);
    try {
      const res = await fetch('/api/telegram/test-master-ping', { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        setPingResult('✅ Тестове сповіщення успішно надіслано на ваш Telegram (ID: 6719507893)! Перевірте чат бота.');
      } else {
        setPingResult(`❌ Помилка: ${data.error || 'Не вдалося надіслати'}`);
      }
    } catch (e: any) {
      setPingResult(`❌ Помилка: ${e.message}`);
    } finally {
      setIsPinging(false);
    }
  };

  const defaultWebhookUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/api/telegram/webhook/client`
    : `https://my-app.run.app/api/telegram/webhook/client`;

  const handleVerifyToken = async () => {
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setVerifyError('Будь ласка, вставте токен бота від @BotFather.');
      return;
    }

    setIsVerifying(true);
    setVerifyError(null);
    setVerifySuccess(null);

    try {
      const res = await fetch('/api/telegram/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: trimmed }),
      });
      const data = await res.json();

      if (data.ok && data.result) {
        setVerifySuccess(`Бот @${data.result.username} (${data.result.first_name}) успішно перевірений та підключений!`);
        setBot((prev) => ({
          ...prev,
          token: trimmed,
          isVerified: true,
          name: data.result.first_name || prev.name,
          username: data.result.username || prev.username,
          verifiedInfo: data.result,
        }));
      } else {
        setVerifyError(data.description || 'Невірний токен бота. Перевірте його в @BotFather.');
        setBot((prev) => ({ ...prev, isVerified: false }));
      }
    } catch (err: any) {
      setVerifyError(err.message || 'Помилка зв\'язку з Telegram API.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSendDirectMessage = async () => {
    if (!bot.token) {
      alert('Спочатку введіть і перевірте токен бота.');
      return;
    }
    if (!targetChatId.trim()) {
      alert('Вкажіть ваш Telegram Chat ID (отримайте у @userinfobot).');
      return;
    }

    setIsSending(true);
    setSendResult(null);

    try {
      const res = await fetch('/api/telegram/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: bot.token,
          chatId: targetChatId.trim(),
          text: broadcastText,
        }),
      });
      const data = await res.json();

      if (data.ok) {
        setSendResult(`✅ Повідомлення успішно надіслано в Telegram (Message ID: ${data.result.message_id})! Перевірте ваші приватні повідомлення.`);
      } else {
        setSendResult(`❌ Помилка: ${data.description}. Важливо: обов'язково попередньо зайдіть у свого бота і натисніть /start, щоб бот мав право писати вам.`);
      }
    } catch (err: any) {
      setSendResult(`❌ Помилка надсилання: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Active Connected Bot Status Card */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-slate-900 to-sky-500/10 border border-emerald-500/30 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Zap className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm">Ваш Telegram-бот підключений та активний!</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  ONLINE 🟢
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Бот: <a href="https://t.me/V8ServiceReminderBot" target="_blank" rel="noreferrer" className="text-sky-400 font-mono font-bold hover:underline">@V8ServiceReminderBot</a> (ID: 7973274582) · Майстер-чат: <span className="font-mono text-emerald-400 font-bold">6719507893</span> (Ростислав)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleTestMasterPing}
              disabled={isPinging}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isPinging ? 'Надсилання...' : 'Тестовий пінг у Telegram'}</span>
            </button>
            <a
              href="https://t.me/V8ServiceReminderBot"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs transition-colors flex items-center gap-1.5 border border-slate-700"
            >
              <span>Відкрити бота</span>
              <ExternalLink className="w-3 h-3 text-sky-400" />
            </a>
          </div>
        </div>

        {pingResult && (
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200">
            {pingResult}
          </div>
        )}
      </div>

      {/* Guide where to get Token and Chat ID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* Where to get Token */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <Key className="w-4 h-4 text-amber-400" />
              <span>1. Де взяти ТОКЕН бота</span>
            </h3>
            <a
              href="https://t.me/BotFather"
              target="_blank"
              rel="noreferrer"
              className="text-sky-400 hover:underline flex items-center gap-1 text-[11px]"
            >
              <span>@BotFather</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <ol className="list-decimal pl-4 space-y-1.5 text-slate-300 leading-relaxed">
            <li>Відкрийте Telegram та знайдіть офіційного бота <b>@BotFather</b> (з синьою галочкою).</li>
            <li>Надішліть команду: <code>/mybots</code></li>
            <li>Оберіть вашого створеного бота зі списку.</li>
            <li>Натисніть кнопку <b>API Token</b>.</li>
            <li>Скопіюйте довгий рядок вигляду:
              <div className="mt-1 p-2 bg-slate-950 font-mono text-[11px] text-amber-300 rounded-lg border border-slate-800 break-all select-all">
                1234567890:AAHdkjshf873y4kjhskdfjhskdf
              </div>
            </li>
          </ol>
        </div>

        {/* Where to get Chat ID */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>2. Де взяти ваш CHAT ID</span>
            </h3>
            <a
              href="https://t.me/userinfobot"
              target="_blank"
              rel="noreferrer"
              className="text-sky-400 hover:underline flex items-center gap-1 text-[11px]"
            >
              <span>@userinfobot</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <ol className="list-decimal pl-4 space-y-1.5 text-slate-300 leading-relaxed">
            <li>Відкрийте в Telegram перевіреного бота <b>@userinfobot</b>.</li>
            <li>Натисніть кнопку <b>Start / Запустити</b>.</li>
            <li>Бот відповість повідомленням з вашим цифровим ID:
              <div className="mt-1 p-2 bg-slate-950 font-mono text-[11px] text-emerald-300 rounded-lg border border-slate-800 select-all">
                Id: 876543210
              </div>
            </li>
            <li>Цей номер вказується як <code>MASTER_CHAT_ID</code> — на нього бот надсилатиме заявки клієнтів!</li>
          </ol>
        </div>
      </div>

      {/* Token Input and Live Verification */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Key className="w-4 h-4 text-sky-400" />
          <span>Підключення та перевірка токена вашого бота</span>
        </h3>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="1234567890:AAHdkjshf873y4kjhskdfjhskdf..."
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <button
            onClick={handleVerifyToken}
            disabled={isVerifying}
            className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs rounded-xl transition-all shadow-sm shadow-sky-500/20 flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
          >
            {isVerifying ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Перевірка в Telegram...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Підключити та перевірити</span>
              </>
            )}
          </button>
        </div>

        {verifySuccess && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{verifySuccess}</span>
          </div>
        )}

        {verifyError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{verifyError}</span>
          </div>
        )}

        {bot.isVerified && bot.verifiedInfo && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
            <div className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
              Параметри підключеного Telegram-бота:
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-slate-300">
              <div>
                ID бота: <b className="text-white font-mono">{bot.verifiedInfo.id}</b>
              </div>
              <div>
                Юзернейм: <b className="text-sky-400 font-mono">@{bot.verifiedInfo.username}</b>
              </div>
              <div>
                Ім'я: <b className="text-white">{bot.verifiedInfo.first_name}</b>
              </div>
              <div>
                Статус: <b className="text-emerald-400">Підключено до V8 service</b>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Test Direct Message to your Telegram account */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Send className="w-4 h-4 text-sky-400" />
          <span>Тест зв'язку: Відправити повідомлення на ваш Telegram Chat ID</span>
        </h3>
        <p className="text-xs text-slate-400">
          Введіть ваш Chat ID (з бота <code>@userinfobot</code>) та натисніть «Надіслати», щоб переконатися, що бот успішно пише вам у приватні повідомлення.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Ваш Telegram Chat ID
            </label>
            <input
              type="text"
              value={targetChatId}
              onChange={(e) => setTargetChatId(e.target.value)}
              placeholder="Наприклад: 876543210"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Текст тестового повідомлення
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={handleSendDirectMessage}
                disabled={isSending || !bot.token}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Надіслати тест</span>
              </button>
            </div>
          </div>
        </div>

        {sendResult && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
            {sendResult}
          </div>
        )}
      </div>
    </div>
  );
};
