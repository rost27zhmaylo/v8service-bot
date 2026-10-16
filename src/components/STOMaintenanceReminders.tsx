import React, { useState, useEffect } from 'react';
import { MaintenanceAlert } from '../types/sto';
import {
  Clock,
  Car,
  Bell,
  AlertTriangle,
  CheckCircle2,
  Phone,
  RefreshCw,
  Send,
  Calendar,
  Gauge,
  Check,
  ShieldAlert,
} from 'lucide-react';

export const STOMaintenanceReminders: React.FC = () => {
  const [alerts, setAlerts] = useState<MaintenanceAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [sendingPhone, setSendingPhone] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'soon' | 'overdue' | 'ok'>('all');

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/sto/maintenance/alerts');
      const data = await res.json();
      if (Array.isArray(data.alerts)) {
        setAlerts(data.alerts);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const handleSendReminder = async (item: MaintenanceAlert) => {
    setSendingPhone(item.clientPhone);
    setSentSuccess(null);

    try {
      const res = await fetch('/api/sto/maintenance/send-reminder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientPhone: item.clientPhone,
          carBrand: item.carBrand,
          carModel: item.carModel,
          remainingKm: item.remainingKm,
          estimatedNextDate: item.estimatedNextDate,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setSentSuccess(`Нагадування успішно надіслано для ${item.clientName} (${item.carBrand} ${item.carModel})!`);
        setTimeout(() => setSentSuccess(null), 4000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSendingPhone(null);
    }
  };

  const filtered = alerts.filter((a) => {
    if (filter === 'all') return true;
    return a.status === filter;
  });

  const overdueCount = alerts.filter((a) => a.status === 'overdue').length;
  const soonCount = alerts.filter((a) => a.status === 'soon').length;
  const okCount = alerts.filter((a) => a.status === 'ok').length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" />
            <span>Розрахунок та нагадування про планове ТО (V8 service)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Система автоматично розраховує дату наступного візиту на основі дати останнього ремонту та пробігу.
          </p>
        </div>

        <button
          onClick={fetchAlerts}
          disabled={loading}
          className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl transition-colors self-start sm:self-center"
          title="Перерахувати інтервали"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-1">
          <div className="flex items-center justify-between text-xs text-rose-300">
            <span className="font-semibold">Прострочене ТО (Терміново)</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-400 tabular-nums">
            {overdueCount} авто
          </div>
          <p className="text-[11px] text-rose-300/80">
            Пробіг перевищив міжсервісний інтервал 10 000 км
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-1">
          <div className="flex items-center justify-between text-xs text-amber-300">
            <span className="font-semibold">Наближається час ТО</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-400 tabular-nums">
            {soonCount} авто
          </div>
          <p className="text-[11px] text-amber-300/80">
            Залишок менше 1 200 км або менше 25 днів
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
          <div className="flex items-center justify-between text-xs text-emerald-300">
            <span className="font-semibold">Регламент у нормі</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
            {okCount} авто
          </div>
          <p className="text-[11px] text-emerald-300/80">
            Планове ТО ще не потрібне
          </p>
        </div>
      </div>

      {sentSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2 animate-fade-in">
          <Check className="w-4 h-4 shrink-0" />
          <span>{sentSuccess}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs w-fit">
        <button
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
            filter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Усі авто ({alerts.length})
        </button>
        <button
          onClick={() => setFilter('overdue')}
          className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
            filter === 'overdue' ? 'bg-rose-500/20 text-rose-300 font-semibold' : 'text-slate-400 hover:text-white'
          }`}
        >
          Прострочені ({overdueCount})
        </button>
        <button
          onClick={() => setFilter('soon')}
          className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
            filter === 'soon' ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-slate-400 hover:text-white'
          }`}
        >
          Наближаються ({soonCount})
        </button>
        <button
          onClick={() => setFilter('ok')}
          className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
            filter === 'ok' ? 'bg-emerald-500/20 text-emerald-300 font-semibold' : 'text-slate-400 hover:text-white'
          }`}
        >
          У нормі ({okCount})
        </button>
      </div>

      {/* Alerts Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Автомобіль & VIN</th>
                <th className="py-3 px-4">Клієнт / Телефон</th>
                <th className="py-3 px-4">Поточний пробіг</th>
                <th className="py-3 px-4">Останнє ТО</th>
                <th className="py-3 px-4">Залишок до ТО</th>
                <th className="py-3 px-4">Орієнтовна дата</th>
                <th className="py-3 px-4 text-right">Нагадування в Telegram</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((item, idx) => {
                const isOverdue = item.status === 'overdue';
                const isSoon = item.status === 'soon';

                return (
                  <tr
                    key={idx}
                    className="hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <Car className="w-4 h-4 text-slate-400" />
                        <span>
                          {item.carBrand} {item.carModel}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-amber-300 mt-0.5">
                        VIN: {item.vinCode || 'Не вказано'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-200">{item.clientName}</div>
                      <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-500" />
                        <span>{item.clientPhone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-slate-200 tabular-nums">
                      <div className="flex items-center gap-1">
                        <Gauge className="w-3.5 h-3.5 text-sky-400" />
                        <span>{item.currentMileage.toLocaleString()} км</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-400 tabular-nums">
                      <div>{item.lastServiceMileage.toLocaleString()} км</div>
                      <div className="text-[10px] text-slate-500">{item.lastServiceDate}</div>
                    </td>

                    <td className="py-3.5 px-4 tabular-nums">
                      {isOverdue ? (
                        <div className="font-mono font-bold text-rose-400">
                          Перевищено на {Math.abs(item.remainingKm).toLocaleString()} км!
                        </div>
                      ) : isSoon ? (
                        <div className="font-mono font-bold text-amber-400">
                          Залишилось ~{item.remainingKm.toLocaleString()} км
                        </div>
                      ) : (
                        <div className="font-mono text-emerald-400 font-medium">
                          ~{item.remainingKm.toLocaleString()} км
                        </div>
                      )}
                      <div className="text-[10px] text-slate-500">
                        (~{item.daysRemaining > 0 ? item.daysRemaining : 0} днів)
                      </div>
                    </td>

                    <td className="py-3.5 px-4 tabular-nums">
                      <span className="font-medium text-slate-200">
                        {item.estimatedNextDate}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleSendReminder(item)}
                        disabled={sendingPhone === item.clientPhone}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                          isOverdue
                            ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm shadow-rose-600/20'
                            : isSoon
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>
                          {sendingPhone === item.clientPhone ? 'Надсилання...' : 'Нагадати в Telegram'}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formula Explanation Banner */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400 space-y-2">
        <h4 className="font-bold text-white flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-sky-400" />
          <span>Формула розрахунку регламенту ТО у V8 service:</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80">
            <b className="text-white">1. Інтервал заміни:</b>
            <p className="text-[11px] text-slate-400 mt-0.5">
              10 000 км для атмосферних двигунів або 8 000 км для V8 / Turbo моторів.
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80">
            <b className="text-white">2. Розрахунок терміну:</b>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Враховує середній міський пробіг по Києву ~45 км/день або 6-12 місяців.
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80">
            <b className="text-white">3. Автоматичний тригер:</b>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Сповіщення активується, коли до заміни мастила залишається менше 1 200 км.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
