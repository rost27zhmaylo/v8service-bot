import React, { useState, useRef, useEffect } from 'react';
import { BotConfig, SimulatedMessage, InlineButton, ReplyButton } from '../types/bot';
import {
  Send,
  RotateCcw,
  Bot,
  CheckCheck,
  Slash,
  Sparkles,
  Sun,
  Moon,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';

interface TelegramSimulatorProps {
  bot: BotConfig;
  onUpdateBot?: (updater: (prev: BotConfig) => BotConfig) => void;
}

export const TelegramSimulator: React.FC<TelegramSimulatorProps> = ({ bot }) => {
  const [messages, setMessages] = useState<SimulatedMessage[]>(() => {
    // Initial welcome message from bot
    const startCmd = bot.commands.find((c) => c.command === '/start');
    return [
      {
        id: 'msg-start-initial',
        sender: 'bot',
        text: startCmd
          ? startCmd.replyText
          : `👋 Привет! Я <b>${bot.name}</b> (@${bot.username}). Нажмите <code>/start</code> для начала работы!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        replyMarkup: startCmd
          ? {
              inline_keyboard: startCmd.inlineButtons,
              keyboard: startCmd.replyButtons,
            }
          : undefined,
        status: 'read',
      },
    ];
  });

  const [inputVal, setInputVal] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showCommandsMenu, setShowCommandsMenu] = useState(false);
  const [activeReplyKeyboard, setActiveReplyKeyboard] = useState<ReplyButton[][] | null>(() => {
    const startCmd = bot.commands.find((c) => c.command === '/start');
    return startCmd?.keyboardType === 'reply' && startCmd.replyButtons?.length
      ? startCmd.replyButtons
      : null;
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // When bot config changes (e.g. templates or edits), ensure start message is updated if needed
  const resetChat = () => {
    const startCmd = bot.commands.find((c) => c.command === '/start');
    setMessages([
      {
        id: `msg-${Date.now()}`,
        sender: 'bot',
        text: startCmd
          ? startCmd.replyText
          : `👋 Привет! Я <b>${bot.name}</b> (@${bot.username}). Нажмите <code>/start</code> для начала работы!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        replyMarkup: startCmd
          ? {
              inline_keyboard: startCmd.inlineButtons,
              keyboard: startCmd.replyButtons,
            }
          : undefined,
        status: 'read',
      },
    ]);
    if (startCmd?.keyboardType === 'reply' && startCmd.replyButtons?.length) {
      setActiveReplyKeyboard(startCmd.replyButtons);
    } else {
      setActiveReplyKeyboard(null);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputVal).trim();
    if (!text) return;

    const userMsg: SimulatedMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'read',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputVal('');
    setShowCommandsMenu(false);
    setIsTyping(true);

    // Process bot logic
    setTimeout(async () => {
      await processBotResponse(text);
    }, 400);
  };

  const processBotResponse = async (userText: string) => {
    const trimmed = userText.trim();
    const firstWord = trimmed.split(' ')[0].toLowerCase();

    // 1. Direct command match (e.g. /start, /help)
    const matchedCmd = bot.commands.find(
      (c) => c.command.toLowerCase() === firstWord
    );

    if (matchedCmd) {
      if (matchedCmd.keyboardType === 'reply' && matchedCmd.replyButtons?.length) {
        setActiveReplyKeyboard(matchedCmd.replyButtons);
      }

      if (matchedCmd.isAiHandler) {
        try {
          const res = await fetch('/api/gemini/reply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: userText,
              botName: bot.name,
              botPersona: bot.aiPersona,
              customPrompt: matchedCmd.aiPrompt,
              chatHistory: messages.map((m) => ({
                role: m.sender === 'user' ? 'user' : 'model',
                content: m.text,
              })),
            }),
          });
          const data = await res.json();
          addBotMessage(data.reply || matchedCmd.replyText, {
            inline_keyboard: matchedCmd.inlineButtons,
            keyboard: matchedCmd.replyButtons,
          }, true);
        } catch {
          addBotMessage(matchedCmd.replyText, {
            inline_keyboard: matchedCmd.inlineButtons,
            keyboard: matchedCmd.replyButtons,
          });
        }
      } else {
        addBotMessage(matchedCmd.replyText, {
          inline_keyboard: matchedCmd.inlineButtons,
          keyboard: matchedCmd.replyButtons,
        });
      }
      setIsTyping(false);
      return;
    }

    // 2. If AI is enabled and message is general text
    if (bot.aiEnabled) {
      try {
        const res = await fetch('/api/gemini/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: userText,
            botName: bot.name,
            botPersona: bot.aiPersona,
            chatHistory: messages.slice(-6).map((m) => ({
              role: m.sender === 'user' ? 'user' : 'model',
              content: m.text,
            })),
          }),
        });
        const data = await res.json();
        addBotMessage(data.reply || 'Извините, не удалось сформировать ответ.', undefined, true);
      } catch {
        addBotMessage('🤖 [AI]: Произошла заминка при связи с сервером. Попробуйте еще раз или используйте команды.', undefined, true);
      }
      setIsTyping(false);
      return;
    }

    // 3. Fallback
    addBotMessage(
      `Я не знаю такой команды. Напишите <code>/help</code>, чтобы посмотреть список доступных действий.`,
      undefined
    );
    setIsTyping(false);
  };

  const addBotMessage = (
    text: string,
    replyMarkup?: {
      inline_keyboard?: InlineButton[][];
      keyboard?: ReplyButton[][];
    },
    isAi?: boolean
  ) => {
    const newMsg: SimulatedMessage = {
      id: `bot-${Date.now()}`,
      sender: 'bot',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      replyMarkup,
      isAi,
      status: 'read',
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  // Handle clicking an inline button
  const handleInlineButtonClick = async (btn: InlineButton) => {
    if (btn.url) {
      window.open(btn.url, '_blank');
      return;
    }

    const callbackData = btn.callback_data || btn.text;

    // Show simulated toast or notification
    setIsTyping(true);

    setTimeout(async () => {
      // Check if button corresponds to known template callback actions
      if (callbackData === 'ask_gemini') {
        addBotMessage('💡 <b>Задайте вопрос нейросети:</b> напишите любую тему, вопрос или задачу прямо сюда, и я подробно отвечу!', undefined, true);
      } else if (callbackData === 'code_help') {
        addBotMessage('💻 <b>Консультация разработчика:</b> пришлите фрагмент кода, и я проанализирую его на ошибки и оптимизацию.', undefined, true);
      } else if (callbackData === 'about_bot') {
        addBotMessage(`ℹ️ <b>О боте ${bot.name}:</b>\n\n${bot.description || 'Создан в TeleForge Studio с поддержкой Gemini AI.'}\n\nКоманды: <code>/start</code>, <code>/help</code>`, undefined);
      } else if (callbackData.startsWith('view_menu') || callbackData === 'cat_deals' || callbackData === 'cat_phones') {
        const menuCmd = bot.commands.find((c) => c.command === '/menu' || c.command === '/catalog');
        if (menuCmd) {
          addBotMessage(menuCmd.replyText, { inline_keyboard: menuCmd.inlineButtons });
        } else {
          addBotMessage(`📦 <b>Раздел: ${btn.text}</b>\n\nЗдесь представлены актуальные позиции каталога.`, undefined);
        }
      } else if (callbackData.startsWith('add_') || callbackData.startsWith('answer_')) {
        addBotMessage(`✅ <b>Действие выполнено!</b>\nВы выбрали: <i>${btn.text}</i>.\n(Данные сохранены в сессии пользователя).`, undefined);
      } else if (callbackData === 'checkout' || callbackData === 'create_ticket') {
        addBotMessage(`📝 <b>Оформление заявки:</b>\nПожалуйста, укажите ваш контактный телефон или адрес для подтверждения.`, undefined);
      } else {
        // Generic callback reply
        if (bot.aiEnabled) {
          try {
            const res = await fetch('/api/gemini/reply', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                message: `User pressed inline button: "${btn.text}" (callback: ${callbackData})`,
                botName: bot.name,
                botPersona: bot.aiPersona,
              }),
            });
            const data = await res.json();
            addBotMessage(data.reply, undefined, true);
          } catch {
            addBotMessage(`🔘 Вы нажали кнопку: <b>${btn.text}</b> (<code>${callbackData}</code>)`, undefined);
          }
        } else {
          addBotMessage(`🔘 Вы нажали кнопку: <b>${btn.text}</b> (<code>${callbackData}</code>)`, undefined);
        }
      }
      setIsTyping(false);
    }, 450);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 max-w-6xl mx-auto">
      {/* Simulator Device Frame */}
      <div className="flex-1 flex justify-center">
        <div
          className={`w-full max-w-[440px] h-[780px] rounded-[32px] overflow-hidden border shadow-2xl flex flex-col transition-colors duration-200 ${
            theme === 'dark'
              ? 'bg-[#0e1621] border-slate-700/80 text-white'
              : 'bg-[#f4f4f5] border-slate-300 text-slate-900'
          }`}
        >
          {/* Telegram Top Bar */}
          <div
            className={`px-4 py-3 flex items-center justify-between border-b shrink-0 ${
              theme === 'dark'
                ? 'bg-[#17212b] border-[#0e1621]'
                : 'bg-[#517da2] text-white border-transparent'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-bold text-base shadow-sm shrink-0">
                {bot.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm leading-tight truncate max-w-[170px]">
                    {bot.name}
                  </span>
                  {bot.isVerified && (
                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 bg-sky-400 text-white rounded-full text-[9px] font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <span
                  className={`text-xs ${
                    theme === 'dark' ? 'text-slate-400' : 'text-sky-100'
                  }`}
                >
                  {isTyping ? 'печатает...' : 'бот'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                title="Переключить тему оформления"
                className={`p-1.5 rounded-full transition-colors ${
                  theme === 'dark'
                    ? 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                    : 'text-sky-100 hover:text-white hover:bg-white/10'
                }`}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                onClick={resetChat}
                title="Перезапустить чат (/start)"
                className={`p-1.5 rounded-full transition-colors ${
                  theme === 'dark'
                    ? 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                    : 'text-sky-100 hover:text-white hover:bg-white/10'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Messages Body */}
          <div
            className={`flex-1 overflow-y-auto p-4 space-y-3.5 relative ${
              theme === 'dark' ? 'tg-pattern-bg' : 'tg-pattern-light'
            }`}
          >
            {/* Timestamp date divider */}
            <div className="flex justify-center my-1">
              <span
                className={`text-[11px] px-2.5 py-0.5 rounded-full ${
                  theme === 'dark'
                    ? 'bg-slate-900/60 text-slate-400'
                    : 'bg-black/20 text-white font-medium'
                }`}
              >
                Сегодня
              </span>
            </div>

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm text-sm break-words relative ${
                    msg.sender === 'user'
                      ? theme === 'dark'
                        ? 'bg-[#2b5278] text-white rounded-br-xs'
                        : 'bg-[#eef5cb] text-slate-900 rounded-br-xs'
                      : theme === 'dark'
                      ? 'bg-[#182533] text-white rounded-bl-xs'
                      : 'bg-white text-slate-900 rounded-bl-xs'
                  }`}
                >
                  {/* AI pill indicator if message generated by Gemini */}
                  {msg.isAi && (
                    <div className="flex items-center gap-1 text-[11px] text-sky-400 font-medium mb-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Gemini AI</span>
                    </div>
                  )}

                  {/* Render HTML content safely */}
                  <div
                    className="leading-relaxed whitespace-pre-wrap select-text text-[13.5px]"
                    dangerouslySetInnerHTML={{ __html: msg.text }}
                  />

                  {/* Timestamp & read check */}
                  <div
                    className={`flex items-center justify-end gap-1 mt-1 text-[10px] tabular-nums ${
                      msg.sender === 'user'
                        ? theme === 'dark'
                          ? 'text-sky-200/80'
                          : 'text-slate-500'
                        : theme === 'dark'
                        ? 'text-slate-400'
                        : 'text-slate-400'
                    }`}
                  >
                    <span>{msg.timestamp}</span>
                    {msg.sender === 'user' && (
                      <CheckCheck className="w-3 h-3 text-sky-300" />
                    )}
                  </div>
                </div>

                {/* Inline Keyboard Buttons */}
                {msg.replyMarkup?.inline_keyboard && msg.replyMarkup.inline_keyboard.length > 0 && (
                  <div className="w-[85%] mt-1.5 flex flex-col gap-1">
                    {msg.replyMarkup.inline_keyboard.map((row, rIdx) => (
                      <div key={rIdx} className="grid grid-flow-col gap-1 auto-cols-fr">
                        {row.map((btn, bIdx) => (
                          <button
                            key={bIdx}
                            onClick={() => handleInlineButtonClick(btn)}
                            className={`py-2 px-2.5 rounded-lg text-xs font-medium text-center truncate transition-all active:scale-[0.98] flex items-center justify-center gap-1 shadow-xs ${
                              theme === 'dark'
                                ? 'bg-[#243447]/90 text-sky-300 hover:bg-[#2e4259] active:bg-[#344b64]'
                                : 'bg-white/90 text-sky-700 hover:bg-white active:bg-slate-100 border border-slate-200'
                            }`}
                          >
                            <span className="truncate">{btn.text}</span>
                            {btn.url && <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {isTyping && (
              <div className="flex items-start">
                <div
                  className={`px-3.5 py-2 rounded-2xl rounded-bl-xs flex items-center gap-1.5 ${
                    theme === 'dark' ? 'bg-[#182533]' : 'bg-white'
                  }`}
                >
                  <div className="w-2 h-2 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-2 h-2 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-2 h-2 rounded-full bg-sky-400 animate-bounce" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Reply Keyboard Area (docked below messages like official Telegram) */}
          {activeReplyKeyboard && activeReplyKeyboard.length > 0 && (
            <div
              className={`p-2 border-t flex flex-col gap-1 shrink-0 ${
                theme === 'dark' ? 'bg-[#17212b] border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
                <span>Клавиатура бота</span>
                <button
                  onClick={() => setActiveReplyKeyboard(null)}
                  className="hover:text-slate-200 text-xs"
                >
                  Скрыть
                </button>
              </div>
              {activeReplyKeyboard.map((row, rIdx) => (
                <div key={rIdx} className="grid grid-flow-col gap-1.5 auto-cols-fr">
                  {row.map((btn, bIdx) => (
                    <button
                      key={bIdx}
                      onClick={() => handleSendMessage(btn.text)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium text-center truncate transition-colors ${
                        theme === 'dark'
                          ? 'bg-[#243447] text-white hover:bg-[#2c3f56]'
                          : 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-200 shadow-xs'
                      }`}
                    >
                      {btn.text}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Quick Command Popup Menu */}
          {showCommandsMenu && (
            <div
              className={`border-t max-h-48 overflow-y-auto divide-y shrink-0 ${
                theme === 'dark'
                  ? 'bg-[#17212b] border-slate-800 divide-slate-800'
                  : 'bg-white border-slate-200 divide-slate-100'
              }`}
            >
              <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span>Команды бота</span>
                <button
                  onClick={() => setShowCommandsMenu(false)}
                  className="hover:text-slate-200"
                >
                  ✕
                </button>
              </div>
              {bot.commands.map((cmd) => (
                <button
                  key={cmd.id}
                  onClick={() => {
                    handleSendMessage(cmd.command);
                    setShowCommandsMenu(false);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-start gap-2.5 transition-colors ${
                    theme === 'dark'
                      ? 'hover:bg-slate-800/80'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="font-mono text-xs text-sky-400 font-semibold shrink-0">
                    {cmd.command}
                  </span>
                  <span className="text-xs text-slate-400 truncate">
                    {cmd.description}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Input Box Footer */}
          <div
            className={`p-2.5 flex items-center gap-2 border-t shrink-0 ${
              theme === 'dark'
                ? 'bg-[#17212b] border-[#0e1621]'
                : 'bg-white border-slate-200'
            }`}
          >
            {/* Slash command button */}
            <button
              onClick={() => setShowCommandsMenu(!showCommandsMenu)}
              title="Открыть список команд"
              className={`p-2 rounded-full transition-colors shrink-0 ${
                showCommandsMenu
                  ? 'bg-sky-500 text-white'
                  : theme === 'dark'
                  ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Slash className="w-4 h-4" />
            </button>

            {/* Message input */}
            <input
              ref={inputRef}
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendMessage();
              }}
              placeholder="Написать сообщение..."
              className={`flex-1 bg-transparent text-sm px-2 py-1.5 focus:outline-none placeholder:text-slate-500 ${
                theme === 'dark' ? 'text-white' : 'text-slate-900'
              }`}
            />

            {/* Send button */}
            <button
              onClick={() => handleSendMessage()}
              disabled={!inputVal.trim() && !isTyping}
              className={`p-2 rounded-full transition-all shrink-0 ${
                inputVal.trim()
                  ? 'bg-sky-500 text-white hover:bg-sky-400 active:scale-95'
                  : 'text-slate-500 opacity-40 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Side Info & Testing Tools */}
      <div className="w-full lg:w-80 flex flex-col gap-4">
        {/* Active Bot Card */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-white text-sm">{bot.name}</h3>
              <p className="text-xs text-sky-400 font-mono">@{bot.username}</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed mb-3">
            {bot.description || 'Описание бота еще не заполнено.'}
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-400 border-t border-slate-800 pt-3">
            <span>Команд: <b className="text-white font-mono tabular-nums">{bot.commands.length}</b></span>
            <span aria-hidden="true">·</span>
            <span>AI: <b className={bot.aiEnabled ? 'text-emerald-400' : 'text-slate-400'}>{bot.aiEnabled ? 'Включен' : 'Выключен'}</b></span>
          </div>
        </div>

        {/* Quick Testing Actions */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
          <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2.5">
            Быстрый тест команд
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {bot.commands.map((cmd) => (
              <button
                key={cmd.id}
                onClick={() => handleSendMessage(cmd.command)}
                className="px-2.5 py-1 text-xs font-mono bg-slate-800 hover:bg-slate-700 text-sky-300 rounded-md transition-colors"
              >
                {cmd.command}
              </button>
            ))}
          </div>
        </div>

        {/* Instructions */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 space-y-2">
          <h4 className="font-semibold text-slate-200">Как тестировать:</h4>
          <ul className="space-y-1.5 list-disc pl-4">
            <li>Кликайте по кнопкам меню внутри чата для проверки ответов.</li>
            <li>Нажмите <b>/</b> в поле ввода для вызова списка команд.</li>
            <li>Напишите любой произвольный вопрос — его обработает <b>Gemini 3.8 Flash</b>.</li>
            <li>Кнопка перезапуска в заголовке сбрасывает сессию к <code>/start</code>.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
