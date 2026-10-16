import React from 'react';
import { BOT_TEMPLATES } from '../data/templates';
import { BotConfig, BotTemplate } from '../types/bot';
import {
  X,
  Sparkles,
  Bot,
  Utensils,
  Headphones,
  ShoppingBag,
  ArrowRight,
  Check,
} from 'lucide-react';

interface TemplatePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: BotTemplate) => void;
  activeTemplateId: string;
}

export const TemplatePickerModal: React.FC<TemplatePickerModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
  activeTemplateId,
}) => {
  if (!isOpen) return null;

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Utensils':
        return <Utensils className="w-5 h-5 text-amber-400" />;
      case 'Headphones':
        return <Headphones className="w-5 h-5 text-indigo-400" />;
      case 'ShoppingBag':
        return <ShoppingBag className="w-5 h-5 text-emerald-400" />;
      case 'Sparkles':
        return <Sparkles className="w-5 h-5 text-purple-400" />;
      default:
        return <Bot className="w-5 h-5 text-sky-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 shrink-0">
          <div>
            <h3 className="text-base font-semibold text-white">
              Выберите готовый шаблон Telegram-бота
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Каждый шаблон содержит настроенные команды, интерактивные кнопки и сценарии поведения.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Templates Grid */}
        <div className="overflow-y-auto py-4 space-y-3.5 flex-1 pr-1">
          {BOT_TEMPLATES.map((tmpl) => {
            const isSelected = activeTemplateId === tmpl.id;

            return (
              <div
                key={tmpl.id}
                onClick={() => {
                  onSelectTemplate(tmpl);
                  onClose();
                }}
                className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-sky-500/10 border-sky-500 shadow-md shadow-sky-500/10'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700 hover:bg-slate-950/80'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                      {getIcon(tmpl.iconName)}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm text-white">{tmpl.title}</h4>
                        <span className="text-[11px] text-slate-400">· {tmpl.category}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                        {tmpl.tagline}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                        {tmpl.config.commands.map((cmd) => (
                          <span
                            key={cmd.id}
                            className="px-2 py-0.5 text-[11px] font-mono bg-slate-900 text-sky-300 rounded border border-slate-800"
                          >
                            {cmd.command}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center justify-end">
                    <button
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        isSelected
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Активен</span>
                        </>
                      ) : (
                        <>
                          <span>Выбрать</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
