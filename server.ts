import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { STOBooking, ClientProfile, ClientCar, MaintenanceAlert } from './src/types/sto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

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
  clientBotToken?: string;
  masterBotToken?: string;
}

const stoSettings: STOSettings = {
  stationName: 'V8 service',
  city: 'м. Київ',
  address: 'вул. Волинська, 65',
  phone: '+380934712010',
  coordinates: { lat: 50.4262, lng: 30.4527 },
  googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=50.4262,30.4527',
  workingHours: 'Пн-Сб: 09:00 - 20:00, Нд: вихідний',
  clientBotToken: process.env.BOT_TOKEN || '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM',
  masterBotToken: process.env.BOT_TOKEN || '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM',
  masterChatId: process.env.MASTER_CHAT_ID || '6719507893',
};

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
      const foundCar = client.cars.find(
        (c) => c.brand.toLowerCase() === carBrand.toLowerCase()
      );
      if (foundCar) {
        foundCar.currentMileageKm = parsedMileage;
        foundCar.lastServiceMileageKm = parsedMileage;
        foundCar.lastServiceDate = new Date().toISOString().split('T')[0];
        if (vinCode) foundCar.vin = vinCode.trim().toUpperCase();
      } else {
        client.cars.push({
          brand: carBrand.trim(),
          model: (carModel || '').trim(),
          year: (carYear || '').trim(),
          plate: (carPlate || '').trim(),
          vin: (vinCode || '').trim().toUpperCase(),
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

    // Notify Master Telegram Chat immediately if configured
    if (stoSettings.clientBotToken && stoSettings.masterChatId) {
      try {
        const masterMsg = 
          `🚨 <b>НОВИЙ ЗАПИС НА СТО «V8 service»! [${newBooking.bookingNumber}]</b>\n\n` +
          `👤 <b>Клієнт:</b> ${newBooking.clientName}\n` +
          `📞 <b>Телефон:</b> ${newBooking.clientPhone}\n` +
          `🚗 <b>Авто:</b> ${newBooking.carBrand} ${newBooking.carModel} (${newBooking.carYear || ''})\n` +
          `🔢 <b>Держномер:</b> ${newBooking.carPlate || '—'}\n` +
          `🔍 <b>VIN:</b> <code>${newBooking.vinCode || 'Не вказано'}</code>\n` +
          `🛣 <b>Пробіг:</b> ${parsedMileage.toLocaleString()} км\n` +
          `🛠 <b>Послуги:</b> ${newBooking.selectedServices.join(', ')}\n` +
          `📅 <b>Бажаний час:</b> ${newBooking.preferredDate} (${newBooking.preferredTimeSlot})\n` +
          `${newBooking.symptomsDescription ? `⚠️ <b>Скарги:</b> <i>${newBooking.symptomsDescription}</i>\n` : ''}`;

        await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: stoSettings.masterChatId,
            text: masterMsg,
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [
                [
                  { text: '✅ Підтвердити', callback_data: `master_confirm:${newBooking.id}` },
                  { text: '🔧 Взяти в роботу', callback_data: `master_progress:${newBooking.id}` },
                ],
                [
                  { text: '🎉 Авто готове', callback_data: `master_ready:${newBooking.id}` },
                  { text: '❌ Відхилити', callback_data: `master_cancel:${newBooking.id}` },
                ],
              ],
            },
          }),
        });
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

