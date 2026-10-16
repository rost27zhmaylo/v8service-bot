import React, { useState, useEffect } from 'react';
import { STOBooking, BookingStatus } from '../types/sto';
import {
  Wrench,
  Search,
  CheckCircle2,
  Clock,
  Car,
  Phone,
  RefreshCw,
  Plus,
  AlertCircle,
  Check,
  User,
  Calendar,
} from 'lucide-react';

export const STODashboard: React.FC = () => {
  const [bookings, setBookings] = useState<STOBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedBooking, setSelectedBooking] = useState<STOBooking | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/sto/bookings');
      const data = await res.json();
      if (Array.isArray(data.bookings)) {
        setBookings(data.bookings);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
    const interval = setInterval(fetchBookings, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleUpdateStatus = async (
    bookingId: string,
    action: string,
    assignedBox?: string,
    notes?: string
  ) => {
    try {
      const res = await fetch('/api/sto/master/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId,
          action,
          assignedBox,
          notes: notes || noteInput,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        fetchBookings();
        if (selectedBooking && selectedBooking.id === bookingId) {
          setSelectedBooking(data.booking);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const statusBadges: Record<BookingStatus, { label: string; class: string }> = {
    new: { label: 'Новая заявка', class: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    confirmed: { label: 'Подтверждена', class: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
    in_progress: { label: 'В работе (Бокс)', class: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
    waiting_parts: { label: 'Ждет запчасти', class: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
    ready: { label: 'Готов к выдаче', class: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
    completed: { label: 'Выдан и оплачен', class: 'bg-slate-800 text-slate-300 border-slate-700' },
    cancelled: { label: 'Отменен', class: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
  };

  const filtered = bookings.filter((b) => {
    if (filterStatus !== 'all' && b.status !== filterStatus) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      const match =
        b.bookingNumber.toLowerCase().includes(s) ||
        b.clientName.toLowerCase().includes(s) ||
        b.carBrand.toLowerCase().includes(s) ||
        b.carModel.toLowerCase().includes(s) ||
        b.clientPhone.toLowerCase().includes(s);
      if (!match) return false;
    }
    return true;
  });

  // KPI metrics
  const activeCount = bookings.filter((b) => b.status === 'in_progress').length;
  const readyCount = bookings.filter((b) => b.status === 'ready').length;
  const newCount = bookings.filter((b) => b.status === 'new').length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Metric Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Новые заявки</span>
          <div className="text-2xl font-bold font-mono text-amber-400 tabular-nums">
            {newCount}
          </div>
          <span className="text-[11px] text-slate-500">Ожидают звонка мастера</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">На подъемниках</span>
          <div className="text-2xl font-bold font-mono text-indigo-400 tabular-nums">
            {activeCount}
          </div>
          <span className="text-[11px] text-slate-500">Автомобилей в работе</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Готовы к выдаче</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
            {readyCount}
          </div>
          <span className="text-[11px] text-slate-500">Клиенты уведомлены</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Всего записей</span>
          <div className="text-2xl font-bold font-mono text-white tabular-nums">
            {bookings.length}
          </div>
          <span className="text-[11px] text-slate-500">В базе автосервиса</span>
        </div>
      </div>

      {/* Control bar: search, filters, refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по авто, имени или телефону..."
            className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500 placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Все ({bookings.length})
            </button>
            <button
              onClick={() => setFilterStatus('new')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'new' ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Новые
            </button>
            <button
              onClick={() => setFilterStatus('in_progress')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'in_progress' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              В работе
            </button>
            <button
              onClick={() => setFilterStatus('ready')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'ready' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Готовы
            </button>
          </div>

          <button
            onClick={fetchBookings}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl transition-colors"
            title="Обновить список"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">№ Заявки</th>
                <th className="py-3 px-4">Автомобиль</th>
                <th className="py-3 px-4">Клиент / Телефон</th>
                <th className="py-3 px-4">Услуги</th>
                <th className="py-3 px-4">Время визита</th>
                <th className="py-3 px-4">Статус</th>
                <th className="py-3 px-4 text-right">Действия мастера</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-500">
                    Заявок с выбранными параметрами не найдено.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const badge = statusBadges[b.status] || {
                    label: b.status,
                    class: 'bg-slate-800 text-slate-400',
                  };

                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-slate-800/40 transition-colors group"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-sky-400">
                        {b.bookingNumber}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <Car className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {b.carBrand} {b.carModel}
                          </span>
                        </div>
                        {b.carPlate && (
                          <span className="text-[10px] font-mono bg-slate-950 px-1.5 py-0.5 rounded text-slate-400 border border-slate-800 mt-0.5 inline-block">
                            {b.carPlate}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-slate-200 font-medium">{b.clientName}</div>
                        <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <span>{b.clientPhone}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="truncate text-slate-300">
                          {b.selectedServices.join(', ')}
                        </div>
                        {b.totalEstimatedCost && (
                          <div className="text-[11px] text-emerald-400 font-mono mt-0.5">
                            {b.totalEstimatedCost}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 tabular-nums">
                        <div className="text-slate-200 font-medium">{b.preferredDate}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{b.preferredTimeSlot}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badge.class}`}
                        >
                          {badge.label}
                        </span>
                        {b.assignedBox && b.status !== 'completed' && (
                          <div className="text-[10px] text-slate-400 mt-1">
                            {b.assignedBox}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {b.status === 'new' && (
                            <button
                              onClick={() => handleUpdateStatus(b.id, 'confirm')}
                              className="px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-white font-medium rounded-lg text-[11px] transition-colors"
                            >
                              Принять
                            </button>
                          )}

                          {b.status === 'confirmed' && (
                            <button
                              onClick={() =>
                                handleUpdateStatus(b.id, 'progress', 'Бокс #1 (Подъемник)')
                              }
                              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-lg text-[11px] transition-colors"
                            >
                              В бокс
                            </button>
                          )}

                          {b.status === 'in_progress' && (
                            <button
                              onClick={() => handleUpdateStatus(b.id, 'ready')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg text-[11px] transition-colors"
                            >
                              Готово
                            </button>
                          )}

                          {b.status === 'ready' && (
                            <button
                              onClick={() => handleUpdateStatus(b.id, 'complete')}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded-lg text-[11px] transition-colors"
                            >
                              Выдан
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                              setNoteInput(b.masterNotes || '');
                            }}
                            className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors text-[11px]"
                            title="Карточка заявки"
                          >
                            Подробнее
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Booking Details Modal / Side Sheet */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Заказ-наряд {selectedBooking.bookingNumber}</span>
                  <span className="text-xs font-mono text-sky-400">
                    {selectedBooking.carBrand} {selectedBooking.carModel}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Клиент: {selectedBooking.clientName} ({selectedBooking.clientPhone})
                </p>
              </div>
              <button
                onClick={() => setSelectedBooking(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <span className="text-slate-500">Госномер:</span>
                  <p className="font-mono text-white font-semibold">
                    {selectedBooking.carPlate || 'Не указан'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Желаемое время:</span>
                  <p className="text-white font-semibold">
                    {selectedBooking.preferredDate}, {selectedBooking.preferredTimeSlot}
                  </p>
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-medium">Список работ:</span>
                <ul className="list-disc pl-4 space-y-1 mt-1 text-slate-200">
                  {selectedBooking.selectedServices.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Заметка мастера / Согласование с клиентом:
                </label>
                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Например: Обнаружен износ передних колодок, согласовано с клиентом..."
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'confirm', undefined, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-white rounded-lg font-medium text-xs"
                  >
                    Подтвердить
                  </button>
                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'ready', undefined, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium text-xs"
                  >
                    Готово к выдаче
                  </button>
                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'cancel', undefined, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-rose-600/80 hover:bg-rose-500 text-white rounded-lg font-medium text-xs"
                  >
                    Отклонить
                  </button>
                </div>

                <button
                  onClick={() => setSelectedBooking(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Закрыть
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
