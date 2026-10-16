import React, { useState } from 'react';
import { ClientProfile, STOBooking } from '../types/sto';
import {
  User,
  Car,
  Key,
  Clock,
  Phone,
  Calendar,
  X,
  Plus,
  ShieldCheck,
  CheckCircle2,
  FileText,
} from 'lucide-react';

interface ClientProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: ClientProfile | null;
  history: STOBooking[];
  onLoginPhone: (phone: string, name?: string) => Promise<void>;
}

export const ClientProfileModal: React.FC<ClientProfileModalProps> = ({
  isOpen,
  onClose,
  client,
  history,
  onLoginPhone,
}) => {
  const [phoneInput, setPhoneInput] = useState(client?.phone || '+380934712010');
  const [nameInput, setNameInput] = useState(client?.name || '');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogin = async () => {
    if (!phoneInput.trim()) {
      setLoginError('Введіть номер телефону');
      return;
    }
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      await onLoginPhone(phoneInput, nameInput);
    } catch (e: any) {
      setLoginError(e.message || 'Помилка авторизації');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative space-y-5 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Кабінет клієнта V8 service</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-mono border border-emerald-500/20 font-semibold">
                  Авторизовано
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                База даних клієнта, гараж авто з VIN-кодами та повна історія ремонтів.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content scrollable */}
        <div className="overflow-y-auto space-y-4 pr-1 flex-1">
          {/* Client Profile Card */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] text-slate-500 font-medium">Власник / Клієнт:</span>
                <h4 className="text-base font-bold text-white">
                  {client?.name || 'Клієнт V8 service'}
                </h4>
              </div>

              <div className="flex items-center gap-2 font-mono text-xs text-sky-400 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{client?.phone || phoneInput}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-500 text-[11px]">Кількість візитів:</span>
                <p className="font-mono font-bold text-white">{client?.visitsCount || history.length} раз</p>
              </div>
              <div>
                <span className="text-slate-500 text-[11px]">Сума обслуговування:</span>
                <p className="font-mono font-bold text-emerald-400">{client?.totalSpent || '1 800 ₴'}</p>
              </div>
              <div>
                <span className="text-slate-500 text-[11px]">Знижка постійного клієнта:</span>
                <p className="font-mono font-bold text-sky-400">5% на роботи</p>
              </div>
            </div>
          </div>

          {/* Garage / Registered Cars */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Car className="w-4 h-4 text-sky-400" />
              <span>Автомобілі в гаражі клієнта (з VIN-кодами)</span>
            </h4>

            {(!client?.cars || client.cars.length === 0) ? (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                Автомобіль додається автоматично під час першого запису через бота.
              </div>
            ) : (
              client.cars.map((car, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">
                        {car.brand} {car.model}
                      </span>
                      {car.year && (
                        <span className="text-[11px] text-slate-400">({car.year} р.)</span>
                      )}
                      {car.plate && (
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-slate-900 border border-slate-700 text-slate-200">
                          {car.plate}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                      <Key className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>VIN: <b className="text-amber-300">{car.vin || 'Не вказано (фото у майстра)'}</b></span>
                    </div>
                  </div>

                  <span className="px-2 py-1 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[11px] shrink-0 font-medium self-start sm:self-center">
                    Перевірено на СТО
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Service & Repair History */}
          <div className="space-y-2.5 pt-1">
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span>Історія ремонтів та обслуговування ({history.length} записів)</span>
            </h4>

            {history.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-500">
                Історія замовлень порожня. Створіть перший запис у боті!
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((order) => (
                  <div
                    key={order.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sky-400">
                          {order.bookingNumber}
                        </span>
                        <span className="text-white font-medium">
                          {order.carBrand} {order.carModel}
                        </span>
                      </div>
                      <span className="text-slate-400 tabular-nums text-[11px]">
                        {order.preferredDate}, {order.preferredTimeSlot}
                      </span>
                    </div>

                    <div className="text-slate-300 leading-relaxed">
                      <b>Виконані роботи:</b> {order.selectedServices.join(', ')}
                    </div>

                    {order.masterNotes && (
                      <div className="p-2 rounded-lg bg-slate-900 border border-slate-800/80 text-[11px] text-slate-400">
                        💬 <b>Коментар майстра:</b> {order.masterNotes}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-900">
                      <span className="text-slate-400">
                        Бокс: <b className="text-slate-300">{order.assignedBox || 'Приймальна зона'}</b>
                      </span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {order.totalEstimatedCost || 'За узгодженням'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Switch client by phone */}
        <div className="pt-2 border-t border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="+380..."
              className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-sky-500"
            />
            <button
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-medium transition-colors shrink-0"
            >
              {isLoggingIn ? 'Завантаження...' : 'Змінити телефон / Увійти'}
            </button>
          </div>
          {loginError && <p className="text-[11px] text-rose-400 mt-1">{loginError}</p>}
        </div>
      </div>
    </div>
  );
};
