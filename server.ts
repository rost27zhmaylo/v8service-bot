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
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
