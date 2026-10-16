import React, { useState, useEffect } from 'react';
import { ClientProfile, STOBooking } from '../types/sto';
import {
  Users,
  Search,
  Phone,
  Car,
  Key,
  Calendar,
  Clock,
  RefreshCw,
  Plus,
  ShieldCheck,
  FileText,
  UserCheck,
} from 'lucide-react';

export const STOClientsCRM: React.FC = () => {
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [clientHistory, setClientHistory] = useState<STOBooking[]>([]);

  const fetchClients = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/sto/clients');
      const data = await res.json();
      if (Array.isArray(data.clients)) {
        setClients(data.clients);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const viewClientDetails = async (client: ClientProfile) => {
    setSelectedClient(client);
    try {
      const res = await fetch(`/api/sto/client/${encodeURIComponent(client.phone)}`);
      const data = await res.json();
      setClientHistory(data.history || []);
    } catch {
      setClientHistory([]);
    }
  };

  const filtered = clients.filter((c) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    const matchName = c.name.toLowerCase().includes(s);
    const matchPhone = c.phone.toLowerCase().includes(s);
    const matchVin = c.cars.some((car) => (car.vin || '').toLowerCase().includes(s));
    const matchCar = c.cars.some((car) => `${car.brand} ${car.model}`.toLowerCase().includes(s));
    return matchName || matchPhone || matchVin || matchCar;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <span>База клієнтів та автомобілів V8 service</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Збережені автовласники, прив'язані автомобілі з VIN-кодами та повна історія відвідувань СТО.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук за ім'ям, VIN або тел..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <button
            onClick={fetchClients}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl transition-colors"
            title="Оновити базу"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Clients Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Клієнт</th>
                <th className="py-3 px-4">Телефон</th>
                <th className="py-3 px-4">Гараж та VIN-коди</th>
                <th className="py-3 px-4 text-center">Візити на СТО</th>
                <th className="py-3 px-4">Сума обслуговування</th>
                <th className="py-3 px-4 text-right">Історія</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    Клієнтів не знайдено. Нові клієнти зберігаються автоматично після запису через бота!
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-800/40 transition-colors group"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-sky-400" />
                        <span>{c.name}</span>
                      </div>
                      {c.notes && (
                        <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                          {c.notes}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      <div className="flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-500" />
                        <span>{c.phone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        {c.cars.map((car, i) => (
                          <div key={i} className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-white">
                              {car.brand} {car.model}
                            </span>
                            {car.vin && (
                              <span className="text-[10px] font-mono bg-slate-950 text-amber-300 px-1.5 py-0.2 rounded border border-amber-500/20">
                                VIN: {car.vin}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-bold text-white tabular-nums">
                      {c.visitsCount}
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">
                      {c.totalSpent}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => viewClientDetails(c)}
                        className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-white rounded-lg text-xs font-medium transition-colors"
                      >
                        Переглянути
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Client History Details Modal */}
      {selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>{selectedClient.name}</span>
                  <span className="text-xs font-mono text-sky-400">
                    {selectedClient.phone}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Повна картка клієнта та історія ремонтів авто у V8 service
                </p>
              </div>
              <button
                onClick={() => setSelectedClient(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 text-xs flex-1 pr-1">
              {/* Cars with VIN */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <span className="text-slate-400 font-medium uppercase tracking-wider text-[10px]">
                  Автомобілі клієнта:
                </span>
                {selectedClient.cars.map((car, idx) => (
                  <div key={idx} className="flex items-center justify-between text-slate-200">
                    <span className="font-semibold text-white">
                      {car.brand} {car.model} {car.year ? `(${car.year})` : ''}
                    </span>
                    <span className="font-mono text-amber-300 text-[11px]">
                      VIN: {car.vin || 'Не вказано'}
                    </span>
                  </div>
                ))}
              </div>

              {/* Order History */}
              <div className="space-y-2">
                <span className="text-slate-400 font-medium uppercase tracking-wider text-[10px]">
                  Історія замовлень-нарядів:
                </span>
                {clientHistory.length === 0 ? (
                  <div className="text-slate-500 py-3 text-center">
                    Історія замовлень порожня
                  </div>
                ) : (
                  clientHistory.map((order) => (
                    <div
                      key={order.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-sky-400">
                          {order.bookingNumber}
                        </span>
                        <span className="text-slate-400 text-[11px]">
                          {order.preferredDate}, {order.preferredTimeSlot}
                        </span>
                      </div>
                      <p className="text-slate-200">
                        <b>Робіти:</b> {order.selectedServices.join(', ')}
                      </p>
                      {order.masterNotes && (
                        <p className="text-slate-400 text-[11px]">
                          💬 <i>{order.masterNotes}</i>
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end shrink-0">
              <button
                onClick={() => setSelectedClient(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
