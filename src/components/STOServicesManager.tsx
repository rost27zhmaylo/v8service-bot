import React, { useState } from 'react';
import { STOServiceItem } from '../types/sto';
import { DEFAULT_STO_SERVICES } from '../data/stoServices';
import { Plus, Trash2, Edit2, Check, Clock, Wrench } from 'lucide-react';

export const STOServicesManager: React.FC = () => {
  const [services, setServices] = useState<STOServiceItem[]>(() => {
    const saved = localStorage.getItem('sto_custom_services');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return DEFAULT_STO_SERVICES;
  });

  const [isAdding, setIsAdding] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');
  const [newServiceDuration, setNewServiceDuration] = useState('45');
  const [newServiceCategory, setNewServiceCategory] = useState<'maintenance' | 'brakes' | 'suspension' | 'diagnostics' | 'climate' | 'tires'>('maintenance');
  const [newServiceDesc, setNewServiceDesc] = useState('');

  const saveServices = (list: STOServiceItem[]) => {
    setServices(list);
    localStorage.setItem('sto_custom_services', JSON.stringify(list));
  };

  const handleAdd = () => {
    if (!newServiceName.trim()) return;

    const categoryLabels: Record<string, string> = {
      maintenance: 'Техническое обслуживание',
      brakes: 'Тормозная система',
      suspension: 'Ходовая часть',
      diagnostics: 'Диагностика и электрика',
      climate: 'Климатическая система',
      tires: 'Шиномонтаж',
    };

    const item: STOServiceItem = {
      id: `svc_${Date.now()}`,
      name: newServiceName.trim(),
      category: newServiceCategory,
      categoryLabel: categoryLabels[newServiceCategory] || 'Автоуслуга',
      priceEstimate: newServicePrice.trim() || 'По согласованию',
      durationMinutes: Number(newServiceDuration) || 45,
      description: newServiceDesc.trim() || 'Профессиональный ремонт и обслуживание.',
      icon: '🔧',
    };

    saveServices([...services, item]);
    setIsAdding(false);
    setNewServiceName('');
    setNewServicePrice('');
    setNewServiceDesc('');
  };

  const handleDelete = (id: string) => {
    saveServices(services.filter((s) => s.id !== id));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-sky-400" />
            <span>Каталог услуг и прейскурант СТО</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Услуги и цены, которые видит клиент при оформлении записи через Telegram-бота.
          </p>
        </div>

        <button
          onClick={() => setIsAdding(true)}
          className="px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 shadow-sm shadow-sky-500/20"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Добавить услугу</span>
        </button>
      </div>

      {isAdding && (
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white">Новая позиция прейскуранта</h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Название услуги</label>
              <input
                type="text"
                value={newServiceName}
                onChange={(e) => setNewServiceName(e.target.value)}
                placeholder="Например: Замена ремня ГРМ"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Ориентировочная цена</label>
              <input
                type="text"
                value={newServicePrice}
                onChange={(e) => setNewServicePrice(e.target.value)}
                placeholder="Например: от 3 500 ₽"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Время работ (минут)</label>
              <input
                type="number"
                value={newServiceDuration}
                onChange={(e) => setNewServiceDuration(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Категория</label>
            <select
              value={newServiceCategory}
              onChange={(e: any) => setNewServiceCategory(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="maintenance">Техническое обслуживание (ТО)</option>
              <option value="brakes">Тормозная система</option>
              <option value="suspension">Ходовая часть и подвеска</option>
              <option value="diagnostics">Компьютерная диагностика</option>
              <option value="climate">Кондиционер и отопление</option>
              <option value="tires">Шиномонтаж и балансировка</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Краткое описание работ</label>
            <input
              type="text"
              value={newServiceDesc}
              onChange={(e) => setNewServiceDesc(e.target.value)}
              placeholder="Что входит в услугу..."
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={handleAdd}
              className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white rounded-lg text-xs font-semibold"
            >
              Сохранить услугу
            </button>
            <button
              onClick={() => setIsAdding(false)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs"
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {services.map((s) => (
          <div
            key={s.id}
            className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 hover:border-slate-700 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">{s.icon}</span>
                <div>
                  <h4 className="font-semibold text-sm text-white">{s.name}</h4>
                  <span className="text-[11px] text-slate-400">
                    {s.categoryLabel}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="font-mono font-bold text-sky-400 text-sm">
                  {s.priceEstimate}
                </span>
                <div className="text-[10px] text-slate-500 flex items-center justify-end gap-1 mt-0.5">
                  <Clock className="w-3 h-3" />
                  <span>~{s.durationMinutes} мин</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {s.description}
            </p>

            <div className="flex justify-end pt-1">
              <button
                onClick={() => handleDelete(s.id)}
                className="text-slate-500 hover:text-rose-400 p-1 transition-colors"
                title="Удалить услугу"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
