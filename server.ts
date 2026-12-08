import express, { Request, Response } from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { STOBooking, ClientProfile, ClientCar, MaintenanceAlert } from './src/types/sto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

// -------------------------------------------------------------
// V8 Service Profile & Settings
// -------------------------------------------------------------
export interface STOSettings {
  stationName: string;
  city: string;
  address: string;
  phone: string;
  coordinates: { lat: number; lng: number };
  googleMapsUrl: string;
  workingHours: string;
  masterChatId?: string;
  masterChatIds?: string[];
  clientBotToken?: string;
  masterBotToken?: string;
}

const initialMasterIds = (process.env.MASTER_CHAT_IDS
  ? process.env.MASTER_CHAT_IDS.split(',').map((s) => s.trim())
  : [process.env.MASTER_CHAT_ID || '6719507893', '966701112']
).filter(Boolean);

const stoSettings: STOSettings = {
  stationName: 'V8 service',
  city: 'м. Київ',
  address: 'вул. Волинська, 65',
  phone: '+380934712010',
  coordinates: { lat: 50.417157, lng: 30.443033 },
  googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=50.417157,30.443033',
  workingHours: 'Пн-Сб: 09:00 - 20:00, Нд: вихідний',
  clientBotToken: process.env.BOT_TOKEN || '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM',
  masterBotToken: process.env.BOT_TOKEN || '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM',
  masterChatId: process.env.MASTER_CHAT_ID || '6719507893',
  masterChatIds: initialMasterIds,
};

// Helper: Get all active master Telegram Chat IDs
export function getMasterChatIds(): string[] {
  const list = new Set<string>();
  if (stoSettings.masterChatId && stoSettings.masterChatId.trim()) {
    list.add(stoSettings.masterChatId.trim());
  }
  if (Array.isArray(stoSettings.masterChatIds)) {
    stoSettings.masterChatIds.forEach((id) => {
      if (id && id.trim()) list.add(id.trim());
    });
  }
  return Array.from(list);
}

// Helper: Check if specific Chat ID is a registered master
export function isMasterUser(chatId: string | number): boolean {
  const strId = chatId.toString().trim();
  return getMasterChatIds().includes(strId);
}

// -------------------------------------------------------------
// Helper: Maintenance Calculation Logic
// -------------------------------------------------------------
export function computeMaintenance(car: ClientCar): MaintenanceAlert {
  const current = car.currentMileageKm || 120000;
  const last = car.lastServiceMileageKm || current - 8500;
  const interval = car.serviceIntervalKm || (car.model.toLowerCase().includes('v8') ? 8000 : 10000);
  const remainingKm = last + interval - current;

  // Approximate days (assuming 45 km/day average driving)
  const daysRemaining = Math.round(remainingKm / 45);

  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + Math.max(daysRemaining, 1));
  const estimatedNextDate = nextDate.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  let status: 'ok' | 'soon' | 'overdue' = 'ok';
  if (remainingKm <= 0) {
    status = 'overdue';
  } else if (remainingKm <= 1200 || daysRemaining <= 25) {
    status = 'soon';
  }

  const recommendedActions = [
    'Заміна моторного мастила та масляного фільтра',
    'Заміна повітряного та салонного фільтрів',
    'Огляд гальмівних колодок та дисків',
    'Діагностика ходової частини на підйомнику',
  ];

  return {
    clientId: '',
    clientName: '',
    clientPhone: '',
    carBrand: car.brand,
    carModel: car.model,
    carPlate: car.plate,
    vinCode: car.vin,
    currentMileage: current,
    lastServiceMileage: last,
    lastServiceDate: car.lastServiceDate || '2026-05-10',
    remainingKm,
    daysRemaining,
    estimatedNextDate,
    status,
    recommendedActions,
  };
}

// -------------------------------------------------------------
// Clients Database (in-memory persistent during runtime)
// -------------------------------------------------------------
let clientsDb: ClientProfile[] = [
  {
    id: 'client-1',
    name: 'Тарас Коваленко',
    phone: '+380934712010',
    telegramId: '10482910',
    registeredAt: Date.now() - 3600000 * 24 * 60,
    visitsCount: 3,
    totalSpent: '7 800 ₴',
    cars: [
      {
        brand: 'BMW',
        model: 'X5 E70 4.8i V8',
        year: '2012',
        plate: 'AA 7788 BC',
        vin: 'WBAFE81090L123456',
        currentMileageKm: 139200,
        lastServiceMileageKm: 130000,
        lastServiceDate: '2026-06-15',
        serviceIntervalKm: 10000,
      },
    ],
    notes: 'Постійний клієнт. V8 мотор N62, мастило 5W-40 Motul.',
  },
  {
    id: 'client-2',
    name: 'Олександр Мельник',
    phone: '+380501112233',
    telegramId: '20581944',
    registeredAt: Date.now() - 3600000 * 24 * 120,
    visitsCount: 2,
    totalSpent: '5 200 ₴',
    cars: [
      {
        brand: 'Audi',
        model: 'A6 C7 3.0 TDI',
        year: '2016',
        plate: 'AA 1234 KA',
        vin: 'WAUZZZ4G5GN045812',
        currentMileageKm: 182600,
        lastServiceMileageKm: 171000,
        lastServiceDate: '2026-02-10',
        serviceIntervalKm: 10000,
      },
    ],
    notes: 'Пробіг перевищено на 1 600 км. Потрібне термінове ТО.',
  },
  {
    id: 'client-3',
    name: 'Віталій Кравченко',
    phone: '+380674445566',
    telegramId: '30492817',
    registeredAt: Date.now() - 3600000 * 24 * 40,
    visitsCount: 1,
    totalSpent: '2 800 ₴',
    cars: [
      {
        brand: 'Mercedes-Benz',
        model: 'E350 W212',
        year: '2015',
        plate: 'AI 5500 EO',
        vin: 'WDD2120591A987654',
        currentMileageKm: 94000,
        lastServiceMileageKm: 88000,
        lastServiceDate: '2026-08-01',
        serviceIntervalKm: 10000,
      },
    ],
    notes: 'Обслуговування кондиціонера та розвалу.',
  },
];

// Seed Bookings
let stoBookings: STOBooking[] = [
  {
    id: 'v8-101',
    bookingNumber: 'V8-101',
    createdAt: Date.now() - 3600000 * 3,
    clientId: 'client-1',
    clientName: 'Тарас Коваленко',
    clientPhone: '+380934712010',
    clientTelegramId: '10482910',
    carBrand: 'BMW',
    carModel: 'X5 E70',
    carYear: '2012',
    carPlate: 'AA 7788 BC',
    carMileage: 139200,
    vinCode: 'WBAFE81090L123456',
    selectedServices: ['Заміна мастила та фільтрів (ТО)', 'Комплексна діагностика ходової частини'],
    preferredDate: 'Сьогодні',
    preferredTimeSlot: '11:00 - 12:30',
    status: 'in_progress',
    assignedBox: 'Бокс #1 (Підйомник V8)',
    masterNotes: 'Машина на підйомнику. Злито мастило, виявлено невеликий знос передніх сайлентблоків.',
    totalEstimatedCost: '1 800 ₴',
  },
  {
    id: 'v8-102',
    bookingNumber: 'V8-102',
    createdAt: Date.now() - 3600000 * 6,
    clientId: 'client-2',
    clientName: 'Олександр Мельник',
    clientPhone: '+380501112233',
    clientTelegramId: '20581944',
    carBrand: 'Audi',
    carModel: 'A6 C7',
    carYear: '2016',
    carPlate: 'AA 1234 KA',
    carMileage: 182600,
    vinCode: 'WAUZZZ4G5GN045812',
    selectedServices: ['Заміна гальмівних колодок та дисків'],
    preferredDate: 'Сьогодні',
    preferredTimeSlot: '14:00 - 15:30',
    status: 'confirmed',
    assignedBox: 'Бокс #2',
    masterNotes: 'Оригінальні колодки та датчики зносу замовлені, чекаємо клієнта.',
    totalEstimatedCost: '2 600 ₴',
  },
];

let nextBookingSeq = 103;

// Event Logs
interface TelegramEvent {
  id: string;
  timestamp: number;
  type: 'incoming_message' | 'callback_query' | 'bot_reply' | 'system_alert' | 'sto_order' | 'maintenance_alert';
  fromUsername?: string;
  fromName?: string;
  chatId?: number | string;
  text?: string;
  data?: unknown;
}

const eventLogs: TelegramEvent[] = [];

