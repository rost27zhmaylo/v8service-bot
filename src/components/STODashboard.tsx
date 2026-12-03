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
  Layers,
  CheckSquare,
  FileText,
  DollarSign,
  AlertTriangle,
  X,
} from 'lucide-react';

export const STODashboard: React.FC = () => {
  const [bookings, setBookings] = useState<STOBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedBooking, setSelectedBooking] = useState<STOBooking | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [costInput, setCostInput] = useState('');
  const [selectedBox, setSelectedBox] = useState('Бокс #1 (Підйомник V8)');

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
    const interval = setInterval(fetchBookings, 4000);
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
          assignedBox: assignedBox || selectedBox,
          notes: notes !== undefined ? notes : noteInput,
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
    new: { label: 'Нова заявка', class: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    confirmed: { label: 'Підтверджено', class: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
    in_progress: { label: 'В роботі (Бокс)', class: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
    waiting_parts: { label: 'Очікує запчастини', class: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
    ready: { label: 'Готово до видачі', class: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
    completed: { label: 'Видано та оплачено', class: 'bg-slate-800 text-slate-300 border-slate-700' },
    cancelled: { label: 'Скасовано', class: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
  };

  const filtered = bookings.filter((b) => {
    if (filterStatus !== 'all' && b.status !== filterStatus) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      const match =
        b.bookingNumber.toLowerCase().includes(s) ||
        b.clientName.toLowerCase().includes(s) ||
        b.carBrand.toLowerCase().includes(s) ||
        (b.carModel || '').toLowerCase().includes(s) ||
        (b.carPlate || '').toLowerCase().includes(s) ||
        (b.vinCode || '').toLowerCase().includes(s) ||
        b.clientPhone.toLowerCase().includes(s);
      if (!match) return false;
    }
    return true;
  });

  // KPI metrics
  const newCount = bookings.filter((b) => b.status === 'new').length;
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const activeCount = bookings.filter((b) => b.status === 'in_progress').length;
  const readyCount = bookings.filter((b) => b.status === 'ready').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Metric Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Нові заявки</span>
          <div className="text-2xl font-bold font-mono text-amber-400 tabular-nums">
            {newCount}
          </div>
          <span className="text-[11px] text-slate-500">Потребують дзвінка</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Підтверджені</span>
          <div className="text-2xl font-bold font-mono text-sky-400 tabular-nums">
            {confirmedCount}
          </div>
          <span className="text-[11px] text-slate-500">Очікують заїзду</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">На підйомниках</span>
          <div className="text-2xl font-bold font-mono text-indigo-400 tabular-nums">
            {activeCount}
          </div>
          <span className="text-[11px] text-slate-500">В роботі у боксах</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Готові до видачі</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
            {readyCount}
          </div>
          <span className="text-[11px] text-slate-500">Клієнти сповіщені</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs text-slate-400">Всього записів</span>
          <div className="text-2xl font-bold font-mono text-white tabular-nums">
            {bookings.length}
          </div>
          <span className="text-[11px] text-slate-500">Загальна статистика</span>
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
            placeholder="Пошук за номером V8, клієнтом, VIN, авто..."
            className="w-full pl-10 pr-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Всі ({bookings.length})
            </button>
            <button
              onClick={() => setFilterStatus('new')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'new' ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Нові ({newCount})
            </button>
            <button
              onClick={() => setFilterStatus('confirmed')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'confirmed' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Підтверджені
            </button>
            <button
              onClick={() => setFilterStatus('in_progress')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'in_progress' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              В роботі
            </button>
            <button
              onClick={() => setFilterStatus('ready')}
              className={`px-3 py-1 rounded-lg transition-colors font-medium ${
                filterStatus === 'ready' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Готові
            </button>
          </div>

          <button
            onClick={fetchBookings}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl transition-colors"
            title="Оновити список заявок"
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
                <th className="py-3 px-4">Автомобіль</th>
                <th className="py-3 px-4">Клієнт / Телефон</th>
                <th className="py-3 px-4">Послуги та вартість</th>
                <th className="py-3 px-4">Час візиту</th>
                <th className="py-3 px-4">Статус та бокс</th>
                <th className="py-3 px-4 text-right">Керування замовленням</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-500">
                    Заявок з обраними параметрами не знайдено.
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
                        <div className="flex items-center gap-1 mt-0.5">
                          {b.carPlate && (
                            <span className="text-[10px] font-mono bg-slate-950 px-1.5 py-0.5 rounded text-slate-300 border border-slate-800">
                              {b.carPlate}
                            </span>
                          )}
                          {b.vinCode && (
                            <span className="text-[10px] font-mono text-amber-300 bg-slate-950 px-1.5 py-0.5 rounded border border-amber-500/20">
                              VIN: {b.vinCode}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-slate-200 font-medium">{b.clientName}</div>
                        <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <a href={`tel:${b.clientPhone}`} className="hover:text-sky-300">
                            {b.clientPhone}
                          </a>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="truncate text-slate-300">
                          {b.selectedServices.join(', ')}
                        </div>
                        {b.totalEstimatedCost && (
                          <div className="text-[11px] text-emerald-400 font-mono font-semibold mt-0.5">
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
                          <div className="text-[10px] text-slate-400 mt-1 font-medium">
                            🏢 {b.assignedBox}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Next stage quick action button */}
                          {b.status === 'new' && (
                            <button
                              onClick={() => handleUpdateStatus(b.id, 'confirm')}
                              className="px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-lg text-[11px] transition-colors"
                              title="Підтвердити заявку"
                            >
                              Підтвердити
                            </button>
                          )}

                          {b.status === 'confirmed' && (
                            <button
                              onClick={() =>
                                handleUpdateStatus(b.id, 'progress', 'Бокс #1 (Підйомник V8)')
                              }
                              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-[11px] transition-colors"
                              title="Авто заїхало у бокс на підйомник"
                            >
                              🔧 В бокс
                            </button>
                          )}

                          {b.status === 'in_progress' && (
                            <button
                              onClick={() => handleUpdateStatus(b.id, 'ready')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] transition-colors"
                              title="Роботи виконані, сповістити клієнта"
                            >
                              🎉 Готово
                            </button>
                          )}

                          {b.status === 'ready' && (
                            <button
                              onClick={() => handleUpdateStatus(b.id, 'complete')}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold rounded-lg text-[11px] transition-colors border border-emerald-500/30"
                              title="Видано клієнту та оплачено"
                            >
                              🌟 Видано
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                              setNoteInput(b.masterNotes || '');
                              setCostInput(b.totalEstimatedCost || '');
                              setSelectedBox(b.assignedBox || 'Бокс #1 (Підйомник V8)');
                            }}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors text-[11px] font-medium"
                            title="Повна картка заявки та керування статусами"
                          >
                            Керувати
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

      {/* Booking Details Modal / Management Panel */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Замовлення-наряд [{selectedBooking.bookingNumber}]</span>
                  <span className="text-xs font-mono text-sky-400">
                    {selectedBooking.carBrand} {selectedBooking.carModel}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Клієнт: {selectedBooking.clientName} ({selectedBooking.clientPhone})
                </p>
              </div>
              <button
                onClick={() => setSelectedBooking(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <span className="text-slate-500">Держномер та VIN:</span>
                  <p className="font-mono text-white font-semibold">
                    {selectedBooking.carPlate || 'Не вказано'}
                  </p>
                  <p className="font-mono text-amber-300 text-[11px] mt-0.5">
                    {selectedBooking.vinCode || 'VIN не вказано'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Бажаний час візиту:</span>
                  <p className="text-white font-semibold">
                    {selectedBooking.preferredDate}, {selectedBooking.preferredTimeSlot}
                  </p>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Поточний статус: <b>{statusBadges[selectedBooking.status]?.label}</b>
                  </p>
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-medium">Перелік обраних послуг:</span>
                <ul className="list-disc pl-4 space-y-1 mt-1 text-slate-200">
                  {selectedBooking.selectedServices.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              {selectedBooking.symptomsDescription && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-300">
                  <span className="font-bold">⚠️ Скарги клієнта:</span> {selectedBooking.symptomsDescription}
                </div>
              )}

              {/* Assignment: Box & Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Призначити бокс / підйомник:
                  </label>
                  <select
                    value={selectedBox}
                    onChange={(e) => setSelectedBox(e.target.value)}
                    className="w-full p-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                  >
                    <option value="Бокс #1 (Підйомник V8)">Бокс #1 (Підйомник V8)</option>
                    <option value="Бокс #2 (Підвіска & ТО)">Бокс #2 (Підвіска & ТО)</option>
                    <option value="Бокс #3 (Комп'ютерна діагностика)">Бокс #3 (Комп'ютерна діагностика)</option>
                    <option value="Бокс #4 (Електрика & Мотори)">Бокс #4 (Електрика & Мотори)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Розрахункова сума робіт:
                  </label>
                  <input
                    type="text"
                    value={costInput}
                    onChange={(e) => setCostInput(e.target.value)}
                    placeholder="наприклад: 2 400 ₴"
                    className="w-full p-2 bg-slate-950 border border-slate-800 rounded-xl text-emerald-400 font-mono font-semibold focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Нотатка шеф-майстра (стан деталей, рекомендації, погодження):
                </label>
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="наприклад: Виявлено знос сайлентблоків важелів, замінено фільтри Motul 5W-40..."
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              {/* Interactive Pipeline Actions */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Перевести заявку на наступний етап:
                </span>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'confirm', selectedBox, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl text-xs shadow-lg shadow-sky-500/20"
                  >
                    ✅ Підтвердити
                  </button>

                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'progress', selectedBox, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs shadow-lg shadow-indigo-600/20"
                  >
                    🔧 Заїхав у бокс
                  </button>

                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'ready', selectedBox, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-emerald-600/20"
                  >
                    🎉 Готово до видачі
                  </button>

                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'complete', selectedBox, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold rounded-xl text-xs border border-emerald-500/30"
                  >
                    🌟 Видано та оплачено
                  </button>

                  <button
                    onClick={() => {
                      handleUpdateStatus(selectedBooking.id, 'cancel', selectedBox, noteInput);
                      setSelectedBooking(null);
                    }}
                    className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 border border-rose-500/30 font-semibold rounded-xl text-xs"
                  >
                    ❌ Скасувати
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setSelectedBooking(null)}
                  className="px-4 py-1.5 text-xs text-slate-400 hover:text-white bg-slate-800 rounded-xl"
                >
                  Закрити
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
