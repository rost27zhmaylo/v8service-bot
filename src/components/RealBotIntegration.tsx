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
} from 'lucide-react';

interface RealBotIntegrationProps {
  bot: BotConfig;
  setBot: React.Dispatch<React.SetStateAction<BotConfig>>;
}

export const RealBotIntegration: React.FC<RealBotIntegrationProps> = ({ bot, setBot }) => {
  const [tokenInput, setTokenInput] = useState(bot.token || '');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);

  // Broadcast test states
  const [targetChatId, setTargetChatId] = useState('');
  const [broadcastText, setBroadcastText] = useState('👋 Привет из студии TeleForge! Ваш бот успешно подключен.');
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<string | null>(null);

  // Webhook states
  const [isSettingWebhook, setIsSettingWebhook] = useState(false);
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const defaultWebhookUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/api/telegram/webhook/${bot.id}`
    : `https://my-app.run.app/api/telegram/webhook/${bot.id}`;

  const handleVerifyToken = async () => {
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setVerifyError('Пожалуйста, введите токен бота от @BotFather.');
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
        setVerifySuccess(`Бот @${data.result.username} (${data.result.first_name}) успешно подтвержден!`);
        setBot((prev) => ({
          ...prev,
          token: trimmed,
          isVerified: true,
          name: data.result.first_name || prev.name,
          username: data.result.username || prev.username,
          verifiedInfo: data.result,
        }));
      } else {
        setVerifyError(data.description || 'Неверный токен бота. Проверьте правильность в @BotFather.');
        setBot((prev) => ({ ...prev, isVerified: false }));
      }
    } catch (err: any) {
      setVerifyError(err.message || 'Ошибка связи с сервером при проверке.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSetWebhook = async () => {
    if (!bot.token) {
      alert('Сначала укажите и подтвердите токен бота.');
      return;
    }

    setIsSettingWebhook(true);
    setWebhookStatus(null);

    try {
      const res = await fetch('/api/telegram/set-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: bot.token,
          webhookUrl: defaultWebhookUrl,
        }),
      });
      const data = await res.json();

      if (data.ok) {
        setWebhookStatus('✅ Webhook успешно зарегистрирован в Telegram!');
      } else {
        setWebhookStatus(`❌ Ошибка Telegram: ${data.description}`);
      }
    } catch (err: any) {
      setWebhookStatus(`❌ Ошибка: ${err.message}`);
    } finally {
      setIsSettingWebhook(false);
    }
  };

  const handleDeleteWebhook = async () => {
    if (!bot.token) return;

    try {
      const res = await fetch('/api/telegram/delete-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: bot.token }),
      });
      const data = await res.json();
      if (data.ok) {
        setWebhookStatus('ℹ️ Webhook удален (теперь можно использовать Long Polling).');
      }
    } catch (err: any) {
      setWebhookStatus(`❌ Ошибка: ${err.message}`);
    }
  };

  const handleSendDirectMessage = async () => {
    if (!bot.token) {
      alert('Сначала подтвердите токен бота.');
      return;
    }
    if (!targetChatId.trim()) {
      alert('Укажите ваш Chat ID в Telegram.');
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
        setSendResult(`✅ Сообщение успешно доставлено (Message ID: ${data.result.message_id})! Проверьте Telegram.`);
      } else {
        setSendResult(`❌ Ошибка: ${data.description}. Убедитесь, что вы предварительно нажали /start в этом боте.`);
      }
    } catch (err: any) {
      setSendResult(`❌ Ошибка отправки: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Step by step guide to BotFather */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-sky-400" />
              <span>Как создать бота и получить токен за 1 минуту</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Все Telegram-боты регистрируются через официального системного бота Telegram — @BotFather.
            </p>
          </div>

          <a
            href="https://t.me/BotFather"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-1.5 text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30 rounded-lg hover:bg-sky-500/20 transition-colors flex items-center gap-1.5 shrink-0"
          >
            <span>Открыть @BotFather</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
            <span className="text-sky-400 font-mono font-bold">Шаг 1</span>
            <p className="font-semibold text-white">Запустите BotFather</p>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Найдите в Telegram контакт <code>@BotFather</code> и отправьте команду <code>/start</code>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
            <span className="text-sky-400 font-mono font-bold">Шаг 2</span>
            <p className="font-semibold text-white">Создайте нового бота</p>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Отправьте команду <code>/newbot</code>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
            <span className="text-sky-400 font-mono font-bold">Шаг 3</span>
            <p className="font-semibold text-white">Придумайте имя</p>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Укажите название и юзернейм (например, <code>super_helper_bot</code>).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
            <span className="text-sky-400 font-mono font-bold">Шаг 4</span>
            <p className="font-semibold text-white">Скопируйте токен</p>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Скопируйте строку HTTP API токена и вставьте в поле ниже.
            </p>
          </div>
        </div>
      </div>

      {/* Token input card */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Key className="w-4 h-4 text-sky-400" />
          <span>Подключение Telegram Bot Token</span>
        </h3>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ..."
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
                <span>Проверка...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Проверить и подключить</span>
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
          <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
            <div className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
              Параметры подтвержденного бота:
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-slate-300">
              <div>
                ID бота: <b className="text-white font-mono">{bot.verifiedInfo.id}</b>
              </div>
              <div>
                Юзернейм: <b className="text-sky-400 font-mono">@{bot.verifiedInfo.username}</b>
              </div>
              <div>
                Имя: <b className="text-white">{bot.verifiedInfo.first_name}</b>
              </div>
              <div>
                Статус: <b className="text-emerald-400">Онлайн</b>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Webhook & Polling section */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-indigo-400" />
              <span>Шлюз Webhook (Прием реальных сообщений из Telegram)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Установите Webhook, чтобы сервер мгновенно получал сообщения пользователей из официального Telegram приложения.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
          <input
            type="text"
            readOnly
            value={defaultWebhookUrl}
            className="flex-1 bg-transparent text-xs font-mono text-slate-300 focus:outline-none"
          />
          <button
            onClick={() => copyToClipboard(defaultWebhookUrl)}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
            title="Скопировать Webhook URL"
          >
            {copiedWebhook ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleSetWebhook}
            disabled={!bot.token || isSettingWebhook}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-xs rounded-xl transition-colors flex items-center gap-2"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Установить Webhook на этот сервер</span>
          </button>

          <button
            onClick={handleDeleteWebhook}
            disabled={!bot.token}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 font-medium text-xs rounded-xl transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Сбросить Webhook</span>
          </button>
        </div>

        {webhookStatus && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
            {webhookStatus}
          </div>
        )}
      </div>

      {/* Direct broadcast / message sender tool */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Send className="w-4 h-4 text-sky-400" />
          <span>Тестовая отправка сообщения в реальный Telegram чат</span>
        </h3>
        <p className="text-xs text-slate-400">
          Отправьте пробное сообщение прямо на свой аккаунт или в тестовую группу. Узнать свой Chat ID можно в боте <code>@userinfobot</code>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Telegram Chat ID
            </label>
            <input
              type="text"
              value={targetChatId}
              onChange={(e) => setTargetChatId(e.target.value)}
              placeholder="Например: 12345678"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Текст сообщения
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="Привет из TeleForge!"
                className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={handleSendDirectMessage}
                disabled={isSending || !bot.token}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Отправить</span>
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