function addEventLog(event: Omit<TelegramEvent, 'id' | 'timestamp'>) {
  const newEvent: TelegramEvent = {
    id: `ev_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: Date.now(),
    ...event,
  };
  eventLogs.unshift(newEvent);
  if (eventLogs.length > 150) {
    eventLogs.pop();
  }
  return newEvent;
}

// Initialize Gemini client server-side
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// -------------------------------------------------------------
// STO Settings API
// -------------------------------------------------------------
app.get('/api/sto/settings', (_req: Request, res: Response) => {
  return res.json({ settings: stoSettings });
});

app.post('/api/sto/settings', (req: Request, res: Response) => {
  Object.assign(stoSettings, req.body);
  return res.json({ ok: true, settings: stoSettings });
});

// -------------------------------------------------------------
// MAINTENANCE REMINDERS API
// -------------------------------------------------------------
app.get('/api/sto/maintenance/alerts', (_req: Request, res: Response) => {
  const alerts: MaintenanceAlert[] = [];

  for (const client of clientsDb) {
    for (const car of client.cars) {
      const calc = computeMaintenance(car);
      calc.clientId = client.id;
      calc.clientName = client.name;
      calc.clientPhone = client.phone;
      alerts.push(calc);
    }
  }

  // Sort: overdue first, then soon, then ok
  const order = { overdue: 0, soon: 1, ok: 2 };
  alerts.sort((a, b) => order[a.status] - order[b.status]);

  return res.json({ alerts });
});

app.post('/api/sto/maintenance/send-reminder', async (req: Request, res: Response) => {
  try {
    const { clientPhone, carBrand, carModel, remainingKm, estimatedNextDate } = req.body;

    const client = clientsDb.find(
      (c) => c.phone.replace(/\s+/g, '') === (clientPhone || '').replace(/\s+/g, '')
    );

    const reminderText =
      `⏰ <b>Планове ТО автомобіля на СТО «V8 service»!</b>\n\n` +
      `Шановний(а) <b>${client?.name || 'клієнт'}</b>!\n` +
      `За нашими розрахунками, для вашого <b>${carBrand} ${carModel}</b> наближається час чергового ТО.\n\n` +
      `📊 <b>Залишок пробігу до заміни мастила:</b> ~${Math.max(remainingKm, 0)} км\n` +
      `📅 <b>Рекомендована дата візиту:</b> до ${estimatedNextDate || 'найближчих днів'}\n` +
      `📍 <b>Адреса СТО:</b> м. Київ, вул. Волинська, 65\n` +
      `📞 <b>Телефон:</b> +380934712010\n\n` +
      `Вчасна заміна мастила та огляд ходової захищають двигун та вашу безпеку!`;

    // Log to system events
    addEventLog({
      type: 'maintenance_alert',
      text: `Надіслано нагадування про ТО: ${carBrand} ${carModel} (${clientPhone})`,
      data: { clientPhone, carBrand, remainingKm },
    });

    // If master / client bot tokens configured, send real Telegram push
    if (stoSettings.clientBotToken && client?.telegramId && client.telegramId !== 'client_sim_user') {
      try {
        await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: client.telegramId,
            text: reminderText,
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [
                [{ text: '📅 Записатися на ТО зараз', callback_data: 'start_booking' }],
                [{ text: '📍 Карта (Волинська 65)', callback_data: 'open_map' }],
              ],
            },
          }),
        });
      } catch (err) {
        console.error('Failed to send Telegram reminder:', err);
      }
    }

    return res.json({
      ok: true,
      message: 'Нагадування успішно сформовано та надіслано клієнту!',
      reminderText,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Update car mileage
app.post('/api/sto/client/update-mileage', (req: Request, res: Response) => {
  const { phone, mileage } = req.body;
  if (!phone || !mileage) {
    return res.status(400).json({ error: 'Вкажіть телефон та пробіг' });
  }

  const cleanPhone = phone.replace(/\s+/g, '');
  const client = clientsDb.find((c) => c.phone.replace(/\s+/g, '') === cleanPhone);
  if (!client || !client.cars[0]) {
    return res.status(404).json({ error: 'Клієнта не знайдено' });
  }

  client.cars[0].currentMileageKm = Number(mileage);
  const updatedAlert = computeMaintenance(client.cars[0]);
  return res.json({ ok: true, car: client.cars[0], alert: updatedAlert });
});

// -------------------------------------------------------------
// CLIENT AUTH & PROFILE API
// -------------------------------------------------------------
app.post('/api/sto/auth', (req: Request, res: Response) => {
  const { phone, name, telegramId } = req.body;
  if (!phone) {
    return res.status(400).json({ error: 'Номер телефону обов\'язковий' });
  }

  const cleanPhone = phone.trim().replace(/\s+/g, '');
  let client = clientsDb.find((c) => c.phone.replace(/\s+/g, '') === cleanPhone);

  if (!client) {
    client = {
      id: `client_${Date.now()}`,
      name: name ? name.trim() : 'Клієнт V8',
      phone: phone.trim(),
      telegramId: telegramId || 'client_sim_user',
      registeredAt: Date.now(),
      visitsCount: 0,
      totalSpent: '0 ₴',
      cars: [],
    };
    clientsDb.unshift(client);
  } else if (name && client.name === 'Клієнт V8') {
    client.name = name.trim();
  }

  const history = stoBookings.filter(
    (b) => b.clientPhone.replace(/\s+/g, '') === cleanPhone || (b.clientId && b.clientId === client?.id)
  );

  return res.json({
    ok: true,
    client,
    history,
  });
});

app.get('/api/sto/clients', (_req: Request, res: Response) => {
  return res.json({ clients: clientsDb });
});

app.get('/api/sto/client/:phone', (req: Request, res: Response) => {
  const cleanPhone = req.params.phone.replace(/\s+/g, '');
  const client = clientsDb.find((c) => c.phone.replace(/\s+/g, '') === cleanPhone);
  if (!client) {
    return res.status(404).json({ error: 'Клієнт не знайдений' });
  }
  const history = stoBookings.filter(
    (b) => b.clientPhone.replace(/\s+/g, '') === cleanPhone || b.clientId === client.id
  );
  return res.json({ client, history });
});

// Create new client in CRM
app.post('/api/sto/client/create', (req: Request, res: Response) => {
  try {
    const { name, phone, carBrand, carModel, carYear, carPlate, vin, mileage, notes } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ error: "Вкажіть ім'я та номер телефону" });
    }

    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const existing = clientsDb.find((c) => c.phone.replace(/\s+/g, '') === cleanPhone);
    if (existing) {
      return res.status(400).json({ error: 'Клієнт з таким номером телефону вже існує' });
    }

    const newClient: ClientProfile = {
      id: `client_${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      telegramId: 'web_client_' + Date.now().toString().slice(-4),
      registeredAt: Date.now(),
      visitsCount: 1,
      totalSpent: '0 ₴',
      notes: notes || '',
      cars: [],
    };

    if (carBrand) {
      newClient.cars.push({
        brand: carBrand.trim(),
        model: (carModel || '').trim(),
        year: (carYear || '').trim(),
        plate: (carPlate || '').trim(),
        vin: (vin || '').trim().toUpperCase(),
        currentMileageKm: Number(mileage) || 120000,
        lastServiceMileageKm: Number(mileage) || 120000,
        lastServiceDate: new Date().toISOString().split('T')[0],
        serviceIntervalKm: 10000,
      });
    }

    clientsDb.unshift(newClient);

    addEventLog({
      type: 'incoming_message',
      fromName: newClient.name,
      text: `Додано нового клієнта: ${newClient.name} (${newClient.phone}), авто: ${carBrand || 'Не вказано'}`,
      data: newClient,
    });

    return res.json({ ok: true, client: newClient });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Update client in CRM
app.post('/api/sto/client/update', (req: Request, res: Response) => {
  try {
    const { id, name, phone, notes, totalSpent, carBrand, carModel, carYear, carPlate, vin, mileage } = req.body;
    const client = clientsDb.find((c) => c.id === id);
    if (!client) {
      return res.status(404).json({ error: 'Клієнта не знайдено' });
    }

    if (name) client.name = name.trim();
    if (phone) client.phone = phone.trim();
    if (notes !== undefined) client.notes = notes;
    if (totalSpent) client.totalSpent = totalSpent;

    if (carBrand) {
      if (client.cars.length > 0) {
        client.cars[0].brand = carBrand.trim();
        if (carModel !== undefined) client.cars[0].model = carModel.trim();
        if (carYear !== undefined) client.cars[0].year = carYear.trim();
        if (carPlate !== undefined) client.cars[0].plate = carPlate.trim();
        if (vin !== undefined) client.cars[0].vin = vin.trim().toUpperCase();
        if (mileage) client.cars[0].currentMileageKm = Number(mileage);
      } else {
        client.cars.push({
          brand: carBrand.trim(),
          model: (carModel || '').trim(),
          year: (carYear || '').trim(),
          plate: (carPlate || '').trim(),
          vin: (vin || '').trim().toUpperCase(),
          currentMileageKm: Number(mileage) || 120000,
          lastServiceMileageKm: Number(mileage) || 120000,
          lastServiceDate: new Date().toISOString().split('T')[0],
          serviceIntervalKm: 10000,
        });
      }
    }

    return res.json({ ok: true, client });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Delete client from CRM
app.delete('/api/sto/client/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const index = clientsDb.findIndex((c) => c.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Клієнта не знайдено' });
    }

    const removed = clientsDb.splice(index, 1)[0];
    addEventLog({
      type: 'incoming_message',
      text: `Видалено клієнта з бази: ${removed.name} (${removed.phone})`,
      data: removed,
    });

    return res.json({ ok: true, message: 'Клієнта успішно видалено' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Printable HTML & PDF report endpoint for client database
app.get('/api/sto/clients/export-pdf-page', (_req: Request, res: Response) => {
  const dateStr = new Date().toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rows = clientsDb
    .map((c, i) => {
      const car = c.cars[0];
      const calc = car ? computeMaintenance(car) : null;
      let maintBadge = '<span style="color:#10b981;font-weight:600">В нормі</span>';
      if (calc) {
        if (calc.status === 'overdue') {
          maintBadge = `<span style="color:#ef4444;font-weight:bold">ПРОСТРОЧЕНО (${Math.abs(calc.remainingKm)} км)</span>`;
        } else if (calc.status === 'soon') {
          maintBadge = `<span style="color:#f59e0b;font-weight:600">Скоро ТО (~${calc.remainingKm} км)</span>`;
        }
      }

      return `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:bold;text-align:center">${i + 1}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0">
          <div style="font-weight:bold;color:#0f172a">${c.name}</div>
          ${c.notes ? `<div style="font-size:11px;color:#64748b;margin-top:2px">${c.notes}</div>` : ''}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-size:13px">${c.phone}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0">
          ${car ? `<b>${car.brand} ${car.model || ''}</b> ${car.year ? `(${car.year})` : ''}` : '<span style="color:#94a3b8">Не вказано</span>'}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-size:12px;background:#f8fafc">
          ${car?.plate || '—'}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-size:11px;color:#d97706">
          ${car?.vin || 'Не вказано'}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-family:monospace">
          ${car?.currentMileageKm ? `${car.currentMileageKm.toLocaleString()} км` : '—'}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0">${maintBadge}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:bold;color:#059669">${c.totalSpent || '0 ₴'}</td>
      </tr>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <title>База клієнтів СТО «V8 service»</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; margin: 0; padding: 24px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0284c7; padding-bottom: 16px; margin-bottom: 20px; }
    .logo-box h1 { margin: 0; font-size: 24px; color: #0f172a; letter-spacing: -0.5px; }
    .logo-box p { margin: 4px 0 0; font-size: 13px; color: #64748b; }
    .meta-box { text-align: right; font-size: 12px; color: #64748b; line-height: 1.5; }
    .actions-bar { margin-bottom: 16px; display: flex; gap: 10px; }
    .btn { background: #0284c7; color: #fff; border: none; padding: 10px 20px; font-weight: bold; border-radius: 8px; cursor: pointer; text-decoration: none; font-size: 13px; display: inline-flex; align-items: center; gap: 6px; }
    .btn:hover { background: #0369a1; }
    .btn-secondary { background: #e2e8f0; color: #1e293b; }
    .btn-secondary:hover { background: #cbd5e1; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #f1f5f9; padding: 10px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #475569; letter-spacing: 0.5px; border-bottom: 2px solid #cbd5e1; }
    .summary { margin-top: 24px; padding: 16px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 13px; }
    @media print {
      .actions-bar { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="actions-bar">
    <button class="btn" onclick="window.print()">🖨 Роздрукувати / Зберегти як PDF</button>
    <a href="/" class="btn btn-secondary">← Повернутися на панель V8 service</a>
  </div>

  <div class="header">
    <div class="logo-box">
      <h1>СТО «V8 service» · База клієнтів</h1>
      <p>Спеціалізований автосервіс · Регламентне ТО, ремонт двигунів та ходової частини</p>
    </div>
    <div class="meta-box">
      <div><b>Адреса:</b> м. Київ, вул. Волинська, 65</div>
      <div><b>Телефон:</b> +380934712010</div>
      <div><b>Шеф-майстер:</b> Ростислав (@V8_Service)</div>
      <div><b>Звіт сформовано:</b> ${dateStr}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:30px;text-align:center">№</th>
        <th>ПІБ Клієнта</th>
        <th>Телефон</th>
        <th>Автомобіль</th>
        <th>Держномер</th>
        <th>VIN-код</th>
        <th style="text-align:right">Пробіг</th>
        <th>Стан ТО</th>
        <th style="text-align:right">Всього сплачено</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="summary">
    <div>Всього клієнтів у базі: <b>${clientsDb.length}</b></div>
    <div>Активних автомобілів: <b>${clientsDb.reduce((acc, c) => acc + c.cars.length, 0)}</b></div>
    <div>Потребують ТО найближчим часом: <b>${clientsDb.filter((c) => c.cars.some((car) => computeMaintenance(car).status !== 'ok')).length}</b></div>
  </div>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(html);
});

// -------------------------------------------------------------
// STO BOOKINGS API
// -------------------------------------------------------------
app.get('/api/sto/bookings', (_req: Request, res: Response) => {
  return res.json({ bookings: stoBookings });
});

app.post('/api/sto/book', async (req: Request, res: Response) => {
  try {
    const {
      clientName,
      clientPhone,
      clientTelegramId,
      carBrand,
      carModel,
      carYear,
      carPlate,
      carMileage,
      vinCode,
      vinPhoto,
      selectedServices,
      symptomsDescription,
      preferredDate,
      preferredTimeSlot,
    } = req.body;

    if (!clientName || !clientPhone || !carBrand) {
      return res.status(400).json({ error: 'Будь ласка, вкажіть ім\'я, телефон та марку авто' });
    }

    const cleanPhone = clientPhone.trim().replace(/\s+/g, '');

    // Check or update client in database
    let client = clientsDb.find((c) => c.phone.replace(/\s+/g, '') === cleanPhone);
    const parsedMileage = Number(carMileage) || 140000;

    if (!client) {
      client = {
        id: `client_${Date.now()}`,
        name: clientName.trim(),
        phone: clientPhone.trim(),
        telegramId: clientTelegramId || 'client_sim_user',
        registeredAt: Date.now(),
        visitsCount: 1,
        totalSpent: '1 400 ₴',
        cars: [
          {
            brand: carBrand.trim(),
            model: (carModel || '').trim(),
            year: (carYear || '').trim(),
            plate: (carPlate || '').trim(),
            vin: (vinCode || '').trim().toUpperCase(),
            vinPhotoUrl: vinPhoto,
            currentMileageKm: parsedMileage,
            lastServiceMileageKm: parsedMileage,
            lastServiceDate: new Date().toISOString().split('T')[0],
          },
        ],
      };
      clientsDb.unshift(client);
    } else {
      client.visitsCount += 1;
      const normVin = (vinCode || '').trim().toUpperCase();
      const normBrand = carBrand.trim().toLowerCase();
      const normModel = (carModel || '').trim().toLowerCase();
      const foundCar = client.cars.find((c) => {
        if (normVin && c.vin && c.vin.trim().toUpperCase() === normVin) {
          return true;
        }
        return (
          c.brand.trim().toLowerCase() === normBrand &&
          (c.model || '').trim().toLowerCase() === normModel
        );
      });
      if (foundCar) {
        foundCar.currentMileageKm = parsedMileage;
        foundCar.lastServiceMileageKm = parsedMileage;
        foundCar.lastServiceDate = new Date().toISOString().split('T')[0];
        if (normVin) foundCar.vin = normVin;
        if (carPlate && carPlate.trim()) foundCar.plate = carPlate.trim();
        if (carYear && carYear.trim()) foundCar.year = carYear.trim();
      } else {
        client.cars.push({
          brand: carBrand.trim(),
          model: (carModel || '').trim(),
          year: (carYear || '').trim(),
          plate: (carPlate || '').trim(),
          vin: normVin,
          vinPhotoUrl: vinPhoto,
          currentMileageKm: parsedMileage,
          lastServiceMileageKm: parsedMileage,
          lastServiceDate: new Date().toISOString().split('T')[0],
        });
      }
    }

    const bookingNumber = `V8-${nextBookingSeq++}`;
    const newBooking: STOBooking = {
      id: `sto_${Date.now()}`,
      bookingNumber,
      createdAt: Date.now(),
      clientId: client.id,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientTelegramId: clientTelegramId || 'client_sim_user',
      carBrand: carBrand.trim(),
      carModel: (carModel || '').trim(),
      carYear: (carYear || '').trim(),
      carPlate: (carPlate || '').trim(),
      carMileage: parsedMileage,
      vinCode: (vinCode || '').trim().toUpperCase(),
      vinPhoto,
      selectedServices: Array.isArray(selectedServices) && selectedServices.length ? selectedServices : ['Діагностика авто'],
      symptomsDescription: symptomsDescription || '',
      preferredDate: preferredDate || 'Сьогодні',
      preferredTimeSlot: preferredTimeSlot || '10:00 - 12:00',
      status: 'new',
      assignedBox: 'Очікує призначення боксу',
    };

    stoBookings.unshift(newBooking);

    // Event Log
    const alertText = `🚗 Новий запис [${newBooking.bookingNumber}]: ${newBooking.carBrand} ${newBooking.carModel} (${newBooking.clientName}, ${newBooking.clientPhone})\nVIN: ${newBooking.vinCode || 'Фото техпаспорта'}\nПробіг: ${parsedMileage.toLocaleString()} км\nПослуги: ${newBooking.selectedServices.join(', ')}`;

    addEventLog({
      type: 'sto_order',
      text: alertText,
      data: newBooking,
    });

    // Notify All Master Telegram Chats immediately if configured
    if (stoSettings.clientBotToken) {
      try {
        await notifyAllMasters(
          `🚨 <b>НОВИЙ ЗАПИС НА СТО «V8 service»! [${newBooking.bookingNumber}]</b>\n\n` + formatBookingCard(newBooking),
          getBookingActionKeyboard(newBooking)
        );
      } catch (tgErr) {
        console.error('Failed to send Telegram master notification:', tgErr);
      }
    }

    return res.json({ ok: true, booking: newBooking, client });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Master Action
app.post('/api/sto/master/action', async (req: Request, res: Response) => {
  try {
    const { bookingId, action, notes, newTimeSlot, assignedBox } = req.body;

    const bookingIndex = stoBookings.findIndex((b) => b.id === bookingId);
    if (bookingIndex === -1) {
      return res.status(404).json({ error: 'Заявку не знайдено' });
    }

    const booking = stoBookings[bookingIndex];
    let clientNotificationText = '';

    if (action === 'confirm') {
      booking.status = 'confirmed';
      if (assignedBox) booking.assignedBox = assignedBox;
      clientNotificationText = `✅ <b>Ваш запис [${booking.bookingNumber}] підтверджено майстром СТО V8 service!</b>\nЧекаємо вас: ${booking.preferredDate} о ${newTimeSlot || booking.preferredTimeSlot}.\nАдреса: ${stoSettings.address}, ${stoSettings.city} (${booking.assignedBox || 'Приймальна зона'}).\nТел: ${stoSettings.phone}`;
    } else if (action === 'progress') {
      booking.status = 'in_progress';
      if (assignedBox) booking.assignedBox = assignedBox;
      clientNotificationText = `🔧 <b>Автомобіль ${booking.carBrand} ${booking.carModel} заїхав у бокс!</b>\nМайстри V8 service приступили до виконання робіт. Ми надішлемо сповіщення, щойно авто буде готове.`;
    } else if (action === 'ready') {
      booking.status = 'ready';
      clientNotificationText = `🎉 <b>Ваш автомобіль готовий до видачі! [${booking.bookingNumber}]</b>\nВсі роботи по ${booking.carBrand} ${booking.carModel} успішно виконані на СТО V8 service.\nЧекаємо вас: ${stoSettings.address}, ${stoSettings.city}.\nТел: ${stoSettings.phone}`;
    } else if (action === 'reschedule') {
      if (newTimeSlot) booking.preferredTimeSlot = newTimeSlot;
      booking.status = 'confirmed';
      clientNotificationText = `🕒 <b>Коригування часу запису [${booking.bookingNumber}]</b>:\nМайстер погодив час: ${newTimeSlot || booking.preferredTimeSlot}. Чекаємо на вас у V8 service!`;
    } else if (action === 'cancel') {
      booking.status = 'cancelled';
      clientNotificationText = `❌ <b>Запис [${booking.bookingNumber}] скасовано</b>.\nКоментар майстра: ${notes || 'Немає вільних підйомників на вказаний час'}. Зв'яжіться з нами за тел: ${stoSettings.phone}.`;
    } else if (action === 'complete') {
      booking.status = 'completed';
      clientNotificationText = `🌟 <b>Дякуємо за візит до СТО V8 service!</b>\nНа всі виконані роботи діє офіційна гарантія. Наступне ТО через 10 000 км!`;
    }

    if (notes) {
      booking.masterNotes = notes;
    }

    stoBookings[bookingIndex] = booking;

    addEventLog({
      type: 'bot_reply',
      text: `Статус замовлення ${booking.bookingNumber} змінено на: ${booking.status}. ${notes ? `Нотатка: ${notes}` : ''}`,
      data: booking,
    });

    // Send real Telegram notification to client if they came via Telegram
    if (stoSettings.clientBotToken && booking.clientTelegramId && !String(booking.clientTelegramId).includes('sim') && clientNotificationText) {
      try {
        await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: booking.clientTelegramId,
            text: clientNotificationText,
            parse_mode: 'HTML',
          }),
        });
      } catch (tgErr) {
        console.error('Failed to notify client in Telegram:', tgErr);
      }
    }

    return res.json({
      ok: true,
      booking,
      clientNotification: clientNotificationText,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

interface ExtractedVinResult {
  vin: string;
  brand: string;
  model: string;
  year: string;
  plate: string;
  confidence: 'high' | 'medium' | 'none';
  reason?: string;
}

function normalizeVinCandidate(raw: string): string {
  // Replace Cyrillic homoglyphs that OCR occasionally outputs on Ukrainian/EU vehicle certificates
  const cyrillicMap: Record<string, string> = {
    А: 'A',
    В: 'B',
    Е: 'E',
    І: '1',
    К: 'K',
    М: 'M',
    Н: 'H',
    О: '0',
    Р: 'P',
    С: 'C',
    Т: 'T',
    Х: 'X',
  };
  const mapped = (raw || '')
    .toUpperCase()
    .split('')
    .map((ch) => cyrillicMap[ch] || ch)
    .join('');

  const cleaned = mapped.replace(/[^A-Z0-9]/g, '');
  if (cleaned.length !== 17) return '';
  // Normalize common OCR confusions inside 17-char VINs (I/O/Q are forbidden in ISO 3779)
  const normalized = cleaned.replace(/O/g, '0').replace(/Q/g, '0').replace(/I/g, '1');
  const digitCount = (normalized.match(/\d/g) || []).length;
  if (/^[A-HJ-NPR-Z0-9]{17}$/.test(normalized) && digitCount >= 3) {
    return normalized;
  }
  return '';
}

function findVinInText(text: string): string {
  if (!text) return '';
  // Match only contiguous 17-char alphanumeric tokens (never merge across spaces/JSON punctuation)
  const matches = text.toUpperCase().match(/\b[A-ZА-ЯІЇЄ0-9]{17}\b/g) || [];
  for (const tok of matches) {
    const candidate = normalizeVinCandidate(tok);
    if (candidate) return candidate;
  }
  return '';
}

async function extractVinFromImageBase64(base64Data: string, mimeType: string): Promise<ExtractedVinResult> {
  const emptyResult: ExtractedVinResult = {
    vin: '',
    brand: '',
    model: '',
    year: '',
    plate: '',
    confidence: 'none',
    reason: 'На фото не знайдено чіткого 17-значного VIN-коду.',
  };

  if (!process.env.GEMINI_API_KEY) {
    return {
      ...emptyResult,
      reason: 'Сервіс розпізнавання AI не налаштований (відсутній API-ключ).',
    };
  }

  const promptText =
    'Уважно подивись на це фото (техпаспорт / свідоцтво про реєстрацію ТЗ, табличка під лобовим склом, наклейка на стійці дверей або під капотом).\n' +
    '1. Знайди 17-значний VIN-код (у техпаспорті це поле E або 17 символів з латинських літер і цифр). ' +
    'Остерігайся плутанини символів (0 і O, 1 і I, 5 і S, 8 і B).\n' +
    '2. Якщо видно марку (D.1), модель (D.3), рік випуску (B) та держномер (A), витягни їх.\n' +
    'ВАЖЛИВО: Ніколи не вигадуй VIN! Якщо на фото немає чіткого VIN-коду — поверни "" у полі vin і confidence: "none".\n' +
    'Поверни відповідь у форматі JSON з ключами: vin, brand, model, year, plate, confidence, reason.';

  const imagePart = {
    inlineData: {
      mimeType: mimeType || 'image/jpeg',
      data: base64Data,
    },
  };

  const attempts: Array<{ model: string; useSchema: boolean }> = [
    { model: 'gemini-4-hydrogen', useSchema: true },
    { model: 'gemini-3.1-flash-lite', useSchema: true },
    { model: 'gemini-3.1-flash-lite', useSchema: false },
  ];
  let lastErrorStatus: any = '';

  for (const { model: modelName, useSchema } of attempts) {
    try {
      const baseConfig: any = useSchema
        ? {
            systemInstruction:
              'Ти точний OCR-сканер автомобільних документів та VIN-кодів. Справжній VIN має рівно 17 символів (латинські літери A-H, J-N, P, R-Z та цифри 0-9). Повертай лише JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                vin: { type: Type.STRING, description: 'Exact 17-character VIN code or empty string.' },
                brand: { type: Type.STRING, description: 'Vehicle make if visible, else empty string.' },
                model: { type: Type.STRING, description: 'Vehicle model if visible, else empty string.' },
                year: { type: Type.STRING, description: 'Manufacture year if visible, else empty string.' },
                plate: { type: Type.STRING, description: 'License plate if visible, else empty string.' },
                confidence: { type: Type.STRING, description: 'high, medium, or none.' },
                reason: { type: Type.STRING, description: 'Short Ukrainian note if unreadable.' },
              },
            },
          }
        : undefined;

      if (modelName === 'gemini-4-hydrogen' && baseConfig) {
        baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              imagePart,
              {
                text: useSchema
                  ? promptText
                  : 'Прочитай 17-значний VIN-код автомобіля на цьому фото (поле E техпаспорта або табличка з VIN). Випиши лише точний 17-символьний VIN та за можливості марку, модель, рік і номер авто у JSON {"vin","brand","model","year","plate","confidence","reason"}. Якщо VIN не видно — напиши vin: "".',
              },
            ],
          },
        ],
        config: baseConfig,
      });

      const rawText = (response.text || '{}').replace(/```json\s*/gi, '').replace(/```/g, '').trim();
      let parsed: any = null;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }

      const validVin = parsed && typeof parsed === 'object'
        ? normalizeVinCandidate(parsed.vin || '')
        : findVinInText(rawText);

      if (!validVin) {
        return {
          vin: '',
          brand: (parsed?.brand || '').trim(),
          model: (parsed?.model || '').trim(),
          year: (parsed?.year || '').trim(),
          plate: (parsed?.plate || '').trim(),
          confidence: 'none',
          reason: parsed?.reason || emptyResult.reason,
        };
      }

      return {
        vin: validVin,
        brand: (parsed?.brand || '').trim(),
        model: (parsed?.model || '').trim(),
        year: (parsed?.year || '').trim(),
        plate: (parsed?.plate || '').trim(),
        confidence: parsed?.confidence === 'medium' ? 'medium' : 'high',
        reason: parsed?.reason || '',
      };
    } catch (err: any) {
      lastErrorStatus = err?.status || err?.code || 'error';
      console.error(`[VIN Vision Error] model=${modelName} schema=${useSchema}:`, lastErrorStatus, err?.message || err);
    }
  }

  return {
    ...emptyResult,
    reason: `Помилка AI-сканера (${lastErrorStatus || 'service'}). Спробуйте чіткіше фото або введіть VIN вручну.`,
  };
}

