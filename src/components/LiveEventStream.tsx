import React, { useEffect, useState } from 'react';
import { TelegramEventLog } from '../types/bot';
import {
  Activity,
  RefreshCw,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  MousePointerClick,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';

export const LiveEventStream: React.FC = () => {
  const [events, setEvents] = useState<TelegramEventLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'incoming' | 'callback' | 'reply'>('all');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/telegram/events');
      const data = await res.json();
      if (Array.isArray(data.events)) {
        setEvents(data.events);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchEvents();
    }, 3000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const handleClear = async () => {
    try {
      await fetch('/api/telegram/clear-events', { method: 'POST' });
      setEvents([]);
    } catch (e) {
      console.error(e);
    }
  };

  const copyJson = (id: string, data: unknown) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredEvents = events.filter((ev) => {
    if (filter === 'incoming') return ev.type === 'incoming_message';
    if (filter === 'callback') return ev.type === 'callback_query';
    if (filter === 'reply') return ev.type === 'bot_reply';
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-sky-400" />
            <span>Журнал событий и Webhook Inspector</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Прямой поток входящих сообщений, нажатий кнопок и системных ответов бота.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded transition-colors ${
                filter === 'all' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400 hover:text-white'
              }`}
            >
              Все ({events.length})
            </button>
            <button
              onClick={() => setFilter('incoming')}
              className={`px-2.5 py-1 rounded transition-colors ${
                filter === 'incoming' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400 hover:text-white'
              }`}
            >
              Входящие
            </button>
            <button
              onClick={() => setFilter('callback')}
              className={`px-2.5 py-1 rounded transition-colors ${
                filter === 'callback' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400 hover:text-white'
              }`}
            >
              Кнопки
            </button>
          </div>

          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors flex items-center gap-1.5 ${
              autoRefresh
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-medium'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <span>Авто-обновление</span>
          </button>

          <button
            onClick={fetchEvents}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-lg transition-colors"
            title="Обновить вручную"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleClear}
            className="p-2 text-rose-400 hover:text-rose-300 bg-slate-900 border border-slate-800 rounded-lg transition-colors"
            title="Очистить журнал"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 text-xs space-y-2">
          <Activity className="w-8 h-8 mx-auto text-slate-600 mb-2" />
          <p className="font-medium text-slate-400">Событий пока нет</p>
          <p>
            Напишите сообщение в Симуляторе или подключите Webhook от реального бота, чтобы видеть входящие события.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredEvents.map((ev) => (
            <div
              key={ev.id}
              className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {ev.type === 'incoming_message' && (
                    <span className="p-1 rounded bg-sky-500/10 text-sky-400 flex items-center gap-1">
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      <span className="font-semibold text-[11px]">Входящее</span>
                    </span>
                  )}
                  {ev.type === 'callback_query' && (
                    <span className="p-1 rounded bg-indigo-500/10 text-indigo-400 flex items-center gap-1">
                      <MousePointerClick className="w-3.5 h-3.5" />
                      <span className="font-semibold text-[11px]">Кнопка</span>
                    </span>
                  )}
                  {ev.type === 'bot_reply' && (
                    <span className="p-1 rounded bg-emerald-500/10 text-emerald-400 flex items-center gap-1">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span className="font-semibold text-[11px]">Ответ бота</span>
                    </span>
                  )}
                  {ev.type === 'system_alert' && (
                    <span className="p-1 rounded bg-amber-500/10 text-amber-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span className="font-semibold text-[11px]">Система</span>
                    </span>
                  )}

                  {ev.fromUsername && (
                    <span className="text-slate-300 font-mono text-[11px]">
                      @{ev.fromUsername}
                    </span>
                  )}
                  {ev.chatId && (
                    <span className="text-slate-500 text-[11px]">
                      chat_id: {ev.chatId}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-slate-500 tabular-nums text-[11px]">
                  <span>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                  {Boolean(ev.data) && (
                    <button
                      onClick={() => copyJson(ev.id, ev.data)}
                      className="p-1 text-slate-400 hover:text-white rounded"
                      title="Скопировать JSON"
                    >
                      {copiedId === ev.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {ev.text && (
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-slate-200 text-xs whitespace-pre-wrap break-words border border-slate-800/80">
                  {ev.text}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
