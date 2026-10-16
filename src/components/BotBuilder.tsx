import React, { useState } from 'react';
import { BotConfig, BotCommand, InlineButton, ReplyButton } from '../types/bot';
import {
  Plus,
  Trash2,
  Sparkles,
  Layers,
  Code,
  MessageSquare,
  Settings,
  ChevronDown,
  ChevronUp,
  Link,
  Keyboard,
  Info,
} from 'lucide-react';

interface BotBuilderProps {
  bot: BotConfig;
  setBot: React.Dispatch<React.SetStateAction<BotConfig>>;
}

export const BotBuilder: React.FC<BotBuilderProps> = ({ bot, setBot }) => {
  const [activeSection, setActiveSection] = useState<'commands' | 'identity' | 'ai'>('commands');
  const [editingCmdId, setEditingCmdId] = useState<string | null>(bot.commands[0]?.id || null);

  // Sync bot config with backend whenever changes are made
  const updateBot = (updater: (prev: BotConfig) => BotConfig) => {
    setBot((prev) => {
      const next = updater(prev);
      // Sync to server silently
      fetch('/api/telegram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => {});
      return next;
    });
  };

  const handleAddCommand = () => {
    const newCmd: BotCommand = {
      id: `cmd-${Date.now()}`,
      command: `/cmd_${bot.commands.length + 1}`,
      description: 'Новая команда бота',
      replyText: 'Ответ на новую команду бота. Используйте HTML-теги для форматирования.',
      keyboardType: 'none',
      inlineButtons: [],
      replyButtons: [],
    };
    updateBot((prev) => ({
      ...prev,
      commands: [...prev.commands, newCmd],
    }));
    setEditingCmdId(newCmd.id);
  };

  const handleDeleteCommand = (id: string) => {
    if (bot.commands.length <= 1) {
      alert('У бота должна оставаться хотя бы одна команда (/start).');
      return;
    }
    updateBot((prev) => ({
      ...prev,
      commands: prev.commands.filter((c) => c.id !== id),
    }));
    if (editingCmdId === id) {
      setEditingCmdId(bot.commands.find((c) => c.id !== id)?.id || null);
    }
  };

  const handleUpdateCurrentCommand = (patch: Partial<BotCommand>) => {
    if (!editingCmdId) return;
    updateBot((prev) => ({
      ...prev,
      commands: prev.commands.map((c) => (c.id === editingCmdId ? { ...c, ...patch } : c)),
    }));
  };

  // Button management helpers for the currently edited command
  const currentCmd = bot.commands.find((c) => c.id === editingCmdId);

  const addInlineRow = () => {
    if (!currentCmd) return;
    const currentRows = currentCmd.inlineButtons || [];
    const newRow: InlineButton[] = [{ text: 'Кнопка', callback_data: `btn_${Date.now()}` }];
    handleUpdateCurrentCommand({
      inlineButtons: [...currentRows, newRow],
    });
  };

  const addInlineButtonToRow = (rowIndex: number) => {
    if (!currentCmd || !currentCmd.inlineButtons) return;
    const rows = [...currentCmd.inlineButtons];
    rows[rowIndex] = [...rows[rowIndex], { text: 'Кнопка', callback_data: `btn_${Date.now()}` }];
    handleUpdateCurrentCommand({ inlineButtons: rows });
  };

  const updateInlineButton = (rowIndex: number, btnIndex: number, patch: Partial<InlineButton>) => {
    if (!currentCmd || !currentCmd.inlineButtons) return;
    const rows = [...currentCmd.inlineButtons];
    rows[rowIndex][btnIndex] = { ...rows[rowIndex][btnIndex], ...patch };
    handleUpdateCurrentCommand({ inlineButtons: rows });
  };

  const deleteInlineButton = (rowIndex: number, btnIndex: number) => {
    if (!currentCmd || !currentCmd.inlineButtons) return;
    const rows = [...currentCmd.inlineButtons];
    rows[rowIndex].splice(btnIndex, 1);
    if (rows[rowIndex].length === 0) {
      rows.splice(rowIndex, 1);
    }
    handleUpdateCurrentCommand({ inlineButtons: rows });
  };

  // Reply keyboard management
  const addReplyRow = () => {
    if (!currentCmd) return;
    const currentRows = currentCmd.replyButtons || [];
    const newRow: ReplyButton[] = [{ text: 'Пункт меню' }];
    handleUpdateCurrentCommand({
      replyButtons: [...currentRows, newRow],
    });
  };

  const updateReplyButton = (rowIndex: number, btnIndex: number, text: string) => {
    if (!currentCmd || !currentCmd.replyButtons) return;
    const rows = [...currentCmd.replyButtons];
    rows[rowIndex][btnIndex] = { text };
    handleUpdateCurrentCommand({ replyButtons: rows });
  };

  const deleteReplyButton = (rowIndex: number, btnIndex: number) => {
    if (!currentCmd || !currentCmd.replyButtons) return;
    const rows = [...currentCmd.replyButtons];
    rows[rowIndex].splice(btnIndex, 1);
    if (rows[rowIndex].length === 0) {
      rows.splice(rowIndex, 1);
    }
    handleUpdateCurrentCommand({ replyButtons: rows });
  };

  const setAiPersonaPreset = (personaText: string) => {
    updateBot((prev) => ({
      ...prev,
      aiPersona: personaText,
      aiEnabled: true,
    }));
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSection('commands')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${
              activeSection === 'commands'
                ? 'bg-sky-500 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Команды и логика</span>
          </button>

          <button
            onClick={() => setActiveSection('ai')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${
              activeSection === 'ai'
                ? 'bg-sky-500 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Интеллект Gemini AI</span>
          </button>

          <button
            onClick={() => setActiveSection('identity')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${
              activeSection === 'identity'
                ? 'bg-sky-500 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Профиль бота</span>
          </button>
        </div>

        <div className="text-xs text-slate-400">
          Активно команд: <span className="text-white font-mono">{bot.commands.length}</span>
        </div>
      </div>

      {/* SECTION 1: COMMANDS & BOT FLOW BUILDER */}
      {activeSection === 'commands' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Commands list */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Список команд
              </h3>
              <button
                onClick={handleAddCommand}
                className="px-2.5 py-1 text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30 rounded-lg hover:bg-sky-500/20 transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить команду</span>
              </button>
            </div>

            <div className="space-y-2">
              {bot.commands.map((cmd) => (
                <div
                  key={cmd.id}
                  onClick={() => setEditingCmdId(cmd.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    cmd.id === editingCmdId
                      ? 'bg-slate-900 border-sky-500 shadow-md shadow-sky-500/5'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs font-bold text-sky-400">
                      {cmd.command}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {cmd.isAiHandler && (
                        <span className="text-[10px] text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded font-medium">
                          AI
                        </span>
                      )}
                      {cmd.keyboardType === 'inline' && (
                        <span className="text-[10px] text-indigo-400 bg-indigo-400/10 px-1.5 py-0.5 rounded font-medium">
                          Inline
                        </span>
                      )}
                      {cmd.keyboardType === 'reply' && (
                        <span className="text-[10px] text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded font-medium">
                          Reply
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1">{cmd.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Command Editor */}
          {currentCmd ? (
            <div className="lg:col-span-8 p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <span>Редактирование</span>
                    <code className="text-sky-400 bg-slate-800 px-2 py-0.5 rounded text-xs">
                      {currentCmd.command}
                    </code>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Настройте триггер, ответное сообщение и интерактивные кнопки.
                  </p>
                </div>

                <button
                  onClick={() => handleDeleteCommand(currentCmd.id)}
                  title="Удалить команду"
                  className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Command Trigger & Description */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Команда в Telegram
                  </label>
                  <input
                    type="text"
                    value={currentCmd.command}
                    onChange={(e) =>
                      handleUpdateCurrentCommand({
                        command: e.target.value.startsWith('/')
                          ? e.target.value
                          : `/${e.target.value}`,
                      })
                    }
                    placeholder="/my_command"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-sky-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Должна начинаться со слэша <code>/</code></p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Краткое описание (для меню подсказок)
                  </label>
                  <input
                    type="text"
                    value={currentCmd.description}
                    onChange={(e) => handleUpdateCurrentCommand({ description: e.target.value })}
                    placeholder="Например: Показать меню доставки"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              {/* AI vs Static Response Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white">
                      Генерировать ответ через Gemini AI
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Динамический ответ нейросети вместо фиксированного шаблона
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!currentCmd.isAiHandler}
                    onChange={(e) =>
                      handleUpdateCurrentCommand({ isAiHandler: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500"></div>
                </label>
              </div>

              {/* AI Prompt override if active */}
              {currentCmd.isAiHandler && (
                <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-2">
                  <label className="block text-xs font-medium text-amber-300">
                    Инструкция для Gemini при вызове этой команды:
                  </label>
                  <textarea
                    rows={2}
                    value={currentCmd.aiPrompt || ''}
                    onChange={(e) => handleUpdateCurrentCommand({ aiPrompt: e.target.value })}
                    placeholder="Например: Ответь как эксперт-сомелье, посоветуй вино к заказанному блюду..."
                    className="w-full px-3 py-2 bg-slate-950 border border-amber-500/30 rounded-lg text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}

              {/* Message Content (HTML formatted) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Текст сообщения {currentCmd.isAiHandler && '(базовый / резервный)'}
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Поддерживает теги: &lt;b&gt;, &lt;i&gt;, &lt;code&gt;
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={currentCmd.replyText}
                  onChange={(e) => handleUpdateCurrentCommand({ replyText: e.target.value })}
                  placeholder="Привет! Рад вас видеть в нашем боте."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              {/* Keyboards Selector */}
              <div className="space-y-4 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Кнопки в Telegram
                  </h4>

                  <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800 text-xs">
                    <button
                      onClick={() => handleUpdateCurrentCommand({ keyboardType: 'none' })}
                      className={`px-2.5 py-1 rounded transition-colors ${
                        currentCmd.keyboardType === 'none'
                          ? 'bg-slate-800 text-white font-medium'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Без кнопок
                    </button>
                    <button
                      onClick={() => handleUpdateCurrentCommand({ keyboardType: 'inline' })}
                      className={`px-2.5 py-1 rounded transition-colors ${
                        currentCmd.keyboardType === 'inline'
                          ? 'bg-slate-800 text-white font-medium'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Инлайн-кнопки
                    </button>
                    <button
                      onClick={() => handleUpdateCurrentCommand({ keyboardType: 'reply' })}
                      className={`px-2.5 py-1 rounded transition-colors ${
                        currentCmd.keyboardType === 'reply'
                          ? 'bg-slate-800 text-white font-medium'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Нижняя клавиатура
                    </button>
                  </div>
                </div>

                {/* Inline Keyboard Builder */}
                {currentCmd.keyboardType === 'inline' && (
                  <div className="space-y-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Инлайн-кнопки прикрепляются прямо под сообщением.
                      </span>
                      <button
                        onClick={addInlineRow}
                        className="px-2.5 py-1 text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20 rounded-md hover:bg-sky-500/20 transition-colors flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Добавить ряд кнопок</span>
                      </button>
                    </div>

                    {(!currentCmd.inlineButtons || currentCmd.inlineButtons.length === 0) && (
                      <div className="text-center py-6 border border-dashed border-slate-800 rounded-lg text-xs text-slate-500">
                        Кнопок еще нет. Нажмите «Добавить ряд кнопок».
                      </div>
                    )}

                    {currentCmd.inlineButtons?.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Ряд #{rIdx + 1} ({row.length} шт.)</span>
                          <button
                            onClick={() => addInlineButtonToRow(rIdx)}
                            className="text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>+ Кнопка в этот ряд</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          {row.map((btn, bIdx) => (
                            <div
                              key={bIdx}
                              className="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800/80"
                            >
                              <div className="flex-1">
                                <input
                                  type="text"
                                  value={btn.text}
                                  onChange={(e) =>
                                    updateInlineButton(rIdx, bIdx, { text: e.target.value })
                                  }
                                  placeholder="Текст на кнопке"
                                  className="w-full px-2 py-1 bg-transparent text-xs text-white focus:outline-none"
                                />
                              </div>

                              <div className="w-36">
                                <input
                                  type="text"
                                  value={btn.callback_data || ''}
                                  onChange={(e) =>
                                    updateInlineButton(rIdx, bIdx, { callback_data: e.target.value })
                                  }
                                  placeholder="callback_data"
                                  className="w-full px-2 py-1 bg-slate-900 border border-slate-800 rounded text-[11px] font-mono text-sky-300 focus:outline-none"
                                />
                              </div>

                              <div className="w-36">
                                <input
                                  type="text"
                                  value={btn.url || ''}
                                  onChange={(e) =>
                                    updateInlineButton(rIdx, bIdx, { url: e.target.value })
                                  }
                                  placeholder="URL (опционально)"
                                  className="w-full px-2 py-1 bg-slate-900 border border-slate-800 rounded text-[11px] text-slate-400 focus:outline-none"
                                />
                              </div>

                              <button
                                onClick={() => deleteInlineButton(rIdx, bIdx)}
                                className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply Keyboard Builder */}
                {currentCmd.keyboardType === 'reply' && (
                  <div className="space-y-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Нижняя клавиатура заменяет стандартную клавиатуру смартфона.
                      </span>
                      <button
                        onClick={addReplyRow}
                        className="px-2.5 py-1 text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md hover:bg-emerald-500/20 transition-colors flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Добавить ряд кнопок</span>
                      </button>
                    </div>

                    {currentCmd.replyButtons?.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Ряд #{rIdx + 1}</span>
                        </div>

                        <div className="grid grid-flow-col gap-2 auto-cols-fr">
                          {row.map((btn, bIdx) => (
                            <div
                              key={bIdx}
                              className="flex items-center gap-1 bg-slate-950 p-2 rounded-lg border border-slate-800"
                            >
                              <input
                                type="text"
                                value={btn.text}
                                onChange={(e) => updateReplyButton(rIdx, bIdx, e.target.value)}
                                placeholder="Текст кнопки"
                                className="w-full px-2 py-0.5 bg-transparent text-xs text-white focus:outline-none"
                              />
                              <button
                                onClick={() => deleteReplyButton(rIdx, bIdx)}
                                className="p-1 text-slate-500 hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="lg:col-span-8 p-12 text-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-sm">
              Выберите команду из списка слева или добавьте новую.
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: GEMINI AI INTELLIGENCE */}
      {activeSection === 'ai' && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  Интеграция Google Gemini 3.8 Flash
                </h3>
                <p className="text-xs text-slate-400">
                  Позволяет боту свободно общаться с пользователями, понимать контекст и отвечать на любые вопросы.
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={bot.aiEnabled}
                onChange={(e) => updateBot((prev) => ({ ...prev, aiEnabled: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500"></div>
            </label>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                Характер и системная инструкция бота (System Persona)
              </label>
              <textarea
                rows={5}
                value={bot.aiPersona}
                onChange={(e) => updateBot((prev) => ({ ...prev, aiPersona: e.target.value }))}
                placeholder="Опишите, как бот должен себя вести, каким тоном отвечать, какие правила соблюдать..."
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-sky-500 leading-relaxed font-mono"
              />
            </div>

            <div>
              <h4 className="text-xs font-medium text-slate-400 mb-2">
                Готовые шаблоны ролей:
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <button
                  onClick={() =>
                    setAiPersonaPreset(
                      'Ты вежливый, заботливый менеджер клиентской поддержки. Отвечай коротко и четко, форматируй ключевые моменты жирным шрифтом, проявляй максимальное внимание к проблемам клиента.'
                    )
                  }
                  className="p-3 text-left rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <div className="text-xs font-semibold text-white mb-0.5">
                    🛎️ Заботливая поддержка
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Вежливый тон, эмпатия, четкие списки инструкций.
                  </div>
                </button>

                <button
                  onClick={() =>
                    setAiPersonaPreset(
                      'Ты опытный техлид и Senior разработчик. Помогай пользователям с кодом, алгоритмами, архитектурой и дебагом. Приводи чистые примеры кода и предупреждай о потенциальных багах.'
                    )
                  }
                  className="p-3 text-left rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <div className="text-xs font-semibold text-white mb-0.5">
                    💻 Senior Программист
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Экспертный анализ кода, архитектура, примеры.
                  </div>
                </button>

                <button
                  onClick={() =>
                    setAiPersonaPreset(
                      'Ты активный консультант по продажам. Помогай выбирать товары, сравнивать выгоду, предлагай сопутствующие аксессуары и мягко подводи к оформлению покупки.'
                    )
                  }
                  className="p-3 text-left rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <div className="text-xs font-semibold text-white mb-0.5">
                    🛍️ Менеджер продаж
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Консультации, допродажи, рекомендации моделей.
                  </div>
                </button>

                <button
                  onClick={() =>
                    setAiPersonaPreset(
                      'Ты остроумный, жизнерадостный бот с отличным чувством юмора. Развлекай собеседника, делись интересными фактами, используй уместные метафоры и позитив.'
                    )
                  }
                  className="p-3 text-left rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors"
                >
                  <div className="text-xs font-semibold text-white mb-0.5">
                    ✨ Остроумный собеседник
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Юмор, эрудиция, увлекательные диалоги.
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: BOT PROFILE IDENTITY */}
      {activeSection === 'identity' && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h3 className="text-base font-semibold text-white">Профиль бота в Telegram</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Эти данные отображаются в карточке контакта бота и описании в Telegram.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Имя бота (First Name)
              </label>
              <input
                type="text"
                value={bot.name}
                onChange={(e) => updateBot((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Mario Pizza Bot"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Юзернейм в Telegram (@username)
              </label>
              <input
                type="text"
                value={bot.username}
                onChange={(e) => updateBot((prev) => ({ ...prev, username: e.target.value }))}
                placeholder="mario_pizza_bot"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm font-mono text-white focus:outline-none focus:border-sky-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">Должен оканчиваться на «bot»</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Описание бота (Отображается на стартовом экране до нажатия /start)
            </label>
            <textarea
              rows={3}
              value={bot.description}
              onChange={(e) => updateBot((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Кратко расскажите, какую пользу приносит ваш бот..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Раздел «О себе» (About)
            </label>
            <input
              type="text"
              value={bot.about}
              onChange={(e) => updateBot((prev) => ({ ...prev, about: e.target.value }))}
              placeholder="Создан для автоматизации заказов..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>
      )}
    </div>
  );
};