// VIN SCAN HELPER (Real Gemini Vision OCR)
app.post('/api/sto/vin-scan', async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({
        ok: false,
        error: 'Будь ласка, виберіть фото техпаспорта або наклейки з VIN-кодом.',
      });
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const scanResult = await extractVinFromImageBase64(cleanBase64, mimeType || 'image/jpeg');

    if (!scanResult.vin) {
      return res.json({
        ok: false,
        vin: '',
        brand: scanResult.brand,
        model: scanResult.model,
        year: scanResult.year,
        plate: scanResult.plate,
        message: scanResult.reason || 'Не вдалося розпізнати 17-значний VIN-код на фото. Спробуйте чіткіше фото або введіть VIN вручну.',
      });
    }

    return res.json({
      ok: true,
      vin: scanResult.vin,
      brand: scanResult.brand,
      model: scanResult.model,
      year: scanResult.year,
      plate: scanResult.plate,
      confidence: scanResult.confidence,
      message: `Розпізнано VIN-код з фото: ${scanResult.vin}`,
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// AI DIAGNOSIS
app.post('/api/sto/diagnose', async (req: Request, res: Response) => {
  try {
    const { symptoms, carBrand, carModel, carYear } = req.body;
    if (!symptoms) {
      return res.status(400).json({ error: 'Будь ласка, опишіть симптоми несправності' });
    }

    const systemPrompt = `Ти досвідчений шеф-майстер київського автосервісу «V8 service» (вул. Волинська, 65, тел. +380934712010).
Спілкуйся виключно українською мовою.
Аналізуй скарги автовласника, технічні причини поломки, ступінь терміновості та радь відповідну процедуру на нашому СТО.`;

    const userPrompt = `Автомобіль: ${carBrand || 'Не вказано'} ${carModel || ''} ${carYear ? `(${carYear} р.)` : ''}
Скарги водія на авто: "${symptoms}"

Надай технічний висновок українською мовою:
1. Ймовірні несправності
2. Чи безпечно їхати
3. Рекомендована послуга на V8 service`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      config: {
        systemInstruction: systemPrompt,
      },
    });

    const reply = response.text || 'Рекомендуємо заїхати на СТО V8 service для діагностики.';
    return res.json({ diagnosis: reply });
  } catch (err: any) {
    return res.status(500).json({
      error: 'Помилка AI-діагностики',
      diagnosis: '🔍 Радимо заїхати на СТО V8 service (вул. Волинська, 65) для огляду.',
    });
  }
});

// Telegram event logs
app.get('/api/telegram/events', (_req: Request, res: Response) => {
  return res.json({ events: eventLogs });
});

app.post('/api/telegram/clear-events', (_req: Request, res: Response) => {
  eventLogs.length = 0;
  return res.json({ ok: true });
});

// -------------------------------------------------------------
// TELEGRAM BOT API & POLLING SERVICE
// -------------------------------------------------------------
interface TelegramUserSession {
  step?: string;
  targetClientId?: string;
  bookingDraft?: {
    carBrand?: string;
    carModel?: string;
    carYear?: string;
    carPlate?: string;
    carMileage?: number;
    vinCode?: string;
    existingCarIndex?: number;
    selectedServices?: string[];
    clientPhone?: string;
    preferredDate?: string;
  };
}

const userSessions = new Map<string, TelegramUserSession>();
let isPollingActive = false;
let pollingOffset = 0;
let botUserInfo: any = null;

// Helper to send Telegram message
async function sendTelegramMsg(chatId: string | number, text: string, replyMarkup?: any) {
  if (!stoSettings.clientBotToken) return null;
  try {
    const payload: any = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    };
    if (replyMarkup) {
      payload.reply_markup = replyMarkup;
    }
    const res = await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!json.ok) {
      console.error('[Telegram sendMessage error]', json.error_code, json.description, 'chatId:', chatId);
    }
    return json;
  } catch (err) {
    console.error('Error sending Telegram message:', err);
    return null;
  }
}

// Helper to broadcast notification to all registered master accounts
async function notifyAllMasters(text: string, replyMarkup?: any) {
  if (!stoSettings.clientBotToken) return [];
  const masterIds = getMasterChatIds();
  const results = [];
  for (const mId of masterIds) {
    try {
      const res = await sendTelegramMsg(mId, text, replyMarkup);
      results.push(res);
    } catch (err) {
      console.error(`Failed to notify master ${mId}:`, err);
    }
  }
  return results;
}

// Helper to send Telegram native contact card (allows 1-tap dial in mobile Telegram)
async function sendTelegramContact(chatId: string | number, phoneNumber: string, firstName: string, lastName?: string) {
  if (!stoSettings.clientBotToken) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendContact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        phone_number: phoneNumber,
        first_name: firstName,
        last_name: lastName || '',
      }),
    });
    return await res.json();
  } catch (err) {
    console.error('Error sending Telegram contact:', err);
    return null;
  }
}

// Helper to send location
async function sendTelegramLocation(chatId: string | number, latitude: number, longitude: number) {
  if (!stoSettings.clientBotToken) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendLocation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        latitude,
        longitude,
      }),
    });
    return await res.json();
  } catch (err) {
    console.error('Error sending Telegram location:', err);
    return null;
  }
}

// Helper to download a Telegram photo/image file and return base64 + mimeType
async function downloadTelegramPhotoAsBase64(fileId: string): Promise<{ base64: string; mimeType: string } | null> {
  if (!stoSettings.clientBotToken || !fileId) return null;
  try {
    const fileInfoRes = await fetch(
      `https://api.telegram.org/bot${stoSettings.clientBotToken}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    const fileInfo = await fileInfoRes.json();
    if (!fileInfo.ok || !fileInfo.result?.file_path) {
      console.error('[Telegram getFile error]:', fileInfo);
      return null;
    }

    const filePath: string = fileInfo.result.file_path;
    const downloadRes = await fetch(
      `https://api.telegram.org/file/bot${stoSettings.clientBotToken}/${filePath}`
    );
    if (!downloadRes.ok) {
      console.error('[Telegram file download error]:', downloadRes.status);
      return null;
    }

    const arrayBuf = await downloadRes.arrayBuffer();
    const base64 = Buffer.from(arrayBuf).toString('base64');

    let mimeType = 'image/jpeg';
    const lowerPath = filePath.toLowerCase();
    const headerType = downloadRes.headers.get('content-type') || '';
    if (headerType.startsWith('image/')) {
      mimeType = headerType.split(';')[0].trim();
    } else if (lowerPath.endsWith('.png')) {
      mimeType = 'image/png';
    } else if (lowerPath.endsWith('.webp')) {
      mimeType = 'image/webp';
    }

    return { base64, mimeType };
  } catch (err) {
    console.error('Error downloading Telegram photo:', err);
    return null;
  }
}