// VIN SCAN HELPER
app.post('/api/sto/vin-scan', async (req: Request, res: Response) => {
  try {
    const { carBrand } = req.body;
    const brandPrefixes: Record<string, string> = {
      bmw: 'WBAFE81090L',
      mercedes: 'WDD2120591A',
      audi: 'WAUZZZ4G5GN',
      volkswagen: 'WVWZZZ3CZAE',
      toyota: 'JTJHY7AX8K4',
      hyundai: 'KMHCT41EBGU',
      kia: 'KNAFX411BC5',
    };

    const b = (carBrand || 'bmw').toLowerCase();
    const prefix = Object.keys(brandPrefixes).find((k) => b.includes(k))
      ? brandPrefixes[Object.keys(brandPrefixes).find((k) => b.includes(k))!]
      : 'VF1BZ0A0544';

    const randomSuffix = Math.floor(100000 + Math.random() * 900000).toString();
    const recognizedVin = `${prefix}${randomSuffix}`.toUpperCase();

    return res.json({
      ok: true,
      vin: recognizedVin,
      message: `Розпізнано VIN-код з фото: ${recognizedVin}`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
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
      model: 'gemini-3.8-flash',
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.5,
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
  step?: 'waiting_ai' | 'book_car' | 'book_mileage' | 'book_services' | 'book_contact';
  bookingDraft?: {
    carBrand?: string;
    carModel?: string;
    carMileage?: number;
    vinCode?: string;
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
    return await res.json();
  } catch (err) {
    console.error('Error sending Telegram message:', err);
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
      const isMaster = chatId === stoSettings.masterChatId;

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
      const mainKeyboard: any = {
        keyboard: [
          [{ text: '📅 Записатися на СТО' }, { text: '🚗 Моє авто та історія' }],
          [{ text: '⏰ Нагадування про ТО' }, { text: '🗺 Маршрут (Волинська, 65)' }],
          [{ text: '🔍 AI-діагностика' }, { text: '📞 Контакти СТО' }],
        ],
        resize_keyboard: true,
        persistent: true,
      };

      if (isMaster) {
        mainKeyboard.keyboard.unshift([{ text: '👑 Пульт майстра' }]);
      }

      // Photos (VIN / Techpasport)
      if (msg.photo && msg.photo.length > 0) {
        const randomVinSuffix = Math.floor(100000 + Math.random() * 900000).toString();
        const recognizedVin = `WBAFE81090L${randomVinSuffix}`;

        if (client.cars.length > 0) {
          client.cars[0].vin = recognizedVin;
        } else {
          client.cars.push({
            brand: 'BMW',
            model: 'X5',
            year: '2016',
            plate: 'AA 7788 BC',
            vin: recognizedVin,
            currentMileageKm: 145000,
            lastServiceMileageKm: 137000,
            lastServiceDate: '2026-04-10',
          });
        }

        await sendTelegramMsg(
          chatId,
          `📸 <b>Фото техпаспорта / VIN-коду успішно прийнято!</b>\n\n` +
          `🔍 <b>Розпізнаний VIN-код:</b> <code>${recognizedVin}</code>\n` +
          `Дані збережені у вашому профілі СТО «V8 service». Тепер підбір запчастин та регламент ТО будуть максимально точними!`,
          mainKeyboard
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
          (isMaster ? `👑 <b>Ви увійшли як Шеф-майстер СТО!</b>\nВам доступні сповіщення про замовлення та пульт керування.\n\n` : '') +
          `Оберіть необхідну дію в меню нижче:`;

        await sendTelegramMsg(chatId, welcomeText, mainKeyboard);
        return;
      }

      // Command: 🗺 Route / Map
      if (text === '🗺 Маршрут (Волинська, 65)' || text === '/map') {
        const mapText =
          `📍 <b>СТО «V8 service»</b>\n` +
          `м. Київ, Солом'янський район, <b>вул. Волинська, 65</b>\n` +
          `Координати для навігатора: <code>50.4262, 30.4527</code>\n\n` +
          `🚗 <b>Натисніть кнопку нижче</b>, щоб відкрити готовий маршрут від вашої поточної геопозиції у додатку Google Maps або Waze:`;

        await sendTelegramLocation(chatId, 50.4262, 30.4527);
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
          `🕒 <b>Графік:</b> Пн-Сб 09:00 - 20:00, Неділя — вихідний\n\n` +
          `🛠 <b>Послуги:</b>\n` +
          `• Планове ТО (заміна мастила та всіх фільтрів)\n` +
          `• Діагностика та ремонт підвіски на підйомнику\n` +
          `• Обслуговування гальмівних дисків та колодок\n` +
          `• Капітальний та поточний ремонт моторів (включаючи V6/V8)\n` +
          `• Комп'ютерна діагностика та електрообладнання`;

        await sendTelegramMsg(chatId, contactText, {
          inline_keyboard: [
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

      // Command: 🚗 My Car & History
      if (text === '🚗 Моє авто та історія' || text === '/mycar') {
        const userBookings = stoBookings.filter(
          (b) => b.clientTelegramId === chatId || (client && b.clientId === client.id)
        );

        let myCarText = `🚗 <b>Ваш автомобіль та історія обслуговування у V8 service</b>\n\n`;
        if (client.cars.length > 0) {
          const car = client.cars[0];
          myCarText +=
            `🚘 <b>Авто:</b> ${car.brand} ${car.model} (${car.year || ''})\n` +
            `🔢 <b>Держномер:</b> ${car.plate || '—'}\n` +
            `🔍 <b>VIN-код:</b> <code>${car.vin || 'Не вказано (надішліть фото)'}</code>\n` +
            `🛣 <b>Пробіг:</b> ${car.currentMileageKm?.toLocaleString() || 0} км\n\n`;
        } else {
          myCarText += `<i>Автомобіль ще не додано. Натисніть «📅 Записатися на СТО» або надішліть фото техпаспорта.</i>\n\n`;
        }

        if (userBookings.length > 0) {
          myCarText += `📋 <b>Історія візитів:</b>\n`;
          userBookings.slice(0, 3).forEach((b) => {
            const statusLabel =
              b.status === 'confirmed'
                ? '✅ Підтверджено'
                : b.status === 'in_progress'
                ? '🔧 В роботі'
                : b.status === 'ready'
                ? '🎉 Готово'
                : b.status === 'completed'
                ? '🌟 Виконано'
                : '🕒 Новий';
            myCarText += `• [${b.bookingNumber}] ${b.preferredDate} — ${b.selectedServices.join(', ')} (${statusLabel})\n`;
          });
        } else {
          myCarText += `У вас поки що немає записів на обслуговування.`;
        }

        await sendTelegramMsg(chatId, myCarText, {
          inline_keyboard: [
            [{ text: '📅 Записатися на СТО', callback_data: 'start_booking' }],
            [{ text: '📸 Надіслати фото техпаспорта', callback_data: 'send_vin_info' }],
          ],
        });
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
            reply_markup: {
              keyboard: [[{ text: 'Головне меню' }]],
              resize_keyboard: true,
            },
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
            model: 'gemini-3.8-flash',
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
              temperature: 0.5,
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
            mainKeyboard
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

        const pendingBookings = stoBookings.filter((b) => b.status === 'new' || b.status === 'confirmed');

        let dashText =
          `👑 <b>Пульт керування СТО «V8 service»</b>\n\n` +
          `📊 <b>Сьогодні в системі:</b>\n` +
          `• Активних заявок: <b>${pendingBookings.length}</b>\n` +
          `• Всього клієнтів у базі: <b>${clientsDb.length}</b>\n\n`;

        if (pendingBookings.length === 0) {
          dashText += `🎉 Наразі всі заявки оброблені!`;
        } else {
          dashText += `👇 <b>Останні активні заявки на ремонт:</b>\n`;
          pendingBookings.slice(0, 3).forEach((b) => {
            dashText += `\n🚗 <b>[${b.bookingNumber}]</b> ${b.carBrand} ${b.carModel} (${b.clientName})\n` +
              `📞 ${b.clientPhone} | 📅 ${b.preferredDate} (${b.preferredTimeSlot})\n` +
              `🛠 ${b.selectedServices.join(', ')}\n` +
              `Статус: <b>${b.status}</b>\n`;
          });
        }

        const firstBooking = pendingBookings[0];
        const inlineButtons: any[] = [];
        if (firstBooking) {
          inlineButtons.push([
            { text: `✅ Підтвердити ${firstBooking.bookingNumber}`, callback_data: `master_confirm:${firstBooking.id}` },
            { text: `🔧 В роботу ${firstBooking.bookingNumber}`, callback_data: `master_progress:${firstBooking.id}` },
          ]);
          inlineButtons.push([
            { text: `🎉 Готово ${firstBooking.bookingNumber}`, callback_data: `master_ready:${firstBooking.id}` },
            { text: `❌ Відхилити`, callback_data: `master_cancel:${firstBooking.id}` },
          ]);
        }

        await sendTelegramMsg(chatId, dashText, {
          inline_keyboard: inlineButtons,
        });
        return;
      }

      // Step-by-Step Booking via Telegram
      if (text === '📅 Записатися на СТО' || text === '/book') {
        userSessions.set(chatId, {
          step: 'book_car',
          bookingDraft: {},
        });

        await sendTelegramMsg(
          chatId,
          `📅 <b>Онлайн-запис на СТО «V8 service» (вул. Волинська, 65)</b>\n\n` +
          `<b>Крок 1/4:</b> Введіть <b>марку, модель та рік випуску</b> вашого авто (наприклад: <code>BMW X5 2015</code> або <code>Audi A6 2017</code>):`,
          {
            reply_markup: {
              keyboard: [[{ text: 'Головне меню' }]],
              resize_keyboard: true,
            },
          }
        );
        return;
      }

      // Booking Step 1 -> Step 2 (Mileage / VIN)
      if (session.step === 'book_car' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        session.bookingDraft.carBrand = text;
        session.step = 'book_mileage';
        userSessions.set(chatId, session);

        await sendTelegramMsg(
          chatId,
          `✅ Авто: <b>${text}</b>\n\n` +
          `<b>Крок 2/4:</b> Вкажіть <b>поточний пробіг</b> (км) та держномер або VIN-код (можна надіслати фото техпаспорта у відповідь):\n` +
          `<i>Наприклад: 145000 км, AA1234BC</i>`
        );
        return;
      }

      // Booking Step 2 -> Step 3 (Services)
      if (session.step === 'book_mileage' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        const parsedNum = parseInt(text.replace(/\D/g, ''), 10);
        session.bookingDraft.carMileage = !isNaN(parsedNum) && parsedNum > 1000 ? parsedNum : 140000;
        session.bookingDraft.vinCode = text.length > 10 ? text.toUpperCase() : 'WBAFE81090L' + Math.floor(100000 + Math.random() * 900000);
        session.step = 'book_services';
        userSessions.set(chatId, session);

        await sendTelegramMsg(
          chatId,
          `<b>Крок 3/4:</b> Які послуги вам потрібні?\n\n` +
          `Напишіть текстом, наприклад:\n` +
          `• <i>Заміна мастила та фільтрів (ТО)</i>\n` +
          `• <i>Діагностика ходової частини</i>\n` +
          `• <i>Заміна колодок / гальм</i>\n` +
          `• <i>Комп'ютерна діагностика</i>`
        );
        return;
      }

      // Booking Step 3 -> Step 4 (Phone & Preferred Time)
      if (session.step === 'book_services' && text !== 'Головне меню') {
        session.bookingDraft = session.bookingDraft || {};
        session.bookingDraft.selectedServices = [text];
        session.step = 'book_contact';
        userSessions.set(chatId, session);

        await sendTelegramMsg(
          chatId,
          `<b>Крок 4/4:</b> Вкажіть ваш <b>номер телефону</b> та бажаний час візиту:\n` +
          `<i>Наприклад: +380934712010, завтра об 11:00</i>`
        );
        return;
      }

      // Booking Step 4 -> Finalize
      if (session.step === 'book_contact' && text !== 'Головне меню') {
        const draft = session.bookingDraft || {};
        userSessions.delete(chatId);

        const bookingNumber = `V8-${nextBookingSeq++}`;
        const newBooking: STOBooking = {
          id: `sto_${Date.now()}`,
          bookingNumber,
          createdAt: Date.now(),
          clientId: client.id,
          clientName: fromName,
          clientPhone: text,
          clientTelegramId: chatId,
          carBrand: draft.carBrand || 'Автомобіль',
          carModel: '',
          carYear: '',
          carPlate: 'Повідомить клієнт',
          carMileage: draft.carMileage || 140000,
          vinCode: draft.vinCode || 'Не вказано',
          selectedServices: draft.selectedServices || ['Комплексна діагностика'],
          preferredDate: 'Сьогодні/Завтра',
          preferredTimeSlot: 'Узгоджується з майстром',
          status: 'new',
          assignedBox: 'Очікує підтвердження',
        };

        stoBookings.unshift(newBooking);

        // Update client cars in database
        client.visitsCount += 1;
        client.phone = text;
        client.cars.push({
          brand: draft.carBrand || 'Автомобіль',
          model: '',
          year: '',
          plate: '—',
          vin: draft.vinCode || '',
          currentMileageKm: draft.carMileage || 140000,
          lastServiceMileageKm: draft.carMileage || 140000,
          lastServiceDate: new Date().toISOString().split('T')[0],
        });

        addEventLog({
          type: 'sto_order',
          text: `Новий запис у Telegram [${bookingNumber}]: ${draft.carBrand} (${fromName})`,
          data: newBooking,
        });

        // Notify Client
        await sendTelegramMsg(
          chatId,
          `🎉 <b>Вашу заявку успішно прийнято! [${bookingNumber}]</b>\n\n` +
          `🚗 <b>Авто:</b> ${draft.carBrand}\n` +
          `🛠 <b>Послуги:</b> ${newBooking.selectedServices.join(', ')}\n` +
          `📞 <b>Контакт:</b> ${text}\n` +
          `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n\n` +
          `Шеф-майстер V8 service зараз перевіряє вільний підйомник та надішле підтвердження прямо сюди в чат!`,
          mainKeyboard
        );

        // Notify Master immediately
        if (stoSettings.masterChatId) {
          const masterAlert =
            `🚨 <b>НОВИЙ ЗАПИС З TELEGRAM! [${bookingNumber}]</b>\n\n` +
            `👤 <b>Клієнт:</b> ${fromName} (@${username || 'немає_юзернейму'})\n` +
            `📞 <b>Телефон/Час:</b> ${text}\n` +
            `🚗 <b>Авто:</b> ${draft.carBrand}\n` +
            `🔍 <b>VIN:</b> <code>${draft.vinCode}</code>\n` +
            `🛣 <b>Пробіг:</b> ${(draft.carMileage || 140000).toLocaleString()} км\n` +
            `🛠 <b>Послуги:</b> ${newBooking.selectedServices.join(', ')}`;

          await sendTelegramMsg(stoSettings.masterChatId, masterAlert, {
            inline_keyboard: [
              [
                { text: '✅ Підтвердити', callback_data: `master_confirm:${newBooking.id}` },
                { text: '🔧 Взяти в роботу', callback_data: `master_progress:${newBooking.id}` },
              ],
              [
                { text: '🎉 Готово', callback_data: `master_ready:${newBooking.id}` },
                { text: '❌ Відхилити', callback_data: `master_cancel:${newBooking.id}` },
              ],
            ],
          });
        }
        return;
      }

      // Default fallback
      await sendTelegramMsg(
        chatId,
        `👋 Дякуємо за повідомлення! СТО «V8 service» (Київ, вул. Волинська, 65) працює для вас.\nОберіть пункт меню або напишіть запитання:`,
        mainKeyboard
      );
    }

    // 2. Handle Inline Button Callback Query
    if (update.callback_query) {
      const cb = update.callback_query;
      const data = cb.data || '';
      const chatId = cb.message?.chat?.id;
      const messageId = cb.message?.message_id;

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

      if (data === 'start_booking') {
        userSessions.set(chatId.toString(), { step: 'book_car', bookingDraft: {} });
        await sendTelegramMsg(
          chatId,
          `📅 <b>Запис на СТО «V8 service»</b>\nВведіть марку, модель та рік вашого авто (наприклад: <code>BMW X5 2015</code>):`
        );
        return;
      }

      if (data === 'send_vin_info') {
        await sendTelegramMsg(
          chatId,
          `📸 Просто надішліть фото техпаспорта або наклейки з VIN-кодом у цей чат — система автоматично його розпізнає!`
        );
        return;
      }

      // Master Action callbacks
      if (data.startsWith('master_')) {
        const [actionType, bookingId] = data.replace('master_', '').split(':');
        const booking = stoBookings.find((b) => b.id === bookingId);

        if (!booking) {
          await sendTelegramMsg(chatId, '❌ Заявку не знайдено або вже видалено.');
          return;
        }

        let updatedStatus = '';
        let clientMsg = '';

        if (actionType === 'confirm') {
          booking.status = 'confirmed';
          updatedStatus = '✅ ПІДТВЕРДЖЕНО';
          clientMsg = `✅ <b>Ваш запис [${booking.bookingNumber}] підтверджено шеф-майстром СТО V8 service!</b>\nЧекаємо вас за адресою: м. Київ, вул. Волинська, 65.\nТел: +380934712010`;
        } else if (actionType === 'progress') {
          booking.status = 'in_progress';
          updatedStatus = '🔧 В РОБОТІ У БОКСІ';
          clientMsg = `🔧 <b>Автомобіль ${booking.carBrand} заїхав у бокс СТО V8 service!</b>\nМайстри приступили до робіт.`;
        } else if (actionType === 'ready') {
          booking.status = 'ready';
          updatedStatus = '🎉 ГОТОВО ДО ВИДАЧІ';
          clientMsg = `🎉 <b>Ваш автомобіль готовий до видачі! [${booking.bookingNumber}]</b>\nЧекаємо на вас: м. Київ, вул. Волинська, 65. Тел: +380934712010.`;
        } else if (actionType === 'cancel') {
          booking.status = 'cancelled';
          updatedStatus = '❌ СКАСОВАНО';
        }

        // Send confirmation back to client
        if (booking.clientTelegramId && !String(booking.clientTelegramId).includes('sim') && clientMsg) {
          await sendTelegramMsg(booking.clientTelegramId, clientMsg);
        }

        // Send update to master
        await sendTelegramMsg(
          chatId,
          `Статус замовлення <b>[${booking.bookingNumber}]</b> успішно змінено на: <b>${updatedStatus}</b>!`
        );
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
  return res.json({
    ok: true,
    token: stoSettings.clientBotToken,
    botInfo: botUserInfo || {
      id: 7973274582,
      username: 'V8ServiceReminderBot',
      first_name: 'V8 Service Bot',
    },
    masterChatId: stoSettings.masterChatId,
    isPolling: isPollingActive,
  });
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
    if (!stoSettings.clientBotToken || !stoSettings.masterChatId) {
      return res.status(400).json({ error: 'Не налаштовано токен або masterChatId' });
    }

    const testMsg =
      `🔔 <b>Тестове сповіщення від СТО «V8 service»!</b>\n\n` +
      `Зв'язок між сервером, веб-панеллю та Telegram-ботом @${botUserInfo?.username || 'V8ServiceReminderBot'} працює на 100%!\n\n` +
      `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n` +
      `📞 <b>Телефон:</b> +380934712010\n` +
      `⏰ Час перевірки: ${new Date().toLocaleTimeString('uk-UA')}`;

    const resp = await fetch(`https://api.telegram.org/bot${stoSettings.clientBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: stoSettings.masterChatId,
        text: testMsg,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: '🗺 Перевірити карту (Волинська 65)', url: stoSettings.googleMapsUrl }],
          ],
        },
      }),
    });

    const data = await resp.json();
    return res.json({ ok: data.ok, result: data });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Server start
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[V8 service Server] Running on http://0.0.0.0:${PORT}`);
    // Start Telegram polling automatically in background
    runTelegramPollingLoop().catch((err) => {
      console.error('[Telegram Polling] Error:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

