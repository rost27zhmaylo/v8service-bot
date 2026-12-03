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
  Edit2,
  Trash2,
  Download,
  Printer,
  Check,
  AlertTriangle,
  X,
  Send,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface ClientFormData {
  id?: string;
  name: string;
  phone: string;
  carBrand: string;
  carModel: string;
  carYear: string;
  carPlate: string;
  vin: string;
  mileage: string;
  notes: string;
  totalSpent?: string;
}

const emptyForm: ClientFormData = {
  name: '',
  phone: '+380',
  carBrand: '',
  carModel: '',
  carYear: '',
  carPlate: '',
  vin: '',
  mileage: '120000',
  notes: '',
  totalSpent: '0 ₴',
};

export const STOClientsCRM: React.FC = () => {
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [clientHistory, setClientHistory] = useState<STOBooking[]>([]);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [formData, setFormData] = useState<ClientFormData>(emptyForm);
  const [clientToDelete, setClientToDelete] = useState<ClientProfile | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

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

  const showToast = (msg: string) => {
    setActionSuccessMessage(msg);
    setTimeout(() => setActionSuccessMessage(null), 4000);
  };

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

  // Open Edit Modal
  const handleOpenEdit = (client: ClientProfile) => {
    const car = client.cars[0];
    setFormData({
      id: client.id,
      name: client.name,
      phone: client.phone,
      carBrand: car?.brand || '',
      carModel: car?.model || '',
      carYear: car?.year || '',
      carPlate: car?.plate || '',
      vin: car?.vin || '',
      mileage: car?.currentMileageKm?.toString() || '120000',
      notes: client.notes || '',
      totalSpent: client.totalSpent || '0 ₴',
    });
    setIsEditModalOpen(true);
  };

  // Save New Client
  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim()) {
      alert("Будь ласка, вкажіть ім'я та номер телефону");
      return;
    }

    try {
      const res = await fetch('/api/sto/client/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.ok) {
        setIsAddModalOpen(false);
        setFormData(emptyForm);
        fetchClients();
        showToast(`Клієнта ${data.client.name} успішно додано!`);
      } else {
        alert(data.error || 'Помилка при створенні клієнта');
      }
    } catch (err: any) {
      alert(err.message || 'Помилка сервера');
    }
  };

  // Save Edit Client
  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id) return;

    try {
      const res = await fetch('/api/sto/client/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.ok) {
        setIsEditModalOpen(false);
        fetchClients();
        if (selectedClient && selectedClient.id === formData.id) {
          setSelectedClient(data.client);
        }
        showToast(`Дані клієнта ${data.client.name} успішно оновлено!`);
      } else {
        alert(data.error || 'Помилка при оновленні клієнта');
      }
    } catch (err: any) {
      alert(err.message || 'Помилка сервера');
    }
  };

  // Confirm Delete Client
  const handleDeleteClient = async () => {
    if (!clientToDelete) return;
    try {
      const res = await fetch(`/api/sto/client/${clientToDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.ok) {
        setIsDeleteModalOpen(false);
        if (selectedClient?.id === clientToDelete.id) {
          setSelectedClient(null);
        }
        setClientToDelete(null);
        fetchClients();
        showToast('Клієнта успішно видалено з бази');
      } else {
        alert(data.error || 'Помилка при видаленні');
      }
    } catch (err: any) {
      alert(err.message || 'Помилка сервера');
    }
  };

  // Export to PDF using jsPDF
  const handleExportPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'landscape' });
      const now = new Date();
      const dateStr = now.toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      });

      // Header Banner
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 297, 24, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text('STO "V8 service" · Baza kliyentiv ta avtomobiliv', 14, 12);

      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184);
      doc.text(`Kyiv, vul. Volynska 65 | Tel: +380934712010 | Data: ${dateStr}`, 14, 19);

      // Table
      const tableData = clients.map((c, i) => {
        const car = c.cars[0];
        return [
          String(i + 1),
          c.name,
          c.phone,
          car ? `${car.brand} ${car.model || ''}` : '—',
          car?.plate || '—',
          car?.vin || '—',
          car?.currentMileageKm ? `${car.currentMileageKm.toLocaleString()} km` : '—',
          c.totalSpent || '0 UAH',
        ];
      });

      autoTable(doc, {
        startY: 28,
        head: [['#', 'Kliyent', 'Telefon', 'Avto', 'Nomer', 'VIN-kod', 'Probih', 'Oplata']],
        body: tableData,
        theme: 'striped',
        headStyles: {
          fillColor: [2, 132, 199],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
        },
        styles: {
          fontSize: 8,
          cellPadding: 3,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
      });

      doc.save(`V8_service_clients_database_${now.toISOString().slice(0, 10)}.pdf`);
      showToast('📄 Файл PDF успішно сформовано та завантажено!');
    } catch (err: any) {
      console.error('PDF export error:', err);
      // Fallback to server printable PDF page
      window.open('/api/sto/clients/export-pdf-page', '_blank');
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
      {/* Toast Notification */}
      {actionSuccessMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-semibold animate-bounce">
          <Check className="w-4 h-4" />
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <span>База клієнтів та автомобілів V8 service</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Керування автовласниками, редагування карток, VIN-коди, історія заїздів та експорт у PDF.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-56">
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
            onClick={() => {
              setFormData(emptyForm);
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-xl text-xs font-bold transition-colors shadow-lg shadow-sky-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Додати клієнта</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-xl text-xs font-semibold border border-emerald-500/30 transition-colors"
            title="Завантажити базу клієнтів у PDF файлі"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Експорт у PDF</span>
          </button>

          <a
            href="/api/sto/clients/export-pdf-page"
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl transition-colors"
            title="Версія для друку на принтері"
          >
            <Printer className="w-4 h-4" />
          </a>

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
                <th className="py-3 px-4">Автомобіль та VIN-код</th>
                <th className="py-3 px-4 text-center">Візити</th>
                <th className="py-3 px-4">Сума</th>
                <th className="py-3 px-4 text-right">Дії</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    Клієнтів не знайдено. Натисніть «+ Додати клієнта» або зареєструйте через Telegram-бота!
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
                        {c.cars.length === 0 ? (
                          <span className="text-slate-500 italic">Автомобіль не вказано</span>
                        ) : (
                          c.cars.map((car, i) => (
                            <div key={i} className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-white">
                                {car.brand} {car.model} {car.year ? `(${car.year})` : ''}
                              </span>
                              {car.plate && (
                                <span className="text-[10px] font-mono bg-slate-950 text-slate-300 px-1.5 py-0.5 rounded border border-slate-800">
                                  {car.plate}
                                </span>
                              )}
                              {car.vin && (
                                <span className="text-[10px] font-mono bg-slate-950 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/20">
                                  VIN: {car.vin}
                                </span>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-bold text-white tabular-nums">
                      {c.visitsCount}
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">
                      {c.totalSpent || '0 ₴'}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => viewClientDetails(c)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-white rounded-lg text-xs font-medium transition-colors"
                          title="Переглянути повну картку та історію заїздів"
                        >
                          Картка
                        </button>
                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="p-1 text-slate-400 hover:text-amber-400 hover:bg-slate-800 rounded-lg transition-colors"
                          title="Редагувати дані клієнта"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setClientToDelete(c);
                            setIsDeleteModalOpen(true);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
                          title="Видалити клієнта"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add New Client */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-sky-400" />
                <span>Додати нового клієнта в базу V8 service</span>
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">ПІБ або ім'я *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="наприклад: Сергій Коваль"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Номер телефону *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+380..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800/80 space-y-3">
                <span className="text-[11px] font-bold uppercase text-sky-400 tracking-wider">
                  Дані автомобіля клієнта
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-400">Марка та модель авто</label>
                    <input
                      type="text"
                      value={formData.carBrand}
                      onChange={(e) => setFormData({ ...formData, carBrand: e.target.value })}
                      placeholder="BMW X5 4.8i V8"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Держномер авто</label>
                    <input
                      type="text"
                      value={formData.carPlate}
                      onChange={(e) => setFormData({ ...formData, carPlate: e.target.value })}
                      placeholder="AA 7788 BC"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono uppercase focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-400">17-значний VIN-код</label>
                    <input
                      type="text"
                      value={formData.vin}
                      onChange={(e) => setFormData({ ...formData, vin: e.target.value.toUpperCase() })}
                      placeholder="WBAFE81090L..."
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-amber-300 font-mono uppercase focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Поточний пробіг (км)</label>
                    <input
                      type="number"
                      value={formData.mileage}
                      onChange={(e) => setFormData({ ...formData, mileage: e.target.value })}
                      placeholder="145000"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 font-medium">Нотатки майстра</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Особливості двигуна, тип мастила, побажання клієнта..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl shadow-lg shadow-sky-500/20"
                >
                  Зберегти клієнта
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Existing Client */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-amber-400" />
                <span>Редагувати картку клієнта</span>
              </h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateClient} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">ПІБ / Ім'я</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Телефон</label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800/80 space-y-3">
                <span className="text-[11px] font-bold uppercase text-amber-400 tracking-wider">
                  Автомобіль та технічні параметри
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-400">Марка та модель авто</label>
                    <input
                      type="text"
                      value={formData.carBrand}
                      onChange={(e) => setFormData({ ...formData, carBrand: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Держномер</label>
                    <input
                      type="text"
                      value={formData.carPlate}
                      onChange={(e) => setFormData({ ...formData, carPlate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono uppercase focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-400">VIN-код</label>
                    <input
                      type="text"
                      value={formData.vin}
                      onChange={(e) => setFormData({ ...formData, vin: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-amber-300 font-mono uppercase focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Поточний пробіг (км)</label>
                    <input
                      type="number"
                      value={formData.mileage}
                      onChange={(e) => setFormData({ ...formData, mileage: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Загальна сума обслуговування</label>
                  <input
                    type="text"
                    value={formData.totalSpent || '0 ₴'}
                    onChange={(e) => setFormData({ ...formData, totalSpent: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-emerald-400 font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-medium">Нотатки / Рекомендації</label>
                  <input
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shadow-lg shadow-amber-500/20"
                >
                  Оновити дані
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {isDeleteModalOpen && clientToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-white">Видалити клієнта?</h3>
            </div>
            <p className="text-xs text-slate-300">
              Ви впевнені, що бажаєте видалити <b>{clientToDelete.name}</b> ({clientToDelete.phone}) з бази СТО «V8 service»?
            </p>
            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setClientToDelete(null);
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold"
              >
                Скасувати
              </button>
              <button
                onClick={handleDeleteClient}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-bold shadow-lg shadow-rose-600/30"
              >
                Так, видалити
              </button>
            </div>
          </div>
        </div>
      )}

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
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleOpenEdit(selectedClient)}
                  className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-800"
                  title="Редагувати"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedClient(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto space-y-3 text-xs flex-1 pr-1">
              {/* Cars with VIN */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <span className="text-slate-400 font-medium uppercase tracking-wider text-[10px]">
                  Автомобілі клієнта:
                </span>
                {selectedClient.cars.length === 0 ? (
                  <p className="text-slate-500 italic">Автомобілі не додані</p>
                ) : (
                  selectedClient.cars.map((car, idx) => (
                    <div key={idx} className="space-y-1 border-b border-slate-900 pb-2 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="font-semibold text-white">
                          {car.brand} {car.model} {car.year ? `(${car.year})` : ''}
                        </span>
                        {car.plate && (
                          <span className="font-mono text-[11px] text-slate-300 bg-slate-900 px-2 py-0.5 rounded">
                            {car.plate}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-amber-300">
                          VIN: {car.vin || 'Не вказано'}
                        </span>
                        <span className="font-mono text-slate-400">
                          Пробіг: {car.currentMileageKm?.toLocaleString() || '—'} км
                        </span>
                      </div>
                    </div>
                  ))
                )}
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
                        <b>Роботи:</b> {order.selectedServices.join(', ')}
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

            <div className="pt-2 border-t border-slate-800 flex justify-between items-center shrink-0">
              <button
                onClick={() => handleOpenEdit(selectedClient)}
                className="px-3.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Редагувати картку</span>
              </button>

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