// Helper to edit Telegram message in-place
async function editTelegramMsg(chatId: string | number, messageId: number, text: string, replyMarkup?: any) {
  if (!stoSettings.clientBotToken) return null;
  try {
    const payload: any = {
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
    };
    if (replyMarkup) {
      payload.reply_markup = replyMarkup;
    }
    const res = await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (err) {
    console.error('Error editing Telegram message:', err);
    return null;
  }
}

// Master Keyboard for Reply Menu
const masterReplyKeyboard: any = {
  keyboard: [
    [{ text: '📋 Всі заявки СТО' }, { text: '👥 База клієнтів' }],
    [{ text: '⏰ Нагадування про ТО' }, { text: '📊 Статистика СТО' }],
    [{ text: '👤 Майстри СТО (Додати ID)' }, { text: '🔙 Меню клієнта' }],
  ],
  resize_keyboard: true,
  persistent: true,
};

// Format Booking Details HTML Card
function formatBookingCard(booking: STOBooking): string {
  const statusMap: Record<string, string> = {
    new: '🟡 НОВА ЗАЯВКА',
    confirmed: '🔵 ПІДТВЕРДЖЕНО',
    in_progress: '🔧 В РОБОТІ У БОКСІ',
    ready: '🎉 АВТО ГОТОВЕ ДО ВИДАЧІ',
    completed: '🌟 ВИКОНАНО ТА ОПЛАЧЕНО',
    cancelled: '❌ СКАСОВАНО',
  };

  const statusLabel = statusMap[booking.status] || booking.status.toUpperCase();

  return (
    `🚗 <b>Заявка [${booking.bookingNumber}] · СТО «V8 service»</b>\n\n` +
    `📍 <b>Статус:</b> <b>${statusLabel}</b>\n` +
    `👤 <b>Клієнт:</b> ${booking.clientName}\n` +
    `📞 <b>Телефон:</b> <a href="tel:${booking.clientPhone}">${booking.clientPhone}</a>\n` +
    `🚘 <b>Автомобіль:</b> ${booking.carBrand} ${booking.carModel || ''} (${booking.carYear || ''})\n` +
    `🔢 <b>Держномер:</b> <code>${booking.carPlate || '—'}</code>\n` +
    `🔍 <b>VIN-код:</b> <code>${booking.vinCode || 'Не вказано'}</code>\n` +
    `🛣 <b>Пробіг:</b> ${(booking.carMileage || 0).toLocaleString()} км\n` +
    `🛠 <b>Послуги:</b> ${booking.selectedServices.join(', ')}\n` +
    `📅 <b>Бажаний час:</b> ${booking.preferredDate} (${booking.preferredTimeSlot})\n` +
    `🏢 <b>Призначений бокс:</b> <b>${booking.assignedBox || 'Не призначено'}</b>\n` +
    (booking.masterNotes ? `📝 <b>Нотатки майстра:</b> <i>${booking.masterNotes}</i>\n` : '') +
    (booking.symptomsDescription ? `⚠️ <b>Скарги водія:</b> <i>${booking.symptomsDescription}</i>\n` : '') +
    `\n<i>👇 Оберіть наступну дію з цією заявкою:</i>`
  );
}

// Generate Action Buttons based on Booking Status
function getBookingActionKeyboard(booking: STOBooking) {
  const keyboard: any[] = [];

  if (booking.status === 'new') {
    keyboard.push([
      { text: '✅ Підтвердити запис', callback_data: `master_confirm:${booking.id}` },
      { text: '❌ Відхилити', callback_data: `master_cancel:${booking.id}` },
    ]);
    keyboard.push([
      { text: '🏢 Бокс #1', callback_data: `master_box:${booking.id}:Бокс #1` },
      { text: '🏢 Бокс #2', callback_data: `master_box:${booking.id}:Бокс #2` },
      { text: '🏢 Підйомник V8', callback_data: `master_box:${booking.id}:Підйомник V8` },
    ]);
  } else if (booking.status === 'confirmed') {
    keyboard.push([
      { text: '🔧 Заїхав у бокс (В роботу)', callback_data: `master_progress:${booking.id}` },
    ]);
    keyboard.push([
      { text: '🏢 Бокс #1', callback_data: `master_box:${booking.id}:Бокс #1` },
      { text: '🏢 Бокс #2', callback_data: `master_box:${booking.id}:Бокс #2` },
      { text: '🏢 Підйомник V8', callback_data: `master_box:${booking.id}:Підйомник V8` },
    ]);
    keyboard.push([
      { text: '🎉 Готово до видачі', callback_data: `master_ready:${booking.id}` },
      { text: '❌ Скасувати', callback_data: `master_cancel:${booking.id}` },
    ]);
  } else if (booking.status === 'in_progress') {
    keyboard.push([
      { text: '🎉 Роботи виконано (Авто готове)', callback_data: `master_ready:${booking.id}` },
    ]);
    keyboard.push([
      { text: '🏢 Змінити бокс на #1', callback_data: `master_box:${booking.id}:Бокс #1` },
      { text: '🏢 На #2', callback_data: `master_box:${booking.id}:Бокс #2` },
    ]);
    keyboard.push([
      { text: '❌ Скасувати', callback_data: `master_cancel:${booking.id}` },
    ]);
  } else if (booking.status === 'ready') {
    keyboard.push([
      { text: '🌟 Видано клієнту (Завершити)', callback_data: `master_complete:${booking.id}` },
      { text: '🔔 Нагадати клієнту в Telegram', callback_data: `master_notify:${booking.id}` },
    ]);
    keyboard.push([
      { text: '🔧 Повернути в роботу', callback_data: `master_progress:${booking.id}` },
    ]);
  } else if (booking.status === 'completed' || booking.status === 'cancelled') {
    keyboard.push([
      { text: '🔄 Відновити заявку', callback_data: `master_confirm:${booking.id}` },
    ]);
  }

  // Navigation rows always present!
  keyboard.push([
    { text: '📋 Всі заявки СТО', callback_data: 'master_list_all' },
    { text: '👥 База клієнтів', callback_data: 'master_clients' },
  ]);

  return { inline_keyboard: keyboard };
}

// Master: Send Bookings List with Management Buttons
async function sendMasterBookingsList(chatId: string | number) {
  if (stoBookings.length === 0) {
    await sendTelegramMsg(chatId, '📋 <b>Список заявок СТО порожній.</b>\nОчікуємо нових клієнтів!', {
      inline_keyboard: [[{ text: '👥 База клієнтів', callback_data: 'master_clients' }]],
    });
    return;
  }

  let text = `📋 <b>Всі заявки СТО «V8 service» (${stoBookings.length}):</b>\n\n`;

  const statusIcons: Record<string, string> = {
    new: '🟡 Нова',
    confirmed: '🔵 Підтверджено',
    in_progress: '🔧 В роботі',
    ready: '🎉 Готово',
    completed: '🌟 Завершено',
    cancelled: '❌ Скасовано',
  };

  const inlineKeyboard: any[] = [];

  stoBookings.slice(0, 8).forEach((b) => {
    const icon = statusIcons[b.status] || b.status;
    text += `• <b>[${b.bookingNumber}]</b> ${b.carBrand} ${b.carModel || ''}\n  👤 ${b.clientName} (${b.clientPhone})\n  Статус: ${icon} | 🏢 ${b.assignedBox || 'Без боксу'}\n\n`;

    inlineKeyboard.push([
      {
        text: `⚙️ Керувати [${b.bookingNumber}] · ${b.carBrand}`,
        callback_data: `master_view:${b.id}`,
      },
    ]);
  });

  inlineKeyboard.push([
    { text: '👥 Відкрити базу клієнтів', callback_data: 'master_clients' },
    { text: '⏰ Нагадування про ТО', callback_data: 'master_maintenance' },
  ]);

  await sendTelegramMsg(chatId, text, { inline_keyboard: inlineKeyboard });
}

// Master: Send Clients Database List
async function sendMasterClientsList(chatId: string | number) {
  if (clientsDb.length === 0) {
    await sendTelegramMsg(chatId, '👥 <b>База клієнтів СТО порожня.</b>');
    return;
  }

  let text = `👥 <b>База клієнтів СТО «V8 service» (${clientsDb.length} клієнтів):</b>\n\n`;

  const inlineKeyboard: any[] = [];

  clientsDb.slice(0, 8).forEach((client, idx) => {
    const car = client.cars[0];
    let carInfo = 'Авто не вказано';
    let maintStatus = '🟢 ТО в нормі';

    if (car) {
      const calc = computeMaintenance(car);
      carInfo = `${car.brand} ${car.model || ''} (${car.plate || '—'})`;
      if (calc.status === 'overdue') {
        maintStatus = `🔴 <b>ПРОСТРОЧЕНО ТО на ${Math.abs(calc.remainingKm)} км!</b>`;
      } else if (calc.status === 'soon') {
        maintStatus = `🟡 <b>ТО незабаром (~${calc.remainingKm} км)</b>`;
      } else {
        maintStatus = `🟢 ТО в нормі (~${calc.remainingKm} км)`;
      }
    }

    text +=
      `<b>${idx + 1}. ${client.name}</b>\n` +
      `📞 <a href="tel:${client.phone}">${client.phone}</a> | 🚘 ${carInfo}\n` +
      `🔍 VIN: <code>${car?.vin || 'Не вказано'}</code> | 🛣 ${car?.currentMileageKm ? `${car.currentMileageKm.toLocaleString()} км` : '—'}\n` +
      `📊 Стан ТО: ${maintStatus}\n` +
      (client.notes ? `📝 <i>${client.notes}</i>\n` : '') +
      `\n`;

    inlineKeyboard.push([
      {
        text: `⚙️ Керувати: ${client.name} (${car?.brand || 'Клієнт'})`,
        callback_data: `master_client_view:${client.id}`,
      },
    ]);
  });

  const appUrl = process.env.APP_URL || 'https://ais-dev-exvs6yennz2opurdxvcy22-145827605507.europe-west2.run.app';

  inlineKeyboard.push([
    { text: '➕ Додати клієнта вручну', callback_data: 'master_client_add' },
    { text: '📄 Завантажити базу у PDF', url: `${appUrl}/api/sto/clients/export-pdf-page` },
  ]);

  inlineKeyboard.push([
    { text: '⏰ Надіслати ТО всім клієнтам', callback_data: 'master_remind_all' },
    { text: '📋 До списку заявок СТО', callback_data: 'master_list_all' },
  ]);

  await sendTelegramMsg(chatId, text, { inline_keyboard: inlineKeyboard });
}

// Master: Individual Client Details Card
async function sendMasterClientCard(chatId: string | number, clientId: string) {
  const client = clientsDb.find((c) => c.id === clientId);
  if (!client) {
    await sendTelegramMsg(chatId, '❌ Клієнта не знайдено.');
    return;
  }

  const car = client.cars[0];
  const calc = car ? computeMaintenance(car) : null;

  const text =
    `👤 <b>Картка клієнта · СТО «V8 service»</b>\n\n` +
    `👤 <b>ПІБ:</b> <b>${client.name}</b>\n` +
    `📞 <b>Телефон:</b> <a href="tel:${client.phone}">${client.phone}</a>\n` +
    `🚘 <b>Автомобіль:</b> ${car ? `${car.brand} ${car.model || ''} (${car.year || ''})` : 'Не вказано'}\n` +
    `🔢 <b>Держномер:</b> <code>${car?.plate || '—'}</code>\n` +
    `🔍 <b>VIN:</b> <code>${car?.vin || 'Не вказано'}</code>\n` +
    `🛣 <b>Пробіг:</b> ${car?.currentMileageKm ? `${car.currentMileageKm.toLocaleString()} км` : '—'}\n` +
    `📊 <b>Стан ТО:</b> ${calc ? (calc.status === 'overdue' ? `🔴 <b>ПРОСТРОЧЕНО на ${Math.abs(calc.remainingKm)} км!</b>` : calc.status === 'soon' ? `🟡 <b>Скоро (~${calc.remainingKm} км)</b>` : '🟢 В нормі') : '—'}\n` +
    `📋 <b>Кількість візитів:</b> ${client.visitsCount}\n` +
    `💰 <b>Загальна сума:</b> ${client.totalSpent || '0 ₴'}\n` +
    (client.notes ? `📝 <b>Нотатка майстра:</b> <i>${client.notes}</i>\n` : '');

  const inlineKeyboard = [
    [
      { text: '🛣 Змінити пробіг авто', callback_data: `master_client_edit:mileage:${client.id}` },
      { text: '📝 Додати/змінити нотатку', callback_data: `master_client_edit:note:${client.id}` },
    ],
    [
      { text: '⏰ Надіслати ТО нагадування', callback_data: `master_client_remind:${client.id}` },
      { text: '🗑 Видалити клієнта', callback_data: `master_client_delete:${client.id}` },
    ],
    [
      { text: '🔙 До списку клієнтів', callback_data: 'master_clients' },
    ],
  ];

  await sendTelegramMsg(chatId, text, { inline_keyboard: inlineKeyboard });
}

// Client Cabinet View
async function sendClientCabinet(chatId: string | number) {
  let client = clientsDb.find((c) => c.telegramId === chatId.toString());
  if (!client) {
    client = {
      id: `client_${Date.now()}`,
      name: 'Клієнт V8',
      phone: '',
      telegramId: chatId.toString(),
      registeredAt: Date.now(),
      visitsCount: 0,
      totalSpent: '0 ₴',
      cars: [],
    };
    clientsDb.unshift(client);
  }

  const userBookings = stoBookings.filter(
    (b) => b.clientTelegramId === chatId.toString() || (client && b.clientId === client.id)
  );

  let text = `🚗 <b>Особистий кабінет клієнта · СТО «V8 service»</b>\n\n`;
  text += `👤 <b>Ім'я:</b> <b>${client.name}</b>\n`;
  text += `📞 <b>Телефон:</b> ${client.phone ? `<a href="tel:${client.phone}">${client.phone}</a>` : '<i>Не вказано (натисніть «Редагувати»)</i>'}\n`;

  if (client.cars.length > 0) {
    text += `\n🚘 <b>Ваш гараж (${client.cars.length} авто):</b>\n`;
    client.cars.forEach((car, idx) => {
      const calc = computeMaintenance(car);
      const prefix = client.cars.length > 1 ? `<b>${idx + 1}.</b> ` : '';
      text += `${prefix}<b>${car.brand}${car.model ? ' ' + car.model : ''}${car.year ? ` (${car.year})` : ''}</b>\n`;
      if (car.plate && car.plate !== '—') {
        text += `   🔢 Держномер: <code>${car.plate}</code>\n`;
      }
      text += `   🔍 VIN: <code>${car.vin || 'Не вказано'}</code>\n`;
      text += `   🛣 Пробіг: <b>${(car.currentMileageKm || 0).toLocaleString()} км</b> · ⏰ ТО: ${calc.estimatedNextDate} (${calc.remainingKm > 0 ? `~${calc.remainingKm.toLocaleString()} км` : 'ПОТРІБНО ТЕРМІНОВО!'})\n`;
    });
  } else {
    text += `🚘 <b>Автомобіль:</b> <i>Ще не додано. Натисніть «📅 Записатися на СТО» або «Редагувати мої дані».</i>\n`;
  }

  text += `\n📋 <b>Візитів на СТО:</b> <b>${userBookings.length || client.visitsCount}</b>\n`;

  if (userBookings.length > 0) {
    text += `\n<b>Останні записи на ремонт:</b>\n`;
    userBookings.slice(0, 2).forEach((b) => {
      text += `• [${b.bookingNumber}] ${b.preferredDate} — ${b.selectedServices[0]} (${b.status})\n`;
    });
  }

  const appUrl = process.env.APP_URL || 'https://ais-dev-exvs6yennz2opurdxvcy22-145827605507.europe-west2.run.app';

  const inlineKeyboard = [
    [
      { text: '✏️ Редагувати мої дані', callback_data: 'client_edit_menu' },
      { text: '📜 Повна історія заїздів', callback_data: 'client_full_history' },
    ],
    [
      { text: '💬 Зв\'язатися з Ростиславом', url: 'https://t.me/V8_Service' },
      { text: '📞 Зателефонувати Ростиславу', callback_data: 'client_call_rostislav' },
    ],
    [
      { text: '📅 Записатися на СТО', callback_data: 'start_booking' },
      { text: '📸 Оновити VIN з фото', callback_data: 'send_vin_info' },
    ],
    [
      { text: '🚀 Відкрити Web App кабінет (зі стилями)', url: appUrl },
    ],
  ];

  await sendTelegramMsg(chatId, text, { inline_keyboard: inlineKeyboard });
}

// Client Edit Options Menu
async function sendClientEditMenu(chatId: string | number) {
  const text =
    `✏️ <b>Редагування особистої інформації</b>\n\n` +
    `Оберіть, що саме ви бажаєте оновити у своєму профілі СТО V8 service:`;

  const inlineKeyboard = [
    [
      { text: '👤 Змінити ім\'я', callback_data: 'client_edit_field:name' },
      { text: '📱 Змінити номер телефону', callback_data: 'client_edit_field:phone' },
    ],
    [
      { text: '🚘 Змінити марку/модель авто', callback_data: 'client_edit_field:car' },
      { text: '🛣 Оновити поточний пробіг', callback_data: 'client_edit_field:mileage' },
    ],
    [
      { text: '🔢 Оновити VIN-код вручну', callback_data: 'client_edit_field:vin' },
      { text: '📸 Надіслати фото техпаспорта', callback_data: 'send_vin_info' },
    ],
    [
      { text: '🔙 Назад до кабінету', callback_data: 'client_cabinet' },
    ],
  ];

  await sendTelegramMsg(chatId, text, { inline_keyboard: inlineKeyboard });
}

// Client Full Visits History
async function sendClientFullHistory(chatId: string | number) {
  const client = clientsDb.find((c) => c.telegramId === chatId.toString());
  const userBookings = stoBookings.filter(
    (b) => b.clientTelegramId === chatId.toString() || (client && b.clientId === client.id)
  );

  if (userBookings.length === 0) {
    await sendTelegramMsg(
      chatId,
      `📜 <b>Історія заїздів на СТО «V8 service»</b>\n\nУ вас поки що немає записів або історії відвідувань.`,
      {
        inline_keyboard: [
          [{ text: '📅 Записатися на обслуговування', callback_data: 'start_booking' }],
          [{ text: '🔙 Назад до кабінету', callback_data: 'client_cabinet' }],
        ],
      }
    );
    return;
  }

  let text = `📜 <b>Повна історія відвідувань СТО «V8 service» (${userBookings.length} заїздів):</b>\n\n`;

  const statusMap: Record<string, string> = {
    new: '🟡 Нова заявка',
    confirmed: '🔵 Підтверджено',
    in_progress: '🔧 В роботі у боксі',
    ready: '🎉 Готово до видачі',
    completed: '🌟 Успішно виконано',
    cancelled: '❌ Скасовано',
  };

  userBookings.forEach((b, i) => {
    const statusText = statusMap[b.status] || b.status;
    text +=
      `<b>${i + 1}. [${b.bookingNumber}]</b> ${b.preferredDate} (${b.preferredTimeSlot})\n` +
      `🚘 Автомобіль: ${b.carBrand} ${b.carModel || ''}\n` +
      `🛠 Послуги: <i>${b.selectedServices.join(', ')}</i>\n` +
      `🏢 Бокс: ${b.assignedBox || 'Приймальна зона'}\n` +
      `📍 Статус: <b>${statusText}</b>\n` +
      (b.masterNotes ? `📝 <i>Нотатка майстра: ${b.masterNotes}</i>\n` : '') +
      `\n`;
  });

  await sendTelegramMsg(chatId, text, {
    inline_keyboard: [
      [{ text: '📅 Записатися на нове ТО', callback_data: 'start_booking' }],
      [{ text: '🔙 Назад до кабінету', callback_data: 'client_cabinet' }],
    ],
  });
}

// Master: Manage Master Telegram Accounts (Multi-Master IDs)
async function sendMasterAccountsMenu(chatId: string | number) {
  const masterIds = getMasterChatIds();
  const primaryId = (stoSettings.masterChatId || '6719507893').trim();

  let text = `👤 <b>Керування майстрами СТО «V8 service»</b>\n\n`;
  text += `Всі перелічені нижче Telegram ID отримують сповіщення про нові заявки та мають доступ до <b>«👑 Пульта майстра»</b>:\n\n`;
  masterIds.forEach((id, idx) => {
    text += `${idx + 1}. <code>${id}</code>${id === primaryId ? ' <i>(Основний шеф-майстер)</i>' : ' <i>(Додатковий майстер)</i>'}\n`;
  });
  text += `\n💡 <i>Щоб дізнатися ID другого акаунта, напишіть боту @userinfobot з того телефону або використайте команду</i> <code>/addmaster 123456789</code>.`;

  const inlineKeyboard: any[] = [
    [{ text: '➕ Додати ще один ID майстра', callback_data: 'master_add_id' }],
  ];

  masterIds.forEach((id) => {
    if (id !== primaryId) {
      inlineKeyboard.push([
        { text: `🗑 Видалити майстра ID ${id}`, callback_data: `master_remove_id:${id}` },
      ]);
    }
  });

  inlineKeyboard.push([
    { text: '📋 Всі заявки СТО', callback_data: 'master_list_all' },
    { text: '👥 База клієнтів', callback_data: 'master_clients' },
  ]);

  await sendTelegramMsg(chatId, text, { inline_keyboard: inlineKeyboard });
}

// Master: Detailed STO Statistics
async function sendMasterStatsMessage(chatId: string | number) {
  const readyCount = stoBookings.filter((b) => b.status === 'ready').length;
  const completedCount = stoBookings.filter((b) => b.status === 'completed').length;

  const statsText =
    `📊 <b>Статистика автосервісу «V8 service»</b>\n\n` +
    `👥 Клієнтів у базі: <b>${clientsDb.length}</b>\n` +
    `📋 Всього заявок: <b>${stoBookings.length}</b>\n` +
    `🟡 Нових на перевірці: <b>${stoBookings.filter((b) => b.status === 'new').length}</b>\n` +
    `🔵 Підтверджено (очікують заїзду): <b>${stoBookings.filter((b) => b.status === 'confirmed').length}</b>\n` +
    `🔧 В роботі у боксах: <b>${stoBookings.filter((b) => b.status === 'in_progress').length}</b>\n` +
    `🎉 Готово до видачі: <b>${readyCount}</b>\n` +
    `🌟 Успішно виконано: <b>${completedCount}</b>\n` +
    `👑 Підключених майстрів: <b>${getMasterChatIds().length}</b>\n\n` +
    `📍 Адреса: м. Київ, вул. Волинська, 65\n📞 Тел: +380934712010`;

  await sendTelegramMsg(chatId, statsText, {
    inline_keyboard: [
      [{ text: '📋 Список заявок', callback_data: 'master_list_all' }],
      [{ text: '👥 База клієнтів', callback_data: 'master_clients' }],
      [{ text: '👤 Майстри СТО (Додати ID)', callback_data: 'master_accounts' }],
    ],
  });
}

// Booking Flow: Start booking — returning clients pick a saved car or add a new one
async function startTelegramBookingFlow(chatId: string | number, client: ClientProfile) {
  const chatIdStr = chatId.toString();

  if (client.cars && client.cars.length > 0) {
    userSessions.set(chatIdStr, {
      step: 'book_choose_car',
      bookingDraft: {},
    });

    const carButtons: any[] = client.cars.map((car, idx) => {
      const label = [car.brand, car.model].filter(Boolean).join(' ').trim() || 'Автомобіль';
      const plateInfo = car.plate && car.plate !== '—' ? ` (${car.plate})` : '';
      return [
        {
          text: `🚗 Залишити: ${label}${plateInfo}`,
          callback_data: `book_select_car:${idx}`,
        },
      ];
    });

    carButtons.push([
      {
        text: '➕ Додати інше авто',
        callback_data: 'book_new_car',
      },
    ]);

    let carsSummary = '';
    client.cars.forEach((car, idx) => {
      const label = [car.brand, car.model, car.year].filter(Boolean).join(' ');
      carsSummary += `${idx + 1}. <b>${label}</b>` +
        (car.plate && car.plate !== '—' ? ` · <code>${car.plate}</code>` : '') +
        (car.currentMileageKm ? ` · ${car.currentMileageKm.toLocaleString()} км` : '') + `\n`;
    });

    await sendTelegramMsg(
      chatIdStr,
      `📅 <b>Онлайн-запис на СТО «V8 service»</b>\n\n` +
      `У вашому профілі вже збережено авто:\n${carsSummary}\n` +
      `<b>Оберіть авто для цього запису</b> або додайте інший автомобіль у ваш гараж:`,
      { inline_keyboard: carButtons }
    );
    return;
  }

  // First-time client: ask for car details directly
  userSessions.set(chatIdStr, {
    step: 'book_car',
    bookingDraft: {},
  });

  await sendTelegramMsg(
    chatIdStr,
    `📅 <b>Онлайн-запис на СТО «V8 service» (вул. Волинська, 65)</b>\n\n` +
    `<b>Крок 1/4:</b> Введіть <b>марку, модель та рік випуску</b> вашого авто (наприклад: <code>BMW X5 2015</code> або <code>Audi A6 2017</code>):`,
    {
      keyboard: [[{ text: 'Головне меню' }]],
      resize_keyboard: true,
    }
  );
}

// Short ASCII callback codes (Telegram strictly limits callback_data to 64 UTF-8 bytes!)
const BOOKING_SERVICE_LABELS: Record<string, string> = {
  to: 'Заміна мастила та фільтрів (ТО)',
  chassis: 'Діагностика ходової частини',
  brakes: 'Заміна гальмівних колодок та дисків',
  obd: "Комп'ютерна діагностика OBD2",
};

// Booking Flow: Services Selection Prompt (quick buttons + free text)
async function sendBookingServicesPrompt(chatId: string | number, carLabel: string) {
  const safeCar = carLabel.replace(/[<>&]/g, '');
  await sendTelegramMsg(
    chatId,
    `🚘 Авто: <b>${safeCar}</b>\n\n` +
    `<b>Крок 3/4: Оберіть необхідні послуги</b> кнопкою нижче або напишіть своїм текстом:`,
    {
      inline_keyboard: [
        [
          { text: '🛢 ТО (мастило + фільтри)', callback_data: 'book_svc:to' },
        ],
        [
          { text: '🔧 Діагностика ходової', callback_data: 'book_svc:chassis' },
        ],
        [
          { text: '🛑 Гальмівна система', callback_data: 'book_svc:brakes' },
        ],
        [
          { text: '💻 Комп\'ютерна діагностика', callback_data: 'book_svc:obd' },
        ],
      ],
    }
  );
}

// Booking Flow: Phone & Time Prompt (with 1-tap option if phone already saved)
async function sendBookingContactPrompt(chatId: string | number, client: ClientProfile) {
  const hasPhone = Boolean(client.phone && client.phone.trim().length >= 7);
  const inlineMarkup = hasPhone
    ? {
        inline_keyboard: [
          [
            {
              text: `✅ Використати ${client.phone} · Найближчий час`,
              callback_data: 'book_confirm_saved_contact',
            },
          ],
        ],
      }
    : undefined;

  await sendTelegramMsg(
    chatId,
    `<b>Останній крок:</b> Вкажіть ваш <b>номер телефону</b> та бажаний час візиту` +
    (hasPhone ? ` (або натисніть кнопку нижче, щоб використати збережений номер <b>${client.phone}</b>)` : '') +
    `:\n<i>Наприклад: +380934712010, завтра об 11:00</i>`,
    inlineMarkup
  );
}

// Booking Flow: Finalize Booking, save/update car without duplicating, notify client & all masters
async function finalizeTelegramBooking(
  chatId: string,
  fromName: string,
  client: ClientProfile,
  draft: NonNullable<TelegramUserSession['bookingDraft']>,
  contactText: string,
  activeKeyboard: any
) {
  userSessions.delete(chatId);

  const carBrand = (draft.carBrand || 'Автомобіль').trim();
  const carModel = (draft.carModel || '').trim();
  const carYear = (draft.carYear || '').trim();
  const carPlate = (draft.carPlate || '').trim();
  const carMileage = draft.carMileage || 140000;
  const vinCode = (draft.vinCode || '').trim();
  const fullCarLabel = [carBrand, carModel].filter(Boolean).join(' ');

  const bookingNumber = `V8-${nextBookingSeq++}`;
  const newBooking: STOBooking = {
    id: `sto_${Date.now()}`,
    bookingNumber,
    createdAt: Date.now(),
    clientId: client.id,
    clientName: client.name || fromName,
    clientPhone: contactText,
    clientTelegramId: chatId,
    carBrand,
    carModel,
    carYear,
    carPlate: carPlate || 'Повідомить клієнт',
    carMileage,
    vinCode: vinCode || 'Не вказано',
    selectedServices: draft.selectedServices?.length ? draft.selectedServices : ['Комплексна діагностика'],
    preferredDate: draft.preferredDate || 'Сьогодні/Завтра',
    preferredTimeSlot: 'Узгоджується з майстром',
    status: 'new',
    assignedBox: 'Очікує підтвердження',
  };

  stoBookings.unshift(newBooking);

  // Update client stats & garage without duplicating existing car
  client.visitsCount += 1;
  if (!client.phone || contactText.includes('+38') || /\d{9,}/.test(contactText)) {
    const phoneMatch = contactText.match(/(\+?\d[\d\s\-()]{8,16})/);
    client.phone = phoneMatch ? phoneMatch[1].trim() : contactText;
  }

  const todayStr = new Date().toISOString().split('T')[0];
  if (
    typeof draft.existingCarIndex === 'number' &&
    draft.existingCarIndex >= 0 &&
    client.cars[draft.existingCarIndex]
  ) {
    const existingCar = client.cars[draft.existingCarIndex];
    existingCar.currentMileageKm = carMileage;
    existingCar.lastServiceMileageKm = carMileage;
    existingCar.lastServiceDate = todayStr;
    if (vinCode && !existingCar.vin) existingCar.vin = vinCode;
  } else {
    // Check if the same car already exists by VIN or Brand+Model before pushing
    const dupCar = client.cars.find((c) => {
      if (vinCode && c.vin && c.vin.trim().toUpperCase() === vinCode.toUpperCase()) return true;
      return (
        c.brand.trim().toLowerCase() === carBrand.toLowerCase() &&
        (c.model || '').trim().toLowerCase() === carModel.toLowerCase()
      );
    });
    if (dupCar) {
      dupCar.currentMileageKm = carMileage;
      dupCar.lastServiceMileageKm = carMileage;
      dupCar.lastServiceDate = todayStr;
      if (vinCode) dupCar.vin = vinCode;
    } else {
      client.cars.push({
        brand: carBrand,
        model: carModel,
        year: carYear,
        plate: carPlate || '—',
        vin: vinCode,
        currentMileageKm: carMileage,
        lastServiceMileageKm: carMileage,
        lastServiceDate: todayStr,
      });
    }
  }

  addEventLog({
    type: 'sto_order',
    text: `Новий запис у Telegram [${bookingNumber}]: ${fullCarLabel} (${client.name || fromName})`,
    data: newBooking,
  });

  // Notify Client
  await sendTelegramMsg(
    chatId,
    `🎉 <b>Вашу заявку успішно прийнято! [${bookingNumber}]</b>\n\n` +
    `🚗 <b>Авто:</b> ${fullCarLabel}${carPlate && carPlate !== '—' ? ` (${carPlate})` : ''}\n` +
    `🛣 <b>Пробіг:</b> ${carMileage.toLocaleString()} км\n` +
    `🛠 <b>Послуги:</b> ${newBooking.selectedServices.join(', ')}\n` +
    `📞 <b>Контакт:</b> ${contactText}\n` +
    `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n\n` +
    `Шеф-майстер V8 service зараз перевіряє вільний підйомник та надішле підтвердження прямо сюди в чат!\n` +
    `<i>Авто збережено у вашому гаражі — при наступному записі ви зможете обрати його в 1 клік або додати інше.</i>`,
    activeKeyboard
  );

  // Notify All Masters immediately
  await notifyAllMasters(
    `🚨 <b>НОВИЙ ЗАПИС З TELEGRAM! [${bookingNumber}]</b>\n\n` + formatBookingCard(newBooking),
    getBookingActionKeyboard(newBooking)
  );
}

// Main Telegram Update Handler
async function handleTelegramUpdate(update: any) {
  try {
    // 1. Handle Message
    if (update.message) {
      const msg = update.message;
      const chatId = msg.chat.id.toString();
      const fromName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || 'Клієнт';
      const username = msg.from?.username || '';
      const text = (msg.text || '').trim();
      const isMaster = isMasterUser(chatId);

      addEventLog({
        type: 'incoming_message',
        fromName,
        fromUsername: username,
        chatId,
        text: text || (msg.photo ? '[Фото техпаспорта/авто]' : '[Повідомлення]'),
      });

      // Find or initialize client in DB
      let client = clientsDb.find((c) => c.telegramId === chatId);
      if (!client) {
        client = {
          id: `client_${Date.now()}`,
          name: fromName,
          phone: '',
          telegramId: chatId,
          registeredAt: Date.now(),
          visitsCount: 0,
          totalSpent: '0 ₴',
          cars: [],
        };
        clientsDb.unshift(client);
      }

      const session = userSessions.get(chatId) || {};

      // Standard Ukrainian Reply Keyboard
      // Reply Keyboard: Master gets Master Dashboard by default, client gets client menu
      const clientKeyboard: any = {
        keyboard: [
          [{ text: '📅 Записатися на СТО' }, { text: '🚗 Моє авто та історія' }],
          [{ text: '⏰ Нагадування про ТО' }, { text: '🗺 Маршрут (Волинська, 65)' }],
          [{ text: '🔍 AI-діагностика' }, { text: '📞 Контакти СТО' }],
        ],
        resize_keyboard: true,
        persistent: true,
      };

      const activeKeyboard: any = isMaster ? masterReplyKeyboard : clientKeyboard;

      // Photos (VIN / Techpasport via Photo or uncompressed Image Document)
      const isImageDocument = Boolean(
        msg.document &&
        typeof msg.document.mime_type === 'string' &&
        msg.document.mime_type.startsWith('image/')
      );
      if ((msg.photo && msg.photo.length > 0) || isImageDocument) {
        const photoFileId = msg.photo && msg.photo.length > 0
          ? msg.photo[msg.photo.length - 1].file_id
          : msg.document.file_id;
        const captionText = (msg.caption || '').trim();

        await sendTelegramMsg(chatId, `⏳ <i>Аналізую фото техпаспорта та зчитую VIN-код...</i>`);

        const downloaded = await downloadTelegramPhotoAsBase64(photoFileId);
        if (!downloaded) {
          await sendTelegramMsg(
            chatId,
            `⚠️ Не вдалося завантажити фото з Telegram. Будь ласка, спробуйте надіслати ще раз або введіть 17-значний VIN-код текстом.`
          );
          return;
        }

        const scan = await extractVinFromImageBase64(downloaded.base64, downloaded.mimeType);
        if (!scan.vin) {
          await sendTelegramMsg(
            chatId,
            `⚠️ <b>Не вдалося чітко розпізнати 17-значний VIN-код на цьому фото.</b>\n` +
            (scan.reason ? `<i>${scan.reason}</i>\n\n` : '\n') +
            `💡 <b>Порада:</b> Зробіть чіткіше фото рядка <b>E (VIN)</b> у техпаспорті або таблички під лобовим склом, або надішліть 17 символів VIN-коду текстом.`
          );
          return;
        }

        const recognizedVin = scan.vin;
        const detectedDetails = [
          scan.brand && scan.model ? `${scan.brand} ${scan.model}` : scan.brand,
          scan.year ? `${scan.year} р.` : '',
          scan.plate ? `держномер ${scan.plate}` : '',
        ]
          .filter(Boolean)
          .join(', ');

        // Step 1/2 during booking flow
        if (session.step === 'book_car' || session.step === 'book_mileage') {
          session.bookingDraft = session.bookingDraft || {};
          session.bookingDraft.vinCode = recognizedVin;
          if (!session.bookingDraft.carBrand && scan.brand) {
            session.bookingDraft.carBrand = scan.brand;
            session.bookingDraft.carModel = scan.model || '';
          }
          if (!session.bookingDraft.carYear && scan.year) session.bookingDraft.carYear = scan.year;
          if (!session.bookingDraft.carPlate && scan.plate) session.bookingDraft.carPlate = scan.plate;

          const captionMileageMatch = captionText.match(/\d[\d\s]{2,8}/);
          const captionMileage = captionMileageMatch
            ? parseInt(captionMileageMatch[0].replace(/\s+/g, ''), 10)
            : NaN;

          if (!isNaN(captionMileage) && captionMileage > 0) {
            session.bookingDraft.carMileage = captionMileage;
            session.step = 'book_services';
            userSessions.set(chatId, session);
            await sendTelegramMsg(
              chatId,
              `📸 <b>Фото техпаспорта розпізнано!</b>\n🔍 <b>VIN-код:</b> <code>${recognizedVin}</code>` +
              (detectedDetails ? `\n🚘 <b>Дані авто:</b> ${detectedDetails}` : '') +
              `\n🛣 <b>Пробіг:</b> ${captionMileage.toLocaleString()} км`
            );
            const carLabel = [session.bookingDraft.carBrand, session.bookingDraft.carModel].filter(Boolean).join(' ') || 'Ваше авто';
            await sendBookingServicesPrompt(chatId, carLabel);
            return;
          }

          session.bookingDraft.carMileage = session.bookingDraft.carMileage || 140000;
          session.step = 'book_existing_mileage';
          userSessions.set(chatId, session);

          await sendTelegramMsg(
            chatId,
            `📸 <b>Фото техпаспорта розпізнано!</b>\n🔍 <b>VIN-код:</b> <code>${recognizedVin}</code>` +
            (detectedDetails ? `\n🚘 <b>Визначено з фото:</b> ${detectedDetails}` : '') +
            `\n\n🛣 Вкажіть <b>поточний пробіг</b> авто (у км, наприклад: <code>145000</code>) або натисніть кнопку нижче:`,
            {
              inline_keyboard: [
                [{ text: '⏭ Пропустити пробіг та обрати послуги', callback_data: 'book_keep_mileage' }],
              ],
            }
          );
          return;
        }

        // Editing VIN directly from client cabinet
        if (session.step === 'edit_field_vin') {
          userSessions.delete(chatId);
          if (client.cars.length > 0) {
            client.cars[0].vin = recognizedVin;
            if (scan.plate && (!client.cars[0].plate || client.cars[0].plate === '—')) client.cars[0].plate = scan.plate;
            if (scan.year && !client.cars[0].year) client.cars[0].year = scan.year;
          } else {
            client.cars.push({
              brand: scan.brand || 'Автомобіль',
              model: scan.model || '',
              year: scan.year || '',
              plate: scan.plate || '—',
              vin: recognizedVin,
              currentMileageKm: 140000,
              lastServiceMileageKm: 130000,
              lastServiceDate: new Date().toISOString().split('T')[0],
            });
          }
          await sendTelegramMsg(
            chatId,
            `📸 <b>VIN-код з фото збережено у профілі!</b>\n🔍 <code>${recognizedVin}</code>` +
            (detectedDetails ? `\n🚘 ${detectedDetails}` : '')
          );
          await sendClientCabinet(chatId);
          return;
        }

        // Outside booking flow: save or update car in client's garage
        const matchedExisting = client.cars.find((c) => c.vin && c.vin.toUpperCase() === recognizedVin);
        if (matchedExisting) {
          if (scan.plate && (!matchedExisting.plate || matchedExisting.plate === '—')) matchedExisting.plate = scan.plate;
          if (scan.year && !matchedExisting.year) matchedExisting.year = scan.year;
        } else if (client.cars.length > 0 && !client.cars[0].vin) {
          client.cars[0].vin = recognizedVin;
          if (scan.brand && client.cars[0].brand === 'Автомобіль') {
            client.cars[0].brand = scan.brand;
            client.cars[0].model = scan.model || client.cars[0].model;
          }
          if (scan.plate && (!client.cars[0].plate || client.cars[0].plate === '—')) client.cars[0].plate = scan.plate;
          if (scan.year && !client.cars[0].year) client.cars[0].year = scan.year;
        } else {
          client.cars.push({
            brand: scan.brand || 'Автомобіль',
            model: scan.model || '',
            year: scan.year || '',
            plate: scan.plate || '—',
            vin: recognizedVin,
            currentMileageKm: 140000,
            lastServiceMileageKm: 130000,
            lastServiceDate: new Date().toISOString().split('T')[0],
          });
        }

        await sendTelegramMsg(
          chatId,
          `📸 <b>Фото техпаспорта / VIN-коду успішно розпізнано!</b>\n\n` +
          `🔍 <b>VIN-код:</b> <code>${recognizedVin}</code>` +
          (detectedDetails ? `\n🚘 <b>Авто:</b> ${detectedDetails}` : '') +
          `\n\nДані збережені у вашому гаражі СТО «V8 service». Тепер можете одразу записатися на сервіс:`,
          {
            inline_keyboard: [
              [{ text: '📅 Записатися на СТО', callback_data: 'start_booking' }],
              [{ text: '🚗 Відкрити мій кабінет', callback_data: 'client_cabinet' }],
            ],
          }
        );
        return;
      }

      // Command: /start or Return to Main
      if (text === '/start' || text.toLowerCase() === 'головне меню' || text.toLowerCase() === 'меню') {
        userSessions.delete(chatId);

        const welcomeText =
          `👋 <b>Ласкаво просимо до офіційного бота автосервісу «V8 service»!</b> 🚗💨\n\n` +
          `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n` +
          `📞 <b>Телефон:</b> +380934712010\n` +
          `🕒 <b>Графік роботи:</b> Пн-Сб 09:00 - 20:00 (Нд: вихідний)\n\n` +
          `<i>Спеціалізоване обслуговування двигунів V6/V8, регламентне ТО, діагностика ходової та комп'ютерна діагностика.</i>\n\n` +
          (isMaster
            ? `👑 <b>Ви увійшли як Шеф-майстер СТО!</b>\nВам доступні кнопки швидкого керування: «📋 Всі заявки СТО», «👥 База клієнтів», «⏰ Нагадування про ТО» та «📊 Статистика СТО» на клавіатурі внизу!\n\n`
            : '') +
          `Оберіть необхідну дію в меню нижче:`;

        await sendTelegramMsg(chatId, welcomeText, activeKeyboard);
        return;
      }

      // Command: 🗺 Route / Map
      if (text === '🗺 Маршрут (Волинська, 65)' || text === '/map') {
        const mapText =
          `📍 <b>СТО «V8 service»</b>\n` +
          `м. Київ, Солом'янський район, <b>вул. Волинська, 65</b>\n` +
          `Координати для навігатора: <code>${stoSettings.coordinates.lat}, ${stoSettings.coordinates.lng}</code>\n\n` +
          `🚗 <b>Натисніть кнопку нижче</b>, щоб відкрити готовий маршрут від вашої поточної геопозиції у додатку Google Maps або Waze:`;

        await sendTelegramLocation(chatId, stoSettings.coordinates.lat, stoSettings.coordinates.lng);
        await sendTelegramMsg(chatId, mapText, {
          inline_keyboard: [
            [
              {
                text: '🗺 Прокласти маршрут у Google Maps',
                url: stoSettings.googleMapsUrl,
              },
            ],
            [
              {
                text: '📅 Записатися на візит',
                callback_data: 'start_booking',
              },
            ],
          ],
        });
        return;
      }

      // Command: 📞 Contacts
      if (text === '📞 Контакти СТО' || text === '/contacts') {
        const contactText =
          `🏢 <b>СТО «V8 service»</b>\n\n` +
          `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n` +
          `📞 <b>Прямий зв'язок:</b> <a href="tel:+380934712010">+380934712010</a>\n` +
          `💬 <b>Telegram майстра:</b> @V8_Service\n` +
          `🕒 <b>Графік:</b> Пн-Сб 09:00 - 20:00, Неділя — вихідний\n\n` +
          `🛠 <b>Послуги:</b>\n` +
          `• Планове ТО (заміна мастила та всіх фільтрів)\n` +
          `• Діагностика та ремонт підвіски на підйомнику\n` +
          `• Обслуговування гальмівних дисків та колодок\n` +
          `• Капітальний та поточний ремонт моторів (включаючи V6/V8)\n` +
          `• Комп'ютерна діагностика та електрообладнання`;

        await sendTelegramMsg(chatId, contactText, {
          inline_keyboard: [
            [{ text: '💬 Зв\'язатися з Ростиславом', url: 'https://t.me/V8_Service' }],
            [{ text: '📞 Зателефонувати (+380934712010)', callback_data: 'client_call_rostislav' }],
            [{ text: '🗺 Маршрут на карті', url: stoSettings.googleMapsUrl }],
            [{ text: '📅 Записатися онлайн', callback_data: 'start_booking' }],
          ],
        });
        return;
      }

      // Command: ⏰ Maintenance Reminder
      if (text === '⏰ Нагадування про ТО' || text === '/maintenance') {
        const car = client.cars[0] || {
          brand: 'Ваше авто',
          model: '',
          plate: '—',
          vin: 'Не вказано',
          currentMileageKm: 135000,
          lastServiceMileageKm: 126000,
          lastServiceDate: '2026-05-01',
          serviceIntervalKm: 10000,
        };

        const calc = computeMaintenance(car);

        const maintText =
          `⏰ <b>Розрахунок планового ТО на СТО «V8 service»</b>\n\n` +
          `🚗 <b>Автомобіль:</b> ${calc.carBrand} ${calc.carModel} (${calc.carPlate})\n` +
          `🔍 <b>VIN-код:</b> <code>${calc.vinCode}</code>\n` +
          `🛣 <b>Поточний пробіг:</b> ${calc.currentMileage.toLocaleString()} км\n` +
          `⏮ <b>Останній сервіс:</b> ${calc.lastServiceMileage.toLocaleString()} км (${calc.lastServiceDate})\n\n` +
          `📊 <b>Залишок до заміни мастила:</b> ${
            calc.remainingKm > 0 ? `~${calc.remainingKm.toLocaleString()} км (${calc.daysRemaining} дн.)` : '⚠️ ПОТРІБНО ТЕРМІНОВО!'
          }\n` +
          `📅 <b>Рекомендована дата візиту:</b> до ${calc.estimatedNextDate}\n\n` +
          `🔧 <b>Обов'язкові процедури:</b>\n` +
          calc.recommendedActions.map((a) => `• ${a}`).join('\n');

        await sendTelegramMsg(chatId, maintText, {
          inline_keyboard: [
            [{ text: '📅 Записатися на заміну мастила', callback_data: 'start_booking' }],
            [{ text: '🗺 Маршрут до СТО', url: stoSettings.googleMapsUrl }],
          ],
        });
        return;
      }

      // Command: 🚗 My Car & Cabinet
      if (text === '🚗 Моє авто та історія' || text === '/mycar' || text === '/cabinet' || text === 'особистий кабінет') {
        await sendClientCabinet(chatId);
        return;
      }

      // ---------------------------------------------------------
      // Client Self-Editing Profile Steps
      // ---------------------------------------------------------
      if (session.step === 'edit_field_name' && text !== 'Головне меню') {
        client.name = text.trim();
        userSessions.delete(chatId);
        await sendTelegramMsg(chatId, `✅ <b>Ваше ім'я успішно оновлено на:</b> <b>${client.name}</b>`);
        await sendClientCabinet(chatId);
        return;
      }

      if (session.step === 'edit_field_phone' && text !== 'Головне меню') {
        client.phone = text.trim();
        userSessions.delete(chatId);
        await sendTelegramMsg(chatId, `✅ <b>Номер телефону успішно збережено:</b> <b>${client.phone}</b>`);
        await sendClientCabinet(chatId);
        return;
      }

      if (session.step === 'edit_field_car' && text !== 'Головне меню') {
        if (client.cars.length > 0) {
          client.cars[0].brand = text.trim();
        } else {
          client.cars.push({
            brand: text.trim(),
            model: '',
            year: '',
            plate: '—',
            vin: 'WBAFE81090L' + Math.floor(100000 + Math.random() * 900000),
            currentMileageKm: 120000,
            lastServiceMileageKm: 110000,
            lastServiceDate: new Date().toISOString().split('T')[0],
            serviceIntervalKm: 10000,
          });
        }
        userSessions.delete(chatId);
        await sendTelegramMsg(chatId, `✅ <b>Автомобіль успішно збережено:</b> <b>${text.trim()}</b>`);
        await sendClientCabinet(chatId);
        return;
      }

      if (session.step === 'edit_field_mileage' && text !== 'Головне меню') {
        const num = parseInt(text.replace(/\D/g, ''), 10);
        if (!isNaN(num) && num > 0) {
          if (client.cars.length > 0) {
            client.cars[0].currentMileageKm = num;
          } else {
            client.cars.push({
              brand: 'Автомобіль V8',
              model: '',
              year: '',
              plate: '—',
              vin: 'Не вказано',
              currentMileageKm: num,
              lastServiceMileageKm: num - 8000,
              lastServiceDate: new Date().toISOString().split('T')[0],
              serviceIntervalKm: 10000,
            });
          }
          userSessions.delete(chatId);
          await sendTelegramMsg(chatId, `✅ <b>Поточний пробіг оновлено на:</b> <b>${num.toLocaleString()} км</b>`);
          await sendClientCabinet(chatId);
        } else {
          await sendTelegramMsg(chatId, `⚠️ Будь ласка, введіть число (наприклад: <code>145000</code>):`);
        }
        return;
      }

      if (session.step === 'edit_field_vin' && text !== 'Головне меню') {
        const cleanVin = text.trim().toUpperCase();
        if (client.cars.length > 0) {
          client.cars[0].vin = cleanVin;
        } else {
          client.cars.push({
            brand: 'Автомобіль',
            model: '',
            year: '',
            plate: '—',
            vin: cleanVin,
            currentMileageKm: 120000,
            lastServiceMileageKm: 110000,
            lastServiceDate: new Date().toISOString().split('T')[0],
            serviceIntervalKm: 10000,
          });
        }
        userSessions.delete(chatId);
        await sendTelegramMsg(chatId, `✅ <b>VIN-код успішно оновлено:</b> <code>${cleanVin}</code>`);
        await sendClientCabinet(chatId);
        return;
      }

      // ---------------------------------------------------------
      // Master CRM Management Steps
      // ---------------------------------------------------------
      if (session.step === 'master_edit_mileage' && text !== 'Головне меню') {
        const target = clientsDb.find((c) => c.id === session.targetClientId);
        const num = parseInt(text.replace(/\D/g, ''), 10);
        if (target && !isNaN(num)) {
          if (target.cars.length > 0) target.cars[0].currentMileageKm = num;
          userSessions.delete(chatId);
          await sendTelegramMsg(chatId, `✅ <b>Пробіг для ${target.name} оновлено на ${num.toLocaleString()} км!</b>`);
          await sendMasterClientCard(chatId, target.id);
        }
        return;
      }

      if (session.step === 'master_edit_note' && text !== 'Головне меню') {
        const target = clientsDb.find((c) => c.id === session.targetClientId);
        if (target) {
          target.notes = text.trim();
          userSessions.delete(chatId);
          await sendTelegramMsg(chatId, `✅ <b>Нотатку для ${target.name} збережено!</b>`);
          await sendMasterClientCard(chatId, target.id);
        }
        return;
      }

      if (session.step === 'master_add_client_name' && text !== 'Головне меню') {
        session.bookingDraft = { carBrand: text.trim() };
        session.step = 'master_add_client_phone';
        userSessions.set(chatId, session);
        await sendTelegramMsg(
          chatId,
          `👤 Клієнт: <b>${text.trim()}</b>\n\n<b>Крок 2/3:</b> Введіть <b>номер телефону</b> клієнта (наприклад: <code>+380671234567</code>):`
        );
        return;
      }

      if (session.step === 'master_add_client_phone' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        session.bookingDraft.clientPhone = text.trim();
        session.step = 'master_add_client_car';
        userSessions.set(chatId, session);
        await sendTelegramMsg(
          chatId,
          `📞 Телефон: <b>${text.trim()}</b>\n\n<b>Крок 3/3:</b> Вкажіть <b>марку авто, пробіг та VIN</b> (наприклад: <code>BMW X5 2016, 142000 км, VIN: WBAFE81090L...</code>):`
        );
        return;
      }

      if (session.step === 'master_add_client_car' && text !== 'Головне меню') {
        const draft = session.bookingDraft || {};
        const parsedMileage = parseInt(text.replace(/\D/g, ''), 10);
        const newClient: ClientProfile = {
          id: `client_${Date.now()}`,
          name: draft.carBrand || 'Новий клієнт',
          phone: draft.clientPhone || '+380934712010',
          telegramId: 'manual_' + Date.now().toString().slice(-4),
          registeredAt: Date.now(),
          visitsCount: 1,
          totalSpent: '0 ₴',
          notes: 'Додано шеф-майстром через Telegram-бот',
          cars: [
            {
              brand: text.trim(),
              model: '',
              year: '',
              plate: '—',
              vin: 'WBAFE81090L' + Math.floor(100000 + Math.random() * 900000),
              currentMileageKm: !isNaN(parsedMileage) && parsedMileage > 1000 ? parsedMileage : 120000,
              lastServiceMileageKm: !isNaN(parsedMileage) && parsedMileage > 1000 ? parsedMileage : 120000,
              lastServiceDate: new Date().toISOString().split('T')[0],
              serviceIntervalKm: 10000,
            },
          ],
        };

        clientsDb.unshift(newClient);
        userSessions.delete(chatId);
        await sendTelegramMsg(chatId, `🎉 <b>Клієнта ${newClient.name} успішно додано до бази СТО V8 service!</b>`);
        await sendMasterClientCard(chatId, newClient.id);
        return;
      }

      // Master: Adding another Master Telegram Chat ID (interactive input)
      if (session.step === 'master_add_id_input' && text !== 'Головне меню') {
        if (!isMaster) {
          userSessions.delete(chatId);
          return;
        }
        const cleanedId = text.replace(/[^\d-]/g, '').trim();
        if (!cleanedId || cleanedId.length < 5) {
          await sendTelegramMsg(
            chatId,
            `⚠️ Некоректний формат ID. Введіть числовий Telegram Chat ID (наприклад: <code>123456789</code>) або натисніть «Головне меню»:`
          );
          return;
        }

        userSessions.delete(chatId);
        const existing = getMasterChatIds();
        if (!existing.includes(cleanedId)) {
          stoSettings.masterChatIds = [...existing, cleanedId];
          await sendTelegramMsg(
            chatId,
            `✅ <b>Додано нового майстра!</b>\nTelegram ID <code>${cleanedId}</code> тепер має повний доступ до «👑 Пульта майстра» та отримуватиме всі нові заявки.\n\n<i>Якщо новий майстер вже натискав /start у боті, пульт майстра йому вже активовано.</i>`,
            masterReplyKeyboard
          );
          // Send welcome master panel to the newly added master
          await sendTelegramMsg(
            cleanedId,
            `👑 <b>Вам надано права Майстра СТО «V8 service»!</b>\n\nВідтепер сюди приходитимуть усі нові заявки клієнтів, а внизу доступна панель керування боксами та базою клієнтів.`,
            masterReplyKeyboard
          );
        } else {
          await sendTelegramMsg(
            chatId,
            `ℹ️ Telegram ID <code>${cleanedId}</code> вже є у списку майстрів СТО V8 service.`,
            masterReplyKeyboard
          );
        }
        await sendMasterAccountsMenu(chatId);
        return;
      }

      // Master Command: /addmaster <ID>
      if (text.startsWith('/addmaster')) {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця команда доступна лише адміністрації СТО V8 service.`);
          return;
        }
        const rawId = text.replace('/addmaster', '').trim().replace(/[^\d-]/g, '');
        if (!rawId || rawId.length < 5) {
          userSessions.set(chatId, { step: 'master_add_id_input' });
          await sendTelegramMsg(
            chatId,
            `👤 <b>Додавання другого пульта майстра</b>\n\nВведіть числовий Telegram Chat ID нового майстра (наприклад: <code>987654321</code>).\n<i>Дізнатися свій ID можна через бота @userinfobot.</i>`
          );
          return;
        }
        const existing = getMasterChatIds();
        if (!existing.includes(rawId)) {
          stoSettings.masterChatIds = [...existing, rawId];
          await sendTelegramMsg(
            chatId,
            `✅ <b>Telegram ID <code>${rawId}</code> додано до пульту майстра СТО «V8 service»!</b>`,
            masterReplyKeyboard
          );
          await sendTelegramMsg(
            rawId,
            `👑 <b>Вам надано права Майстра СТО «V8 service»!</b>\n\nВідтепер сюди приходитимуть усі нові заявки клієнтів, а внизу доступна панель керування боксами та базою клієнтів.`,
            masterReplyKeyboard
          );
        } else {
          await sendTelegramMsg(chatId, `ℹ️ ID <code>${rawId}</code> вже підключений як майстер.`);
        }
        await sendMasterAccountsMenu(chatId);
        return;
      }

      // Master Command: 👤 Майстри СТО (Додати ID)
      if (text === '👤 Майстри СТО (Додати ID)' || text === '/masters') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця команда доступна лише адміністрації СТО V8 service.`);
          return;
        }
        await sendMasterAccountsMenu(chatId);
        return;
      }

      // Command: 🔍 AI-диагностика
      if (text === '🔍 AI-діагностика' || text === '/diagnose') {
        userSessions.set(chatId, { step: 'waiting_ai' });
        await sendTelegramMsg(
          chatId,
          `🔍 <b>Штучний інтелект діагностики авто «V8 service»</b>\n\n` +
          `Опишіть у вільному форматі симптоми або поведінку автомобіля (наприклад:\n` +
          `<i>«Стукіт спереду справа при проїзді нерівностей»</i> або\n` +
          `<i>«Свист ременя при холодному запуску та плавають оберти»</i>).\n\n` +
          `Наш AI-майстер проаналізує проблему та підкаже ступінь безпеки та орієнтовну причину:`,
          {
            keyboard: [[{ text: 'Головне меню' }]],
            resize_keyboard: true,
          }
        );
        return;
      }

      // If user was waiting for AI symptoms
      if (session.step === 'waiting_ai' && text !== 'Головне меню') {
        userSessions.delete(chatId);

        await sendTelegramMsg(chatId, `⏳ <i>Шеф-майстер V8 service аналізує симптоми... Зачекайте декілька секунд.</i>`);

        try {
          const userCar = client.cars[0];
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Авто: ${userCar ? `${userCar.brand} ${userCar.model}` : 'Автомобіль'}\nСимптоми: "${text}"\n\nНадай технічний висновок українською мовою: ймовірні несправності, чи безпечно їхати, і порадь процедуру на СТО V8 service на вул. Волинська, 65.`,
                  },
                ],
              },
            ],
            config: {
              systemInstruction: `Ти досвідчений шеф-майстер автосервісу «V8 service» (вул. Волинська, 65, Київ). Спілкуйся українською мовою, структуровано, доброзичливо та фахово.`,
            },
          });

          const replyText = response.text || 'Радимо пройти діагностику ходової або комп\'ютерну діагностику на СТО V8 service.';

          await sendTelegramMsg(
            chatId,
            `🔧 <b>Висновок майстра СТО «V8 service»:</b>\n\n${replyText}\n\n📍 <i>Чекаємо на огляд: м. Київ, вул. Волинська, 65. Тел: +380934712010</i>`,
            {
              inline_keyboard: [
                [{ text: '📅 Записатися на діагностику', callback_data: 'start_booking' }],
                [{ text: '🗺 Маршрут до СТО', url: stoSettings.googleMapsUrl }],
              ],
            }
          );
        } catch (err: any) {
          await sendTelegramMsg(
            chatId,
            `🔍 <b>Попередня оцінка:</b> За вказаними ознаками рекомендуємо провести комплексний огляд на підйомнику СТО V8 service (вул. Волинська, 65).`,
            activeKeyboard
          );
        }
        return;
      }

      // Command: 👑 Master Dashboard
      if (text === '👑 Пульт майстра' || text === '/master' || text === '/admin') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця команда доступна лише адміністрації СТО V8 service.`);
          return;
        }

        const pendingBookings = stoBookings.filter(
          (b) => b.status === 'new' || b.status === 'confirmed' || b.status === 'in_progress'
        );

        let dashText =
          `👑 <b>Пульт шеф-майстра СТО «V8 service»</b>\n\n` +
          `📊 <b>Поточний стан автосервісу:</b>\n` +
          `• Активних заявок: <b>${pendingBookings.length}</b>\n` +
          `• Всього заявок у системі: <b>${stoBookings.length}</b>\n` +
          `• Клієнтів у базі даних: <b>${clientsDb.length}</b>\n\n` +
          `👇 <b>Оберіть дію:</b>`;

        await sendTelegramMsg(chatId, dashText, {
          inline_keyboard: [
            [
              { text: `📋 Всі заявки СТО (${stoBookings.length})`, callback_data: 'master_list_all' },
              { text: `👥 База клієнтів (${clientsDb.length})`, callback_data: 'master_clients' },
            ],
            [
              { text: '⏰ Нагадування про ТО', callback_data: 'master_maintenance' },
              { text: '📊 Детальна статистика', callback_data: 'master_stats' },
            ],
            [
              { text: `👤 Майстри СТО (${getMasterChatIds().length} ID · Додати)`, callback_data: 'master_accounts' },
            ],
          ],
        });

        // Switch bottom keyboard to Master Navigation
        await sendTelegramMsg(chatId, '⚙️ <i>Клавіатуру перемкнуто на режим майстра:</i>', masterReplyKeyboard);
        return;
      }

      // Command: 📋 All Bookings
      if (text === '📋 Всі заявки СТО' || text === '📋 Всі заявки' || text === '/orders') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця команда доступна лише адміністрації СТО V8 service.`);
          return;
        }
        await sendMasterBookingsList(chatId);
        return;
      }

      // Command: 👥 Clients Database
      if (text === '👥 База клієнтів' || text === '/clients') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця команда доступна лише адміністрації СТО V8 service.`);
          return;
        }
        await sendMasterClientsList(chatId);
        return;
      }

      // Command: 📊 STO Statistics
      if (text === '📊 Статистика СТО' || text === '/stats') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця команда доступна лише адміністрації СТО V8 service.`);
          return;
        }
        await sendMasterStatsMessage(chatId);
        return;
      }

      // Command: 🔙 Switch back to Client Menu
      if (text === '🔙 Меню клієнта') {
        const clientWithMasterKey: any = {
          keyboard: [
            [{ text: '👑 Пульт майстра' }],
            [{ text: '📅 Записатися на СТО' }, { text: '🚗 Моє авто та історія' }],
            [{ text: '⏰ Нагадування про ТО' }, { text: '🗺 Маршрут (Волинська, 65)' }],
            [{ text: '🔍 AI-діагностика' }, { text: '📞 Контакти СТО' }],
          ],
          resize_keyboard: true,
          persistent: true,
        };

        await sendTelegramMsg(
          chatId,
          `🔄 Ви перемкнулися на звичайне клієнтське меню. Для повернення до керування замовленнями та базою клієнтів натисніть кнопку «👑 Пульт майстра»!`,
          clientWithMasterKey
        );
        return;
      }

      // Step-by-Step Booking via Telegram (returning clients get saved-car choice)
      if (text === '📅 Записатися на СТО' || text === '/book') {
        await startTelegramBookingFlow(chatId, client);
        return;
      }

      // Booking Step (existing car): update mileage -> Services
      if (session.step === 'book_existing_mileage' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        const firstNumMatch = text.match(/\d[\d\s]{0,8}/);
        const parsedNum = firstNumMatch ? parseInt(firstNumMatch[0].replace(/\s+/g, ''), 10) : NaN;
        if (!isNaN(parsedNum) && parsedNum > 0) {
          session.bookingDraft.carMileage = parsedNum;
        }
        session.step = 'book_services';
        userSessions.set(chatId, session);

        const carLabel = [session.bookingDraft.carBrand, session.bookingDraft.carModel].filter(Boolean).join(' ') || 'Ваше авто';
        await sendBookingServicesPrompt(chatId, carLabel);
        return;
      }

      // Booking Step 1 -> Step 2 (Mileage / VIN) for a new car
      if (session.step === 'book_car' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        const tokens = text.trim().split(/\s+/);
        session.bookingDraft.carBrand = tokens[0] || text.trim();
        session.bookingDraft.carModel = tokens.slice(1).join(' ');
        session.bookingDraft.existingCarIndex = undefined;
        session.step = 'book_mileage';
        userSessions.set(chatId, session);

        await sendTelegramMsg(
          chatId,
          `✅ Нове авто: <b>${text.replace(/[<>&]/g, '')}</b>\n\n` +
          `<b>Крок 2/4:</b> Вкажіть <b>поточний пробіг</b> (км) та держномер або VIN-код (можна надіслати фото техпаспорта у відповідь):\n` +
          `<i>Наприклад: 145000 км, AA1234BC</i>`
        );
        return;
      }

      // Booking Step 2 -> Step 3 (Services)
      if (session.step === 'book_mileage' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        const vinMatch = text.toUpperCase().match(/[A-HJ-NPR-Z0-9]{17}/);
        const plateMatch = text.toUpperCase().match(/[A-ZА-ЯІЇЄ]{2}\s?\d{4}\s?[A-ZА-ЯІЇЄ]{2}/);
        if (vinMatch) session.bookingDraft.vinCode = vinMatch[0];
        if (plateMatch) session.bookingDraft.carPlate = plateMatch[0];

        // Extract mileage cleanly (ignoring digits inside plate or VIN)
        let mileageSource = text;
        if (vinMatch) mileageSource = mileageSource.replace(new RegExp(vinMatch[0], 'i'), '');
        if (plateMatch) mileageSource = mileageSource.replace(new RegExp(plateMatch[0], 'i'), '');
        const firstNumMatch = mileageSource.match(/\d[\d\s]{0,8}/);
        const parsedNum = firstNumMatch ? parseInt(firstNumMatch[0].replace(/\s+/g, ''), 10) : NaN;
        session.bookingDraft.carMileage = !isNaN(parsedNum) && parsedNum > 0 ? parsedNum : 140000;

        session.step = 'book_services';
        userSessions.set(chatId, session);

        const carLabel = [session.bookingDraft.carBrand, session.bookingDraft.carModel].filter(Boolean).join(' ') || 'Ваше авто';
        await sendBookingServicesPrompt(chatId, carLabel);
        return;
      }

      // Booking Step 3 -> Step 4 (Phone & Preferred Time)
      if (session.step === 'book_services' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        session.bookingDraft.selectedServices = [text];
        session.step = 'book_contact';
        userSessions.set(chatId, session);

        await sendBookingContactPrompt(chatId, client);
        return;
      }

      // Booking Step 4 -> Finalize
      if (session.step === 'book_contact' && text !== 'Головне меню') {
        const draft = session.bookingDraft || {};
        await finalizeTelegramBooking(chatId, fromName, client, draft, text, activeKeyboard);
        return;
      }

      // Default fallback
      await sendTelegramMsg(
        chatId,
        `👋 Дякуємо за повідомлення! СТО «V8 service» (Київ, вул. Волинська, 65) працює для вас.\nОберіть пункт меню або напишіть запитання:`,
        activeKeyboard
      );
    }

    // 2. Handle Inline Button Callback Query
    if (update.callback_query) {
      const cb = update.callback_query;
      const data = cb.data || '';
      const chatId = cb.message?.chat?.id;
      const chatIdStr = String(chatId || '');
      const messageId = cb.message?.message_id;
      const cbFromName = [cb.from?.first_name, cb.from?.last_name].filter(Boolean).join(' ') || 'Клієнт';
      const isMaster = isMasterUser(chatIdStr);

      let cbClient = clientsDb.find((c) => c.telegramId === chatIdStr);
      if (!cbClient && chatIdStr) {
        cbClient = {
          id: `client_${Date.now()}`,
          name: cbFromName,
          phone: '',
          telegramId: chatIdStr,
          registeredAt: Date.now(),
          visitsCount: 0,
          totalSpent: '0 ₴',
          cars: [],
        };
        clientsDb.unshift(cbClient);
      }

      const cbClientKeyboard: any = {
        keyboard: [
          [{ text: '📅 Записатися на СТО' }, { text: '🚗 Моє авто та історія' }],
          [{ text: '⏰ Нагадування про ТО' }, { text: '🗺 Маршрут (Волинська, 65)' }],
          [{ text: '🔍 AI-діагностика' }, { text: '📞 Контакти СТО' }],
        ],
        resize_keyboard: true,
        persistent: true,
      };
      const cbActiveKeyboard = isMaster ? masterReplyKeyboard : cbClientKeyboard;

      addEventLog({
        type: 'callback_query',
        chatId,
        text: `Натиснуто кнопку: ${data}`,
      });

      // Quick answer popup
      if (stoSettings.clientBotToken) {
        fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/answerCallbackQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callback_query_id: cb.id, text: 'Дію виконано!' }),
        }).catch(() => {});
      }

      if (data === 'start_booking' && cbClient) {
        await startTelegramBookingFlow(chatIdStr, cbClient);
        return;
      }

      // Returning client picked a previously saved car
      if (data.startsWith('book_select_car:') && cbClient) {
        const carIdx = parseInt(data.replace('book_select_car:', ''), 10);
        const chosenCar = !isNaN(carIdx) ? cbClient.cars[carIdx] : undefined;
        if (!chosenCar) {
          await startTelegramBookingFlow(chatIdStr, cbClient);
          return;
        }

        const carLabel = [chosenCar.brand, chosenCar.model].filter(Boolean).join(' ');
        const currentKm = chosenCar.currentMileageKm || 140000;

        userSessions.set(chatIdStr, {
          step: 'book_existing_mileage',
          bookingDraft: {
            carBrand: chosenCar.brand,
            carModel: chosenCar.model || '',
            carYear: chosenCar.year || '',
            carPlate: chosenCar.plate || '',
            carMileage: currentKm,
            vinCode: chosenCar.vin || '',
            existingCarIndex: carIdx,
          },
        });

        await sendTelegramMsg(
          chatIdStr,
          `✅ Обрано збережене авто: <b>${carLabel}</b>` +
          (chosenCar.plate && chosenCar.plate !== '—' ? ` (<code>${chosenCar.plate}</code>)` : '') +
          `\n\n🛣 Останній збережений пробіг: <b>${currentKm.toLocaleString()} км</b>.\n` +
          `Введіть <b>актуальний пробіг</b> (у км) або натисніть кнопку нижче, щоб залишити без змін:`,
          {
            inline_keyboard: [
              [
                {
                  text: `✅ Залишити ${currentKm.toLocaleString()} км`,
                  callback_data: 'book_keep_mileage',
                },
              ],
            ],
          }
        );
        return;
      }

      if (data === 'book_keep_mileage') {
        const session = userSessions.get(chatIdStr) || {};
        session.bookingDraft = session.bookingDraft || {};
        session.step = 'book_services';
        userSessions.set(chatIdStr, session);
        const carLabel = [session.bookingDraft.carBrand, session.bookingDraft.carModel].filter(Boolean).join(' ') || 'Ваше авто';
        await sendBookingServicesPrompt(chatIdStr, carLabel);
        return;
      }

      // Returning client chose to add another car
      if (data === 'book_new_car') {
        userSessions.set(chatIdStr, {
          step: 'book_car',
          bookingDraft: {},
        });
        await sendTelegramMsg(
          chatIdStr,
          `➕ <b>Додаємо інше авто до вашого гаража</b>\n\n` +
          `<b>Крок 1/4:</b> Введіть <b>марку, модель та рік випуску</b> нового авто (наприклад: <code>Audi Q7 2019</code>):`,
          {
            keyboard: [[{ text: 'Головне меню' }]],
            resize_keyboard: true,
          }
        );
        return;
      }

      if ((data.startsWith('book_svc:') || data.startsWith('book_pick_service:')) && cbClient) {
        const rawKey = data.startsWith('book_svc:')
          ? data.replace('book_svc:', '').trim()
          : data.replace('book_pick_service:', '').trim();
        const serviceName = BOOKING_SERVICE_LABELS[rawKey] || rawKey;
        const session = userSessions.get(chatIdStr) || {};
        session.bookingDraft = session.bookingDraft || {};
        session.bookingDraft.selectedServices = [serviceName];
        session.step = 'book_contact';
        userSessions.set(chatIdStr, session);
        await sendBookingContactPrompt(chatIdStr, cbClient);
        return;
      }

      if (data === 'book_confirm_saved_contact' && cbClient) {
        const session = userSessions.get(chatIdStr) || {};
        const draft = session.bookingDraft || {};
        if (!draft.carBrand) {
          await startTelegramBookingFlow(chatIdStr, cbClient);
          return;
        }
        const contactText = `${cbClient.phone || '+380934712010'} (найближчий час)`;
        await finalizeTelegramBooking(chatIdStr, cbFromName, cbClient, draft, contactText, cbActiveKeyboard);
        return;
      }

      if (data === 'send_vin_info') {
        await sendTelegramMsg(
          chatId,
          `📸 Просто надішліть фото техпаспорта або наклейки з VIN-кодом у цей чат — система автоматично його розпізнає!`
        );
        return;
      }

      if (data === 'master_accounts') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця функція доступна лише майстрам СТО V8 service.`);
          return;
        }
        await sendMasterAccountsMenu(chatId);
        return;
      }

      if (data === 'master_add_id') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця функція доступна лише майстрам СТО V8 service.`);
          return;
        }
        userSessions.set(chatIdStr, { step: 'master_add_id_input' });
        await sendTelegramMsg(
          chatId,
          `➕ <b>Додавання нового пульта майстра</b>\n\n` +
          `Надішліть числовий <b>Telegram Chat ID</b> другого акаунта (наприклад: <code>987654321</code>).\n` +
          `<i>Підказка: відкрийте @userinfobot з другого телефону — він миттєво покаже цифри ID.</i>`,
          {
            keyboard: [[{ text: 'Головне меню' }]],
            resize_keyboard: true,
          }
        );
        return;
      }

      if (data.startsWith('master_remove_id:')) {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця функція доступна лише майстрам СТО V8 service.`);
          return;
        }
        const targetId = data.replace('master_remove_id:', '').trim();
        const primaryId = (stoSettings.masterChatId || '6719507893').trim();
        if (targetId === primaryId) {
          await sendTelegramMsg(chatId, `⚠️ Основний ID шеф-майстра (<code>${primaryId}</code>) не можна видалити.`);
        } else {
          stoSettings.masterChatIds = getMasterChatIds().filter((id) => id !== targetId);
          await sendTelegramMsg(chatId, `🗑 Telegram ID <code>${targetId}</code> видалено зі списку майстрів.`);
        }
        await sendMasterAccountsMenu(chatId);
        return;
      }

      if (data === 'master_stats') {
        if (!isMaster) {
          await sendTelegramMsg(chatId, `⛔ Ця функція доступна лише майстрам СТО V8 service.`);
          return;
        }
        await sendMasterStatsMessage(chatId);
        return;
      }

      if (data === 'master_list_all') {
        await sendMasterBookingsList(chatId);
        return;
      }

      if (data === 'master_clients') {
        await sendMasterClientsList(chatId);
        return;
      }

      if (data === 'master_maintenance') {
        const alerts: string[] = [];
        clientsDb.forEach((client) => {
          client.cars.forEach((car) => {
            const calc = computeMaintenance(car);
            if (calc.status === 'overdue' || calc.status === 'soon') {
              alerts.push(
                `• <b>${client.name}</b> (${client.phone})\n  🚘 ${car.brand} ${car.model}\n  ${calc.status === 'overdue' ? '🔴 Прострочено ТО на ' + Math.abs(calc.remainingKm) + ' км' : '🟡 До ТО: ~' + calc.remainingKm + ' км'}`
              );
            }
          });
        });

        const alertText = alerts.length > 0
          ? `⏰ <b>Клієнти, яким необхідне планове ТО:</b>\n\n${alerts.join('\n\n')}`
          : `⏰ <b>Всі клієнти обслуговані вчасно!</b>`;

        await sendTelegramMsg(chatId, alertText, {
          inline_keyboard: [
            [{ text: '⏰ Надіслати нагадування всім клієнтам', callback_data: 'master_remind_all' }],
            [{ text: '📋 До списку заявок СТО', callback_data: 'master_list_all' }],
          ],
        });
        return;
      }

      if (data === 'master_remind_all') {
        let sentCount = 0;
        for (const client of clientsDb) {
          for (const car of client.cars) {
            const calc = computeMaintenance(car);
            if (calc.status === 'overdue' || calc.status === 'soon') {
              sentCount++;
              if (client.telegramId && !String(client.telegramId).includes('sim')) {
                sendTelegramMsg(
                  client.telegramId,
                  `⏰ <b>Нагадування про планове ТО на СТО «V8 service»</b>\n\nШановний(а) ${client.name}!\nДля вашого автомобіля ${car.brand} ${car.model} настав час заміни мастила та фільтрів.\nЧекаємо вас: м. Київ, вул. Волинська, 65.\nТел: +380934712010`,
                  {
                    inline_keyboard: [
                      [{ text: '📅 Записатися на ТО зараз', callback_data: 'start_booking' }],
                      [{ text: '🗺 Маршрут до СТО', url: stoSettings.googleMapsUrl }],
                    ],
                  }
                );
              }
            }
          }
        }
        await sendTelegramMsg(chatId, `✅ <b>Надіслано сповіщення ${sentCount} клієнтам!</b>`, {
          inline_keyboard: [[{ text: '👥 База клієнтів', callback_data: 'master_clients' }]],
        });
        return;
      }

      if (data === 'client_cabinet') {
        await sendClientCabinet(chatId);
        return;
      }

      if (data === 'client_edit_menu') {
        await sendClientEditMenu(chatId);
        return;
      }

      if (data.startsWith('client_edit_field:')) {
        const field = data.replace('client_edit_field:', '');
        userSessions.set(chatId.toString(), { step: 'edit_field_' + field });

        const promptLabels: Record<string, string> = {
          name: "👤 Введіть ваше нове <b>ім'я та прізвище</b>:",
          phone: "📱 Введіть ваш новий <b>номер телефону</b> (наприклад: <code>+380934712010</code>):",
          car: "🚘 Введіть <b>марку та модель вашого авто</b> (наприклад: <code>BMW X5 4.8i V8 2015</code>):",
          mileage: "🛣 Введіть <b>поточний пробіг авто</b> (число у км, наприклад: <code>145000</code>):",
          vin: "🔢 Введіть 17-значний <b>VIN-код</b> вашого авто (або надішліть фото техпаспорта):",
        };

        await sendTelegramMsg(chatId, promptLabels[field] || 'Введіть нове значення:');
        return;
      }

      if (data === 'client_full_history') {
        await sendClientFullHistory(chatId);
        return;
      }

      if (data === 'client_call_rostislav') {
        await sendTelegramContact(chatId, '+380934712010', 'Ростислав', 'V8 service');
        await sendTelegramMsg(
          chatId,
          `📞 <b>Шеф-майстер Ростислав · СТО «V8 service»</b>\n\n` +
          `📱 <b>Телефон (натисніть для дзвінка):</b> +380934712010\n` +
          `💬 <b>Telegram:</b> @V8_Service\n` +
          `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n` +
          `🕒 <b>Графік:</b> Пн-Сб 09:00 - 20:00 (Нд: вихідний)\n\n` +
          `<i>Натисніть на контакт вище або номер +380934712010, щоб зателефонувати прямо зараз.</i>`,
          {
            inline_keyboard: [
              [{ text: '💬 Написати Ростиславу (@V8_Service)', url: 'https://t.me/V8_Service' }],
              [{ text: '🗺 Маршрут до СТО', url: stoSettings.googleMapsUrl }],
              [{ text: '🔙 Назад до кабінету', callback_data: 'client_cabinet' }],
            ],
          }
        );
        return;
      }

      if (data === 'open_map') {
        await sendTelegramLocation(chatId, stoSettings.coordinates.lat, stoSettings.coordinates.lng);
        await sendTelegramMsg(chatId, `📍 СТО «V8 service» (Київ, вул. Волинська, 65):`, {
          inline_keyboard: [[{ text: '🗺 Відкрити у Google Maps', url: stoSettings.googleMapsUrl }]],
        });
        return;
      }

      // Master client management callbacks
      if (data.startsWith('master_client_view:')) {
        const cId = data.replace('master_client_view:', '');
        await sendMasterClientCard(chatId, cId);
        return;
      }

      if (data.startsWith('master_client_delete:')) {
        const cId = data.replace('master_client_delete:', '');
        const idx = clientsDb.findIndex((c) => c.id === cId);
        if (idx !== -1) {
          const removed = clientsDb.splice(idx, 1)[0];
          await sendTelegramMsg(chatId, `🗑 <b>Клієнта ${removed.name} видалено з бази СТО.</b>`);
          await sendMasterClientsList(chatId);
        } else {
          await sendTelegramMsg(chatId, `❌ Клієнта не знайдено.`);
        }
        return;
      }

      if (data.startsWith('master_client_edit:')) {
        const parts = data.replace('master_client_edit:', '').split(':');
        const field = parts[0];
        const cId = parts[1];
        userSessions.set(chatId.toString(), { step: 'master_edit_' + field, targetClientId: cId });
        if (field === 'mileage') {
          await sendTelegramMsg(chatId, `🛣 Введіть <b>новий пробіг</b> для клієнта (у км, наприклад: <code>150000</code>):`);
        } else {
          await sendTelegramMsg(chatId, `📝 Введіть текст <b>нотатки майстра</b> для цього клієнта:`);
        }
        return;
      }

      if (data.startsWith('master_client_remind:')) {
        const cId = data.replace('master_client_remind:', '');
        const target = clientsDb.find((c) => c.id === cId);
        if (target && target.cars[0]) {
          const calc = computeMaintenance(target.cars[0]);
          if (target.telegramId && !String(target.telegramId).includes('sim')) {
            await sendTelegramMsg(
              target.telegramId,
              `⏰ <b>Планове ТО на СТО «V8 service»!</b>\n\nШановний(а) ${target.name}!\nДля вашого автомобіля ${target.cars[0].brand} час пройти чергове обслуговування (~${calc.remainingKm} км).\nЧекаємо вас: вул. Волинська, 65. Тел: +380934712010`,
              {
                inline_keyboard: [
                  [{ text: '📅 Записатися на ТО зараз', callback_data: 'start_booking' }],
                  [{ text: '🗺 Маршрут до СТО', url: stoSettings.googleMapsUrl }],
                ],
              }
            );
          }
          await sendTelegramMsg(chatId, `✅ Нагадування про ТО надіслано клієнту ${target.name}!`);
        }
        return;
      }

      if (data === 'master_client_add') {
        userSessions.set(chatId.toString(), { step: 'master_add_client_name' });
        await sendTelegramMsg(
          chatId,
          `➕ <b>Додавання нового клієнта в базу СТО V8 service</b>\n\n<b>Крок 1/3:</b> Введіть <b>ПІБ або ім'я клієнта</b> (наприклад: <code>Олексій Бондаренко</code>):`
        );
        return;
      }

      // Master Action callbacks for specific bookings
      if (data.startsWith('master_')) {
        const parts = data.replace('master_', '').split(':');
        const actionType = parts[0];
        const bookingId = parts[1];
        const extraParam = parts[2];

        const booking = stoBookings.find((b) => b.id === bookingId);

        if (!booking) {
          await sendTelegramMsg(chatId, '❌ Заявку не знайдено або вже видалено.');
          return;
        }

        let updatedStatus = '';
        let clientMsg = '';

        if (actionType === 'view') {
          // Open the full booking control card
          await sendTelegramMsg(chatId, formatBookingCard(booking), getBookingActionKeyboard(booking));
          return;
        }

        if (actionType === 'box') {
          booking.assignedBox = extraParam || 'Бокс #1';
          updatedStatus = `Призначено ${booking.assignedBox}`;
        } else if (actionType === 'confirm') {
          booking.status = 'confirmed';
          if (!booking.assignedBox || booking.assignedBox.includes('Очікує')) {
            booking.assignedBox = 'Бокс #1 (Приймання)';
          }
          updatedStatus = '✅ ПІДТВЕРДЖЕНО';
          clientMsg = `✅ <b>Ваш запис [${booking.bookingNumber}] підтверджено шеф-майстром СТО V8 service!</b>\nЧекаємо вас: ${booking.preferredDate} (${booking.preferredTimeSlot}).\nАдреса: ${stoSettings.address}, ${stoSettings.city} (${booking.assignedBox}).\nТел: ${stoSettings.phone}`;
        } else if (actionType === 'progress') {
          booking.status = 'in_progress';
          if (!booking.assignedBox || booking.assignedBox.includes('Очікує')) {
            booking.assignedBox = 'Бокс #1 (Підйомник)';
          }
          updatedStatus = '🔧 В РОБОТІ У БОКСІ';
          clientMsg = `🔧 <b>Автомобіль ${booking.carBrand} ${booking.carModel || ''} заїхав у бокс СТО V8 service!</b>\nМайстри приступили до виконання робіт. Ми надішлемо сповіщення, щойно авто буде готове до видачі.`;
        } else if (actionType === 'ready') {
          booking.status = 'ready';
          updatedStatus = '🎉 ГОТОВО ДО ВИДАЧІ';
          clientMsg = `🎉 <b>Ваш автомобіль готовий до видачі! [${booking.bookingNumber}]</b>\nВсі роботи по ${booking.carBrand} успішно виконані на СТО V8 service.\nЧекаємо вас: ${stoSettings.address}, ${stoSettings.city}.\nТел: ${stoSettings.phone}`;
        } else if (actionType === 'complete') {
          booking.status = 'completed';
          updatedStatus = '🌟 ВИКОНАНО ТА ОПЛАЧЕНО';
          clientMsg = `🌟 <b>Дякуємо за візит до СТО «V8 service»!</b>\nНа всі виконані роботи діє офіційна гарантія. Наступне ТО через 10 000 км!`;
        } else if (actionType === 'notify') {
          clientMsg = `🔔 <b>Нагадування від СТО V8 service:</b>\nВаш автомобіль ${booking.carBrand} [${booking.bookingNumber}] готовий та очікує на вас за адресою: вул. Волинська, 65!`;
          await sendTelegramMsg(chatId, `🔔 Нагадування надіслано клієнту ${booking.clientName}!`);
        } else if (actionType === 'cancel') {
          booking.status = 'cancelled';
          updatedStatus = '❌ СКАСОВАНО';
          clientMsg = `❌ <b>Запис [${booking.bookingNumber}] на СТО V8 service скасовано.</b>\nЗв'яжіться з нами за тел: ${stoSettings.phone}.`;
        }

        // Send confirmation back to client
        if (booking.clientTelegramId && !String(booking.clientTelegramId).includes('sim') && clientMsg) {
          await sendTelegramMsg(booking.clientTelegramId, clientMsg);
        }

        // Send/Edit updated card in Telegram with fresh action buttons for the next stage!
        const updatedCard = formatBookingCard(booking);
        const updatedKeyboard = getBookingActionKeyboard(booking);

        if (messageId) {
          const editRes = await editTelegramMsg(chatId, messageId, updatedCard, updatedKeyboard);
          if (!editRes || !editRes.ok) {
            await sendTelegramMsg(chatId, updatedCard, updatedKeyboard);
          }
        } else {
          await sendTelegramMsg(chatId, updatedCard, updatedKeyboard);
        }
        return;
      }
    }
  } catch (err) {
    console.error('Error handling Telegram update:', err);
  }
}

// Telegram Polling Loop
async function runTelegramPollingLoop() {
  if (isPollingActive) return;
  isPollingActive = true;

  console.log(`[Telegram Bot Service] Starting polling for V8 service bot...`);

  // Verify Bot first
  try {
    const meRes = await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/getMe`);
    const meData = await meRes.json();
    if (meData.ok) {
      botUserInfo = meData.result;
      console.log(`[Telegram Bot Service] Connected as @${botUserInfo.username} (${botUserInfo.first_name})`);
    }

    // Delete webhook to ensure polling works smoothly
    await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/deleteWebhook?drop_pending_updates=false`);
  } catch (e) {
    console.warn(`[Telegram Bot Service] getMe init warning:`, e);
  }

  while (isPollingActive) {
    try {
      const url = `https://api.telegram.org/bot${stoSettings.clientBotToken}/getUpdates?offset=${pollingOffset}&timeout=20`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          pollingOffset = update.update_id + 1;
          await handleTelegramUpdate(update);
        }
      } else if (data.error_code === 409) {
        // Webhook conflict or another poll instance
        await new Promise((r) => setTimeout(r, 4000));
      } else {
        await new Promise((r) => setTimeout(r, 2000));
      }
    } catch (pollErr) {
      // Avoid CPU spin on connection interruptions
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

// -------------------------------------------------------------
// TELEGRAM MANAGEMENT API ROUTES (For Frontend)
// -------------------------------------------------------------
app.get('/api/telegram/bot-info', async (_req: Request, res: Response) => {
  const masterIds = getMasterChatIds();
  return res.json({
    ok: true,
    token: stoSettings.clientBotToken,
    botInfo: botUserInfo || {
      id: 7973274582,
      username: 'V8ServiceReminderBot',
      first_name: 'V8 Service Bot',
    },
    masterChatId: stoSettings.masterChatId,
    masterChatIds: masterIds,
    isPolling: isPollingActive,
  });
});

app.get('/api/telegram/masters', (_req: Request, res: Response) => {
  return res.json({ ok: true, masters: getMasterChatIds() });
});

app.post('/api/telegram/masters/add', async (req: Request, res: Response) => {
  try {
    const { chatId, name } = req.body;
    if (!chatId) return res.status(400).json({ error: 'Вкажіть Telegram Chat ID' });
    const strId = chatId.toString().trim();

    if (!stoSettings.masterChatIds) stoSettings.masterChatIds = [];
    if (!stoSettings.masterChatIds.includes(strId)) {
      stoSettings.masterChatIds.push(strId);
    }
    if (!stoSettings.masterChatId) {
      stoSettings.masterChatId = strId;
    }

    addEventLog({
      type: 'system_alert',
      text: `Додано новий майстер-акаунт Telegram: ${strId} ${name ? `(${name})` : ''}`,
      data: { chatId: strId, name },
    });

    // Send instant welcome & activation to the second master account
    if (stoSettings.clientBotToken) {
      try {
        await sendTelegramMsg(
          strId,
          `👑 <b>Вітаємо в системі автосервісу «V8 service»!</b>\n\n` +
          `Ваш Telegram-акаунт успішно підключено як <b>Шеф-майстер / Адміністратор СТО</b>.\n\n` +
          `Вам доступні:\n` +
          `• Сповіщення про всі нові заявки в реальному часі\n` +
          `• Кнопка «📋 Всі заявки СТО»\n` +
          `• Кнопка «👥 База клієнтів» (з картками та PDF-вивантаженням)\n` +
          `• Керування заїздами в бокси та статусами готовності`,
          masterReplyKeyboard
        );
      } catch (err) {
        console.warn('Could not send greeting to second master:', err);
      }
    }

    return res.json({ ok: true, masters: getMasterChatIds() });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/telegram/masters/remove', (req: Request, res: Response) => {
  try {
    const { chatId } = req.body;
    if (!chatId) return res.status(400).json({ error: 'Вкажіть Telegram Chat ID' });
    const strId = chatId.toString().trim();

    stoSettings.masterChatIds = (stoSettings.masterChatIds || []).filter((id) => id !== strId);
    if (stoSettings.masterChatId === strId) {
      stoSettings.masterChatId = stoSettings.masterChatIds[0] || '';
    }

    addEventLog({
      type: 'system_alert',
      text: `Видалено майстер-акаунт Telegram: ${strId}`,
      data: { chatId: strId },
    });

    return res.json({ ok: true, masters: getMasterChatIds() });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/telegram/verify', async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'Вкажіть токен' });

    const resp = await fetch(`https://api.telegram.org/bot${token.trim()}/getMe`);
    const data = await resp.json();

    if (data.ok) {
      stoSettings.clientBotToken = token.trim();
      botUserInfo = data.result;
      return res.json({ ok: true, result: data.result });
    } else {
      return res.status(400).json(data);
    }
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/telegram/send-message', async (req: Request, res: Response) => {
  try {
    const { token, chatId, text } = req.body;
    const botTok = token || stoSettings.clientBotToken;
    if (!botTok || !chatId || !text) {
      return res.status(400).json({ error: 'Потрібні токен, chatId та text' });
    }

    const resp = await fetch(`https://api.telegram.org/bot${botTok}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
      }),
    });

    const data = await resp.json();
    return res.json(data);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/telegram/test-master-ping', async (_req: Request, res: Response) => {
  try {
    const masterIds = getMasterChatIds();
    if (!stoSettings.clientBotToken || masterIds.length === 0) {
      return res.status(400).json({ error: 'Не налаштовано токен або masterChatId' });
    }

    const testMsg =
      `🔔 <b>Тестове сповіщення від СТО «V8 service»!</b>\n\n` +
      `Зв'язок між сервером, веб-панеллю та Telegram-ботом @${botUserInfo?.username || 'V8ServiceReminderBot'} працює на 100%!\n\n` +
      `👥 <b>Підключено майстер-акаунтів:</b> ${masterIds.length}\n` +
      `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n` +
      `📞 <b>Телефон:</b> +380934712010\n` +
      `⏰ Час перевірки: ${new Date().toLocaleTimeString('uk-UA')}`;

    const results = await notifyAllMasters(testMsg, {
      inline_keyboard: [
        [{ text: '🗺 Перевірити карту (Волинська 65)', url: stoSettings.googleMapsUrl }],
      ],
    });

    return res.json({ ok: true, count: results.length, masters: masterIds });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Server start (Pure Backend Low-RAM Mode — No Vite / React Frontend)
async function startServer() {
  app.get('/download-bot-js', (_req: Request, res: Response) => {
    const botJsPath = path.join(__dirname, 'bot.js');
    if (fs.existsSync(botJsPath)) {
      res.setHeader('Content-Disposition', 'attachment; filename="bot.js"');
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      return res.sendFile(botJsPath);
    }
    return res.status(404).send('// bot.js not found');
  });

  app.get('*', (_req: Request, res: Response) => {
    const masterIds = getMasterChatIds();
    const botUsername = botUserInfo?.username || 'V8ServiceReminderBot';
    const html = `<!doctype html>
<html lang="uk">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>СТО «V8 service» — Telegram Bot Server (Low-RAM Mode)</title>
  <style>
    body { margin:0; background:#09090b; color:#f4f4f5; font-family:system-ui,-apple-system,sans-serif; padding:24px; }
    .wrap { max-width:760px; margin:0 auto; }
    .card { background:#121216; border:1px solid #27272a; border-radius:14px; padding:20px; margin-bottom:16px; }
    .badge { display:inline-block; background:#064e3b; color:#6ee7b7; font-size:12px; font-weight:700; padding:4px 10px; border-radius:6px; margin-bottom:10px; }
    h1 { font-size:20px; margin:0 0 6px; }
    p { font-size:13px; color:#a1a1aa; margin:4px 0; line-height:1.5; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-top:14px; }
    .stat { background:#18181b; border:1px solid #27272a; border-radius:10px; padding:12px; }
    .stat-label { font-size:11px; color:#71717a; text-transform:uppercase; }
    .stat-val { font-size:18px; font-weight:700; color:#f4f4f5; margin-top:4px; }
    .btn { display:inline-block; background:#10b981; color:#052e16; font-weight:700; font-size:13px; text-decoration:none; padding:10px 16px; border-radius:8px; margin-right:8px; margin-top:10px; border:none; cursor:pointer; }
    .btn-sec { background:#27272a; color:#e4e4e7; }
    code { background:#18181b; padding:2px 6px; border-radius:4px; color:#38bdf8; font-size:12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <span class="badge">● ACTIVE 24/7 • БЕЗ ФРОНТЕНДУ (LOW-RAM MODE ~25 MB)</span>
      <h1>🏎 СТО «V8 service» — Telegram Bot Server</h1>
      <p>📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65 (GPS: <code>50.417157, 30.443033</code>)</p>
      <p>📞 <b>Телефон:</b> +380934712010 &nbsp;|&nbsp; 👨‍🔧 <b>Telegram майстра:</b> <a href="https://t.me/V8_Service" style="color:#38bdf8">@V8_Service</a></p>
      <p>🤖 <b>Підключений бот:</b> <a href="https://t.me/${botUsername}" style="color:#10b981">@${botUsername}</a></p>
      <div class="grid">
        <div class="stat">
          <div class="stat-label">Заявок у базі</div>
          <div class="stat-val">${stoBookings.length}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Клієнтів СТО</div>
          <div class="stat-val">${clientsDb.length}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Майстер-акаунти (ID)</div>
          <div class="stat-val" style="font-size:13px">${masterIds.join(', ')}</div>
        </div>
      </div>
      <div style="margin-top:14px">
        <a class="btn" href="https://t.me/${botUsername}" target="_blank">Відкрити @${botUsername} у Telegram</a>
        <a class="btn btn-sec" href="/download-bot-js">⬇️ Завантажити автономний bot.js (1 файл)</a>
      </div>
    </div>
  </div>
</body>
</html>`;
    res.status(200).send(html);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[V8 service Bot] Running in Pure Backend Low-RAM mode on http://0.0.0.0:${PORT}`);
    runTelegramPollingLoop().catch((err) => {
      console.error('[Telegram Polling] Error:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

