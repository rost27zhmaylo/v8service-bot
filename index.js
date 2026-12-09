// ============================================================================
// СТО «V8 service» (м. Київ, вул. Волинська, 65) — Production Telegram Bot
// Entry point: /index.js (Zero external dependencies, Low-RAM ~25 MB)
// Features:
//  - Network retry wrapper (3 attempts), 400/403 safe handling, global error guards
//  - Strict 1-question = 1-field FSM with Ukrainian validation & Reply button guard
//  - Full Multi-Garage (car selector for 2+ cars), 1-button-per-row UI, <code> copy
//  - Master CRM: pagination (6/page), fast search, edit/delete with confirmation,
//    UTF-8 BOM CSV export (Excel-ready)
//  - Repair status tracker with client notifications, electronic service book,
//    manual & automatic daily 22:00 Kyiv DB backup
// ============================================================================

import fs from 'fs';
import http from 'http';
import path from 'path';
import { pathToFileURL } from 'url';

// Zero-dependency .env loader (runs only if a local .env file exists; never overrides real env vars)
function loadLocalEnvFile() {
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore missing/unreadable .env
  }
}
loadLocalEnvFile();

// ----------------------------------------------------------------------------
// 1. Environment & Configuration (preserves all existing .env variable names)
// ----------------------------------------------------------------------------
const BOT_TOKEN = process.env.BOT_TOKEN || process.env.CLIENT_BOT_TOKEN || '';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const DATA_FILE = path.resolve(process.cwd(), 'v8_sto_database.json');

const initialMasterIds = (
  process.env.MASTER_CHAT_IDS
    ? process.env.MASTER_CHAT_IDS.split(',').map((s) => s.trim())
    : [process.env.MASTER_CHAT_ID || '6719507893', '966701112']
).filter(Boolean);

export const STO_CONFIG = {
  stationName: 'V8 service',
  city: 'м. Київ',
  address: 'вул. Волинська, 65',
  phone: '+380934712010',
  masterTelegram: 'https://t.me/V8_Service',
  masterUsername: '@V8_Service',
  coordinates: { lat: 50.417157, lng: 30.443033 },
  googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=50.417157,30.443033',
  workingHours: 'Пн-Сб: 09:00 - 19:00, Нд: Вихідний',
  masterChatIds: Array.from(new Set(initialMasterIds)),
};

// ----------------------------------------------------------------------------
// 2. Global Stability Guards (prevent process crash on network/async errors)
// ----------------------------------------------------------------------------
let globalHandlersAttached = false;
function attachGlobalErrorHandlers() {
  if (globalHandlersAttached) return;
  globalHandlersAttached = true;

  process.on('unhandledRejection', (reason) => {
    const msg = reason instanceof Error ? reason.message : String(reason);
    console.error(`[Global unhandledRejection] ${msg}`);
  });

  process.on('uncaughtException', (err) => {
    console.error(`[Global uncaughtException] ${err?.message || err}`);
  });
}

// ----------------------------------------------------------------------------
// 3. HTML Escaping, Validation & Reply-Button Protection
// ----------------------------------------------------------------------------
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CANCEL_BUTTON_TEXT = '❌ Скасувати';
const SEND_PHONE_BUTTON_TEXT = '📱 Надіслати мій номер';

const MAIN_MENU_REPLY_BUTTONS = new Set([
  '📅 Записатися на СТО',
  '🚗 Мій гараж',
  '👤 Мій кабінет',
  '👤 Мій кабінет & Історія',
  '🛣 Оновити пробіг',
  '🔔 Нагадування про ТО',
  '📖 Історія обслуговування',
  '🚗 Статус мого авто',
  '📍 Карта та контакти',
  '👨‍🔧 Зв’язатися з Ростиславом',
  '👨‍🔧 Зв\'язатися з Ростиславом',
  '🧮 Калькулятор ТО',
  '👑 Пульт майстра',
  '📋 Всі заявки',
  '📋 Всі заявки СТО',
  '👥 База клієнтів',
  '🔍 Пошук клієнта',
  '📥 Завантажити базу',
  '💾 Бекап бази',
]);

function isMenuButtonText(text) {
  const clean = String(text || '').trim();
  if (!clean) return false;
  return MAIN_MENU_REPLY_BUTTONS.has(clean);
}

const BRAND_ONLY_SET = new Set([
  'bmw', 'бмв', 'audi', 'ауді', 'ауди', 'mercedes', 'мерседес', 'mercedes-benz', 'mercedes benz',
  'volkswagen', 'фольксваген', 'vw', 'toyota', 'тойота', 'lexus', 'лексус', 'ford', 'форд',
  'land rover', 'ленд ровер', 'range rover', 'рендж ровер', 'porsche', 'порше', 'skoda', 'шкода',
  'honda', 'хонда', 'hyundai', 'хюндай', 'kia', 'кіа', 'киа', 'nissan', 'ніссан', 'ниссан',
  'mazda', 'мазда', 'renault', 'рено', 'peugeot', 'пежо', 'volvo', 'вольво', 'chevrolet', 'шевроле',
  'jeep', 'джип', 'dodge', 'додж', 'subaru', 'субару', 'mitsubishi', 'міцубісі', 'suzuki', 'сузукі',
  'opel', 'опель', 'seat', 'сеат', 'fiat', 'фіат', 'alfa romeo', 'альфа ромео', 'infiniti', 'інфініті',
  'acura', 'акура', 'cadillac', 'каділак', 'chrysler', 'крайслер', 'tesla', 'тесла', 'mini', 'міні',
  'jaguar', 'ягуар', 'citroen', 'сітроен', 'chery', 'чері', 'geely', 'джилі', 'haval', 'хавал',
]);

const TWO_WORD_BRANDS = [
  'land rover', 'ленд ровер', 'mercedes benz', 'alfa romeo', 'альфа ромео', 'aston martin', 'great wall', 'rolls royce',
];

function validateCarMakeModel(raw) {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!cleaned || isMenuButtonText(cleaned)) {
    return { ok: false, error: '⚠️ Введіть марку та модель автомобіля текстом (наприклад: <b>BMW X5</b> або <b>Land Rover Discovery</b>).' };
  }
  if (/^\d+$/.test(cleaned)) {
    return { ok: false, error: '⚠️ Назва авто не може складатися лише з цифр. Введіть марку та модель (наприклад: <b>Audi A6</b>).' };
  }
  const lower = cleaned.toLowerCase();
  if (BRAND_ONLY_SET.has(lower)) {
    return {
      ok: false,
      error: `⚠️ Ви вказали лише марку (<b>${escapeHtml(cleaned)}</b>) без моделі.\nВведіть марку <b>та конкретну модель</b> (наприклад: <i>Land Rover Range Rover</i> або <i>BMW X5</i>):`,
    };
  }
  const words = cleaned.split(' ').filter((w) => w.length > 0);
  if (words.length < 2 || cleaned.length < 4) {
    return {
      ok: false,
      error: '⚠️ Вкажіть, будь ласка, <b>марку та модель</b> авто (мінімум 2 слова, наприклад: <i>Volkswagen Passat</i> або <i>Toyota Camry</i>):',
    };
  }
  // Check two-word brands without model (e.g. "Land Rover")
  for (const twb of TWO_WORD_BRANDS) {
    if (lower === twb) {
      return {
        ok: false,
        error: `⚠️ Вкажіть також модель для <b>${escapeHtml(cleaned)}</b> (наприклад: <i>Land Rover Freelander</i>):`,
      };
    }
    if (lower.startsWith(twb + ' ')) {
      const brand = cleaned.slice(0, twb.length);
      const model = cleaned.slice(twb.length + 1).trim();
      if (model.length < 1) {
        return { ok: false, error: `⚠️ Вкажіть модель для <b>${escapeHtml(brand)}</b>:` };
      }
      return { ok: true, brand, model, fullName: `${brand} ${model}` };
    }
  }

  const brand = words[0];
  const model = words.slice(1).join(' ');
  return { ok: true, brand, model, fullName: `${brand} ${model}` };
}

function validateCarYear(raw) {
  const cleaned = String(raw || '').trim();
  if (!/^\d{4}$/.test(cleaned)) {
    return {
      ok: false,
      error: '⚠️ Невірний формат року випуску. Введіть <b>рівно 4 цифри</b> від 1980 до 2026 (наприклад: <i>2018</i>):',
    };
  }
  const year = parseInt(cleaned, 10);
  if (year < 1980 || year > 2026) {
    return {
      ok: false,
      error: '⚠️ Рік випуску має бути в діапазоні <b>від 1980 до 2026</b>. Спробуйте ще раз:',
    };
  }
  return { ok: true, year };
}

function validateMileage(raw) {
  const str = String(raw || '').trim();
  if (!str) {
    return { ok: false, error: '⚠️ Введіть поточний пробіг числом від 1 до 2 000 000 км (наприклад: <i>145000</i>):' };
  }
  // Strip spaces, thousands dots/commas, and optional "км"/"km" suffix
  const stripped = str
    .replace(/\s+/g, '')
    .replace(/(км|km)\.?$/i, '')
    .replace(/[.,]/g, '');

  if (!/^\d+$/.test(stripped)) {
    return {
      ok: false,
      error: '⚠️ Пробіг має бути вказаний <b>тільки числом</b> без зайвого тексту (наприклад: <i>148500</i> або <i>148 500 км</i>). Спробуйте ще раз:',
    };
  }
  const mileage = parseInt(stripped, 10);
  if (Number.isNaN(mileage) || mileage < 1 || mileage > 2000000) {
    return {
      ok: false,
      error: '⚠️ Пробіг має бути в межах <b>від 1 до 2 000 000 км</b>. Введіть коректне число:',
    };
  }
  return { ok: true, mileage };
}

function validateVinStrict(raw) {
  const cleaned = String(raw || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();

  if (!cleaned) {
    return {
      ok: false,
      error: '⚠️ VIN-код є обов’язковим. Введіть 17 символів латиницею або надішліть <b>фото техпаспорта</b>:',
    };
  }

  if (/[А-ЯЁІЇЄҐ]/i.test(cleaned)) {
    return {
      ok: false,
      error: '⚠️ У VIN-коді виявлено <b>кирилицю</b>! Перемкніть розкладку клавіатури на <b>англійську (латиницю)</b> та введіть 17 символів ще раз (або надішліть фото техпаспорта):',
    };
  }

  if (/[IOQ]/.test(cleaned)) {
    return {
      ok: false,
      error: '⚠️ За міжнародним стандартом у VIN-коді <b>заборонені літери I, O та Q</b> (замість O використовуйте цифру 0, замість I — цифру 1). Перевірте код і введіть ще раз:',
    };
  }

  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleaned)) {
    return {
      ok: false,
      error: `⚠️ VIN-код повинен містити <b>рівно 17 символів</b> (тільки англійські літери A-Z без I, O, Q та цифри 0-9). Ви ввели <b>${cleaned.length}</b> симв.\nПеревірте VIN і введіть ще раз або надішліть <b>фото техпаспорта</b>:`,
    };
  }

  return { ok: true, vin: cleaned };
}

function validatePhoneStrict(raw, fromContact = false) {
  const str = String(raw || '').trim();
  if (!str) {
    return {
      ok: false,
      error: '⚠️ Введіть коректний український номер телефону (наприклад: <code>0934712010</code> або <code>+380934712010</code>) або натисніть кнопку «📱 Надіслати мій номер»:',
    };
  }

  // Reject any letters/words mixed into manual phone input (e.g. "093... завтра на 10")
  if (!fromContact && /[a-zA-Zа-яА-ЯёЁіІїЇєЄґҐ]/.test(str)) {
    return {
      ok: false,
      error: '⚠️ У полі номера телефону <b>не повинно бути слів чи часу візиту</b>! Введіть лише номер (10–12 цифр, наприклад: <code>0934712010</code>) або натисніть «📱 Надіслати мій номер»:',
    };
  }

  const digits = str.replace(/\D/g, '');
  if (/^0\d{9}$/.test(digits)) {
    return { ok: true, phone: `+38${digits}` };
  }
  if (/^80\d{9}$/.test(digits)) {
    return { ok: true, phone: `+3${digits}` };
  }
  if (/^380\d{9}$/.test(digits)) {
    return { ok: true, phone: `+${digits}` };
  }

  return {
    ok: false,
    error: '⚠️ Невірний номер телефону. Вкажіть український номер у форматі <b>0XXXXXXXXX</b> або <b>+380XXXXXXXXX</b> (10–12 цифр) або натисніть кнопку «📱 Надіслати мій номер»:',
  };
}

// ----------------------------------------------------------------------------
// 4. Backward-Compatible Database Layer (safe with any legacy JSON records)
// ----------------------------------------------------------------------------
function normalizeCarRecord(rawCar, fallbackIdx = 0) {
  const brand = String(rawCar?.carBrand || rawCar?.brand || '').trim();
  const model = String(rawCar?.carModel || rawCar?.model || '').trim();
  const yearNum = Number(rawCar?.carYear || rawCar?.year) || 0;
  const mileageNum = Number(rawCar?.mileage ?? rawCar?.currentMileageKm ?? rawCar?.lastMileage) || 0;
  const lastSvcMileage = Number(rawCar?.lastServiceMileageKm ?? rawCar?.lastServiceMileage) || mileageNum;
  const intervalKm = Number(rawCar?.serviceIntervalKm) || (model.toLowerCase().includes('v8') ? 8000 : 10000);
  const history = Array.isArray(rawCar?.serviceHistory)
    ? rawCar.serviceHistory.map((h, i) => ({
        id: h?.id || `SRV-${Date.now().toString().slice(-4)}-${i}`,
        date: String(h?.date || new Date().toLocaleDateString('uk-UA')),
        mileage: Number(h?.mileage) || 0,
        description: String(h?.description || 'Виконано обслуговування'),
        createdAt: h?.createdAt || new Date().toISOString(),
      }))
    : [];

  return {
    id: rawCar?.id || `CAR-${fallbackIdx + 1}-${Date.now().toString().slice(-4)}`,
    carBrand: brand || 'Авто',
    carModel: model,
    carYear: yearNum,
    plate: String(rawCar?.plate || rawCar?.carPlate || '').trim(),
    vin: String(rawCar?.vin || rawCar?.vinCode || 'Не вказано').trim(),
    vinPhotoFileId: rawCar?.vinPhotoFileId || '',
    mileage: mileageNum,
    lastServiceMileageKm: lastSvcMileage,
    lastServiceDate: String(rawCar?.lastServiceDate || ''),
    serviceIntervalKm: intervalKm,
    serviceHistory: history,
  };
}

function normalizeClientRecord(raw, idx = 0) {
  const chatIdStr = String(raw?.telegramChatId || raw?.telegramId || raw?.chatId || '').trim();
  let cars = [];
  if (Array.isArray(raw?.cars) && raw.cars.length > 0) {
    cars = raw.cars.map((c, i) => normalizeCarRecord(c, i));
  } else if (raw?.carBrand && String(raw.carBrand).trim() !== 'Не вказано') {
    cars = [
      normalizeCarRecord(
        {
          id: `CAR-${idx + 1}`,
          carBrand: raw.carBrand,
          carModel: raw.carModel || '',
          carYear: raw.carYear || 0,
          plate: raw.plate || raw.carPlate || '',
          vin: raw.vin || 'Не вказано',
          vinPhotoFileId: raw.vinPhotoFileId || '',
          mileage: raw.lastMileage || raw.mileage || 0,
          serviceHistory: raw.serviceHistory || [],
        },
        0
      ),
    ];
  }

  const primaryCar = cars[0] || null;
  const regDate =
    raw?.registeredAt && !Number.isNaN(new Date(raw.registeredAt).getTime())
      ? new Date(raw.registeredAt).toISOString()
      : new Date().toISOString();

  return {
    id: String(raw?.id || `CL-${100 + idx}`),
    name: String(raw?.name || 'Клієнт СТО').trim(),
    phone: String(raw?.phone || 'Не вказано').trim(),
    telegramChatId: chatIdStr,
    // Legacy top-level mirror fields for 100% backward compatibility
    carBrand: primaryCar ? primaryCar.carBrand : String(raw?.carBrand || 'Не вказано'),
    carModel: primaryCar ? primaryCar.carModel : String(raw?.carModel || ''),
    carYear: primaryCar ? primaryCar.carYear : Number(raw?.carYear) || 0,
    plate: primaryCar ? primaryCar.plate : String(raw?.plate || ''),
    vin: primaryCar ? primaryCar.vin : String(raw?.vin || 'Не вказано'),
    lastMileage: primaryCar ? primaryCar.mileage : Number(raw?.lastMileage) || 0,
    totalVisits: Number(raw?.totalVisits ?? raw?.visitsCount ?? 0),
    notes: String(raw?.notes || ''),
    registeredAt: regDate,
    cars,
  };
}

function normalizeBookingRecord(raw, idx = 0) {
  return {
    id: String(raw?.id || raw?.bookingNumber || `V8-${1000 + idx}`),
    clientId: String(raw?.clientId || ''),
    clientName: String(raw?.clientName || 'Клієнт Telegram'),
    phone: String(raw?.phone || raw?.clientPhone || 'Не вказано'),
    telegramChatId: String(raw?.telegramChatId || raw?.clientTelegramId || ''),
    carId: String(raw?.carId || ''),
    carBrand: String(raw?.carBrand || 'Авто'),
    carModel: String(raw?.carModel || ''),
    carYear: Number(raw?.carYear) || 0,
    plate: String(raw?.plate || raw?.carPlate || ''),
    vin: String(raw?.vin || raw?.vinCode || 'Не вказано'),
    vinPhotoFileId: String(raw?.vinPhotoFileId || ''),
    mileage: Number(raw?.mileage ?? raw?.carMileage) || 0,
    serviceType: String(
      raw?.serviceType ||
        (Array.isArray(raw?.selectedServices) ? raw.selectedServices.join(', ') : 'Обслуговування та діагностика')
    ),
    preferredDate: String(raw?.preferredDate || 'За домовленістю'),
    preferredTime: String(raw?.preferredTime || raw?.preferredTimeSlot || 'За домовленістю'),
    status: String(raw?.status || 'pending'),
    assignedBox: String(raw?.assignedBox || ''),
    masterNotes: String(raw?.masterNotes || ''),
    estimatedCost: Number(raw?.estimatedCost) || 0,
    createdAt: raw?.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
  };
}

function syncClientPrimaryCarFields(client) {
  if (!Array.isArray(client.cars)) client.cars = [];
  const primary = client.cars[0];
  if (primary) {
    client.carBrand = primary.carBrand;
    client.carModel = primary.carModel;
    client.carYear = primary.carYear || 0;
    client.plate = primary.plate || '';
    client.vin = primary.vin || 'Не вказано';
    client.lastMileage = primary.mileage || 0;
  }
}

function loadDatabase() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const rawText = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(rawText);
      const mergedMasters = Array.from(
        new Set([
          ...STO_CONFIG.masterChatIds,
          ...(Array.isArray(parsed?.masterChatIds) ? parsed.masterChatIds.map(String) : []),
        ])
      ).filter(Boolean);

      const clients = Array.isArray(parsed?.clients)
        ? parsed.clients.map((c, i) => normalizeClientRecord(c, i))
        : [];

      const bookings = Array.isArray(parsed?.bookings)
        ? parsed.bookings.map((b, i) => normalizeBookingRecord(b, i))
        : [];

      return { bookings, clients, masterChatIds: mergedMasters };
    }
  } catch (e) {
    console.error(`[DB Load Error] ${e?.message || e}`);
  }

  return {
    bookings: [],
    clients: [],
    masterChatIds: [...STO_CONFIG.masterChatIds],
  };
}

const db = loadDatabase();
const sessions = new Map();

function saveDatabase() {
  try {
    const payload = JSON.stringify(
      {
        bookings: db.bookings,
        clients: db.clients,
        masterChatIds: db.masterChatIds,
      },
      null,
      2
    );
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, payload, 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (e) {
    console.error(`[DB Save Error] ${e?.message || e}`);
  }
}

export function getV8Database() {
  return db;
}

export function getMasterChatIds() {
  return db.masterChatIds;
}

function isMaster(chatId) {
  return db.masterChatIds.includes(String(chatId).trim());
}

function addMasterId(newId) {
  const clean = String(newId || '').trim();
  if (!/^-?\d{5,15}$/.test(clean)) return false;
  if (!db.masterChatIds.includes(clean)) {
    db.masterChatIds.push(clean);
    saveDatabase();
  }
  return true;
}

function findClientByChatId(chatId) {
  const idStr = String(chatId || '').trim();
  if (!idStr) return null;
  return db.clients.find((c) => String(c.telegramChatId || '').trim() === idStr) || null;
}

function getClientCars(client) {
  if (!client) return [];
  if (!Array.isArray(client.cars)) client.cars = [];
  return client.cars;
}

function getCarLabel(car) {
  const name = `${car?.carBrand || 'Авто'} ${car?.carModel || ''}`.trim();
  const yr = car?.carYear ? ` (${car.carYear})` : '';
  return `${name}${yr}`;
}

function formatDateUk(isoOrDate) {
  try {
    const d = isoOrDate ? new Date(isoOrDate) : new Date();
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('uk-UA', {
      timeZone: 'Europe/Kyiv',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

// ----------------------------------------------------------------------------
// 5. Resilient Telegram API Wrapper (Retry + 400/403 Safe Handling)
// ----------------------------------------------------------------------------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getBotToken() {
  return process.env.BOT_TOKEN || process.env.CLIENT_BOT_TOKEN || BOT_TOKEN || '';
}

async function tgCall(method, payload = {}, options = {}) {
  const token = getBotToken();
  if (!token) return { ok: false, description: 'BOT_TOKEN is not configured' };

  const maxAttempts = options.retries ?? 3;
  const chatIdForLog = payload?.chat_id ?? '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutMs = method === 'getUpdates' ? 35000 : 15000;
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => ({ ok: false, error_code: res.status }));

      if (data?.ok) {
        return data;
      }

      const code = data?.error_code;
      const desc = String(data?.description || '');

      // 400 Bad Request / 403 Forbidden: never retry, log 1 concise warning line, never crash
      if (code === 400 || code === 403) {
        if (!desc.includes('message is not modified') && !desc.includes('query is too old')) {
          console.warn(`[TG Skip ${code}] ${method} chat=${chatIdForLog}: ${desc}`);
        }
        return { ok: false, error_code: code, description: desc, skipped: true };
      }

      // 409 Conflict (polling conflict) -> return immediately for pollLoop backoff
      if (code === 409) {
        return data;
      }

      // 429 Too Many Requests
      if (code === 429) {
        const retryAfter = Math.min(Number(data?.parameters?.retry_after) || 2, 5);
        await sleep(retryAfter * 1000);
        continue;
      }

      if (attempt < maxAttempts) {
        await sleep(1000 * attempt);
      } else {
        console.warn(`[TG Fail] ${method} chat=${chatIdForLog}: ${code} ${desc}`);
        return data;
      }
    } catch (err) {
      const msg = err?.message || String(err);
      if (attempt < maxAttempts) {
        await sleep(1000 * attempt);
      } else {
        if (method !== 'getUpdates') {
          console.warn(`[TG Network Error] ${method} chat=${chatIdForLog} after ${maxAttempts} tries: ${msg}`);
        }
        return { ok: false, networkError: true, description: msg };
      }
    }
  }
  return { ok: false };
}

async function sendMessage(chatId, text, replyMarkup) {
  if (!chatId) return { ok: false, skipped: true };
  try {
    const payload = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    };
    if (replyMarkup) payload.reply_markup = replyMarkup;
    return await tgCall('sendMessage', payload);
  } catch (e) {
    console.warn(`[sendMessage Error] chat=${chatId}: ${e?.message || e}`);
    return { ok: false };
  }
}

async function sendPhoto(chatId, fileId, caption, replyMarkup) {
  if (!chatId || !fileId) return { ok: false, skipped: true };
  try {
    const payload = {
      chat_id: chatId,
      photo: fileId,
      caption: caption || '',
      parse_mode: 'HTML',
    };
    if (replyMarkup) payload.reply_markup = replyMarkup;
    return await tgCall('sendPhoto', payload);
  } catch (e) {
    console.warn(`[sendPhoto Error] chat=${chatId}: ${e?.message || e}`);
    return { ok: false };
  }
}

async function sendDocumentBuffer(chatId, filename, bufferOrString, mimeType, caption) {
  const token = getBotToken();
  if (!chatId || !token) return { ok: false, skipped: true };
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const formData = new FormData();
      formData.append('chat_id', String(chatId));
      if (caption) {
        formData.append('caption', caption);
        formData.append('parse_mode', 'HTML');
      }
      const blob = new Blob([bufferOrString], { type: mimeType });
      formData.append('document', blob, filename);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      const res = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => ({ ok: false }));
      if (data?.ok) return data;

      const code = data?.error_code;
      if (code === 400 || code === 403) {
        console.warn(`[TG Skip ${code}] sendDocument chat=${chatId}: ${data?.description || ''}`);
        return { ok: false, skipped: true };
      }

      if (attempt < maxAttempts) {
        await sleep(1200 * attempt);
      } else {
        console.warn(`[TG sendDocument Fail] chat=${chatId}: ${data?.description || ''}`);
        return data;
      }
    } catch (e) {
      if (attempt < maxAttempts) {
        await sleep(1200 * attempt);
      } else {
        console.warn(`[TG sendDocument Network Error] chat=${chatId}: ${e?.message || e}`);
        return { ok: false };
      }
    }
  }
  return { ok: false };
}

async function notifyAllMasters(text, replyMarkup, photoFileId = '') {
  for (const mId of db.masterChatIds) {
    try {
      await sendMessage(mId, text, replyMarkup);
      if (photoFileId) {
        await sendPhoto(mId, photoFileId, '📸 <b>Прикріплене фото техпаспорта / VIN-коду до заявки</b>');
      }
    } catch (e) {
      console.warn(`[notifyAllMasters Error] master=${mId}: ${e?.message || e}`);
    }
  }
}

// ----------------------------------------------------------------------------
// 6. Optional Gemini Vision VIN OCR (when user sends photo of техпаспорт)
// ----------------------------------------------------------------------------
async function tryExtractVinFromPhoto(fileId) {
  const token = getBotToken();
  const apiKey = process.env.GEMINI_API_KEY || GEMINI_API_KEY;
  if (!apiKey || !fileId || !token) return null;
  try {
    const fileRes = await tgCall('getFile', { file_id: fileId });
    const filePath = String(fileRes?.result?.file_path || '');
    if (!filePath || filePath.includes('..') || !/^[a-zA-Z0-9._/-]+$/.test(filePath)) return null;

    const imgResp = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
    if (!imgResp.ok) return null;
    const base64Data = Buffer.from(await imgResp.arrayBuffer()).toString('base64');

    const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    for (const model of models) {
      try {
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Data } },
                    {
                      text:
                        'Analyze this image (car registration certificate / техпаспорт or windshield VIN plate). ' +
                        'Find the 17-character vehicle VIN code (A-H, J-N, P, R-Z, 0-9). Reply ONLY with the 17-character VIN or NONE.',
                    },
                  ],
                },
              ],
            }),
          }
        );
        const gJson = await gRes.json();
        const text = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const matches = text.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g) || [];
        for (const m of matches) {
          const digitsCount = (m.match(/\d/g) || []).length;
          if (digitsCount >= 3) return m;
        }
      } catch {
        // Fallback to next model
      }
    }
  } catch (e) {
    console.warn(`[VIN OCR Warn] ${e?.message || e}`);
  }
  return null;
}

// ----------------------------------------------------------------------------
// 7. Keyboards (Strictly Ukrainian, 1-button-per-row for long labels)
// ----------------------------------------------------------------------------
function getReplyMainKeyboard(chatId) {
  const keyboard = [
    [{ text: '📅 Записатися на СТО' }, { text: '🚗 Мій гараж' }],
    [{ text: '🛣 Оновити пробіг' }, { text: '🔔 Нагадування про ТО' }],
    [{ text: '📖 Історія обслуговування' }, { text: '🚗 Статус мого авто' }],
    [{ text: '📍 Карта та контакти' }, { text: '👨‍🔧 Зв’язатися з Ростиславом' }],
  ];
  if (isMaster(chatId)) {
    keyboard.push([{ text: '👑 Пульт майстра' }, { text: '👥 База клієнтів' }]);
  }
  return {
    keyboard,
    resize_keyboard: true,
    is_persistent: true,
  };
}

function getCancelReplyKeyboard() {
  return {
    keyboard: [[{ text: CANCEL_BUTTON_TEXT }]],
    resize_keyboard: true,
    one_time_keyboard: false,
  };
}

function getPhoneRequestReplyKeyboard() {
  return {
    keyboard: [
      [{ text: SEND_PHONE_BUTTON_TEXT, request_contact: true }],
      [{ text: CANCEL_BUTTON_TEXT }],
    ],
    resize_keyboard: true,
    one_time_keyboard: true,
  };
}

function getMainMenuInlineKeyboard(chatId) {
  const rows = [
    [{ text: '📅 Записатися на СТО', callback_data: 'menu_book' }],
    [{ text: '🚗 Мій гараж та редагування авто', callback_data: 'menu_garage' }],
    [{ text: '🛣 Оновити пробіг авто', callback_data: 'menu_update_mileage' }],
    [{ text: '🔔 Нагадування про ТО', callback_data: 'menu_to_reminder' }],
    [{ text: '📖 Історія обслуговування', callback_data: 'menu_service_history' }],
    [{ text: '🚗 Статус моєї заявки', callback_data: 'menu_status' }],
    [{ text: '📍 Карта проїзду (Волинська, 65)', callback_data: 'menu_map' }],
    [{ text: '👨‍🔧 Зв’язатися з Ростиславом', callback_data: 'menu_contact_rostislav' }],
  ];
  if (isMaster(chatId)) {
    rows.push([{ text: '👑 Пульт майстра СТО', callback_data: 'master_dashboard' }]);
    rows.push([{ text: '👥 База клієнтів СТО', callback_data: 'master_clients:1' }]);
  }
  return { inline_keyboard: rows };
}

// ----------------------------------------------------------------------------
// 8. Formatting Helpers (HTML <code> for 1-click copy of VIN / Plate / Phone)
// ----------------------------------------------------------------------------
const STATUS_LABELS = {
  pending: '⏳ Очікує підтвердження',
  confirmed: '✅ Підтверджено',
  diagnostics: '🔍 На діагностиці',
  in_progress: '🔧 В роботі',
  waiting_parts: '📦 Чекаємо запчастини',
  ready: '🏁 Авто готове до видачі',
  completed: '🎉 Видано клієнту',
  cancelled: '❌ Скасовано',
};

function formatBookingCard(b) {
  const carTitle = escapeHtml(`${b.carBrand} ${b.carModel}${b.carYear ? ` (${b.carYear})` : ''}`.trim());
  const plateLine = b.plate ? `\n🚘 <b>Держномер:</b> <code>${escapeHtml(b.plate)}</code>` : '';
  const vinLine =
    b.vin && b.vin !== 'Не вказано'
      ? `<code>${escapeHtml(b.vin)}</code>`
      : b.vinPhotoFileId
        ? '📸 Фото техпаспорта прикріплено'
        : 'Не вказано';

  return (
    `📋 <b>Заявка #${escapeHtml(b.id)}</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `📌 <b>Статус:</b> ${STATUS_LABELS[b.status] || escapeHtml(b.status)}\n` +
    `👤 <b>Клієнт:</b> ${escapeHtml(b.clientName)}\n` +
    `📞 <b>Телефон:</b> <code>${escapeHtml(b.phone)}</code>\n` +
    `🚗 <b>Авто:</b> ${carTitle}${plateLine}\n` +
    `🔢 <b>VIN:</b> ${vinLine}\n` +
    `🛣 <b>Пробіг:</b> ${(b.mileage || 0).toLocaleString('uk-UA')} км\n` +
    `🔧 <b>Роботи / скарга:</b> ${escapeHtml(b.serviceType)}\n` +
    `📅 <b>Дата візиту:</b> ${escapeHtml(b.preferredDate)}\n` +
    `⏰ <b>Час візиту:</b> ${escapeHtml(b.preferredTime)}` +
    (b.masterNotes ? `\n📝 <b>Нотатка майстра:</b> ${escapeHtml(b.masterNotes)}` : '')
  );
}

function getMasterBookingKeyboard(b) {
  const rows = [
    [{ text: '✅ Підтверджено', callback_data: `mst_st:${b.id}:confirmed` }],
    [{ text: '🔍 На діагностиці', callback_data: `mst_st:${b.id}:diagnostics` }],
    [{ text: '🔧 В роботі', callback_data: `mst_st:${b.id}:in_progress` }],
    [{ text: '📦 Чекаємо запчастини', callback_data: `mst_st:${b.id}:waiting_parts` }],
    [{ text: '🏁 Авто готове до видачі', callback_data: `mst_st:${b.id}:ready` }],
    [{ text: '🎉 Видано (Завершити заявку)', callback_data: `mst_st:${b.id}:completed` }],
    [{ text: '✍️ Написати коментар клієнту', callback_data: `mst_note:${b.id}` }],
    [{ text: '❌ Скасувати заявку', callback_data: `mst_st:${b.id}:cancelled` }],
  ];
  if (b.vinPhotoFileId) {
    rows.push([{ text: '📸 Показати фото техпаспорта', callback_data: `mst_bk_photo:${b.id}` }]);
  }
  rows.push([{ text: '⬅️ До списку всіх заявок', callback_data: 'master_bookings:1' }]);
  return { inline_keyboard: rows };
}

function formatClientCardForMaster(c) {
  const cars = getClientCars(c);
  const carsBlock =
    cars.length > 0
      ? cars
          .map((car, i) => {
            const plateStr = car.plate ? ` | Держномер: <code>${escapeHtml(car.plate)}</code>` : '';
            const vinStr =
              car.vin && car.vin !== 'Не вказано'
                ? `<code>${escapeHtml(car.vin)}</code>`
                : car.vinPhotoFileId
                  ? '📸 Фото техпаспорта'
                  : 'Не вказано';
            const histCount = Array.isArray(car.serviceHistory) ? car.serviceHistory.length : 0;
            return (
              `<b>${i + 1}. ${escapeHtml(getCarLabel(car))}</b>\n` +
              `   🔢 VIN: ${vinStr}${plateStr}\n` +
              `   🛣 Пробіг: ${(car.mileage || 0).toLocaleString('uk-UA')} км | 📖 Записів ТО: ${histCount}`
            );
          })
          .join('\n\n')
      : '<i>Автомобілі не додані</i>';

  return (
    `🗂 <b>Картка клієнта #${escapeHtml(c.id)}</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Ім’я:</b> ${escapeHtml(c.name)}\n` +
    `📞 <b>Телефон:</b> <code>${escapeHtml(c.phone)}</code>\n` +
    `🗓 <b>Реєстрація:</b> ${formatDateUk(c.registeredAt)}\n` +
    `🔧 <b>Візитів на СТО:</b> ${c.totalVisits || 0}\n` +
    `📝 <b>Примітка:</b> ${escapeHtml(c.notes || 'Немає')}\n\n` +
    `🚗 <b>Автомобілі клієнта (${cars.length}):</b>\n${carsBlock}`
  );
}

function formatToReminderForCar(car) {
  const current = Number(car.mileage) || 0;
  const lastSvc = Number(car.lastServiceMileageKm) || current;
  const interval = Number(car.serviceIntervalKm) || 10000;
  const nextSvcMileage = lastSvc + interval;
  const remainingKm = nextSvcMileage - current;

  let statusLine = '';
  if (current === 0) {
    statusLine = 'ℹ️ Оновіть поточний пробіг, щоб отримати точний розрахунок ТО.';
  } else if (remainingKm <= 0) {
    statusLine = `🔴 <b>УВАГА! Планове ТО прострочено на ${Math.abs(remainingKm).toLocaleString('uk-UA')} км!</b> Рекомендуємо записатися найближчим часом.`;
  } else if (remainingKm <= 1500) {
    statusLine = `🟡 <b>Незабаром планове ТО!</b> Залишилось <b>${remainingKm.toLocaleString('uk-UA')} км</b>.`;
  } else {
    statusLine = `🟢 <b>Все чудово!</b> До наступного планового ТО залишилось <b>${remainingKm.toLocaleString('uk-UA')} км</b>.`;
  }

  return (
    `🔔 <b>Нагадування про ТО — ${escapeHtml(getCarLabel(car))}</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `🔢 <b>VIN:</b> <code>${escapeHtml(car.vin || 'Не вказано')}</code>\n` +
    `🛣 <b>Поточний пробіг:</b> ${current.toLocaleString('uk-UA')} км\n` +
    `🛠 <b>Останнє ТО на пробігу:</b> ${lastSvc.toLocaleString('uk-UA')} км${car.lastServiceDate ? ` (${escapeHtml(car.lastServiceDate)})` : ''}\n` +
    `📏 <b>Регламент заміни мастила:</b> кожні ${interval.toLocaleString('uk-UA')} км\n` +
    `🎯 <b>Наступне ТО на:</b> ${nextSvcMileage.toLocaleString('uk-UA')} км\n\n` +
    `${statusLine}`
  );
}

// ----------------------------------------------------------------------------
// 9. CSV Export (UTF-8 with BOM \uFEFF + semicolon ; for Excel & Google Sheets)
// ----------------------------------------------------------------------------
function csvCell(val) {
  let s = String(val ?? '').replace(/\r?\n/g, ' ').trim();
  // Neutralize Excel / Sheets formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(';') || s.includes('"') || s.startsWith("'")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function generateClientsCsvBuffer() {
  const header = ['ID', "Ім'я", 'Телефон', 'Авто', 'Рік', 'VIN', 'Пробіг', 'Дата реєстрації'].join(';');
  const lines = [header];

  for (const c of db.clients) {
    const cars = getClientCars(c);
    const regDate = formatDateUk(c.registeredAt);
    if (cars.length === 0) {
      lines.push(
        [
          csvCell(c.id),
          csvCell(c.name),
          csvCell(c.phone),
          csvCell(`${c.carBrand || ''} ${c.carModel || ''}`.trim() || 'Не вказано'),
          csvCell(c.carYear || ''),
          csvCell(c.vin || 'Не вказано'),
          csvCell(c.lastMileage || 0),
          csvCell(regDate),
        ].join(';')
      );
    } else {
      for (const car of cars) {
        lines.push(
          [
            csvCell(c.id),
            csvCell(c.name),
            csvCell(c.phone),
            csvCell(`${car.carBrand || ''} ${car.carModel || ''}`.trim()),
            csvCell(car.carYear || ''),
            csvCell(car.vin || 'Не вказано'),
            csvCell(car.mileage || 0),
            csvCell(regDate),
          ].join(';')
        );
      }
    }
  }

  // UTF-8 with BOM (\uFEFF) so Windows Excel opens Ukrainian text & columns cleanly
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

// ----------------------------------------------------------------------------
// 10. Multi-Garage Action Dispatcher (mandatory car choice if >= 2 cars)
// ----------------------------------------------------------------------------
async function dispatchMultiGarageAction(chatId, action) {
  const client = findClientByChatId(chatId);
  const cars = getClientCars(client);

  // Action: Booking
  if (action === 'book') {
    if (cars.length === 0) {
      await startStrictCarFsm(chatId, 'booking');
      return;
    }

    const rows = cars.map((car, idx) => [
      {
        text: `🚗 ${getCarLabel(car)}${car.vin && car.vin.length === 17 ? ` (…${car.vin.slice(-6)})` : ''}`,
        callback_data: `mg_pick:book:${idx}`,
      },
    ]);
    rows.push([{ text: '➕ Додати інше авто та записатися', callback_data: 'mg_add_car_book' }]);
    rows.push([{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }]);

    await sendMessage(
      chatId,
      `📅 <b>Запис на СТО «V8 service»</b>\n\n` +
        (cars.length >= 2
          ? `У вашому гаражі <b>${cars.length} авто</b>. Оберіть, яку саме машину ви хочете записати на сервіс:`
          : `Оберіть ваше збережене авто або додайте іншу машину:`),
      { inline_keyboard: rows }
    );
    return;
  }

  // Other car-specific actions require at least 1 car
  if (cars.length === 0) {
    await sendMessage(
      chatId,
      `🚗 <b>Ваш гараж поки порожній.</b>\nДодайте ваш перший автомобіль, щоб оновлювати пробіг, стежити за ТО та переглядати історію ремонтів:`,
      {
        inline_keyboard: [
          [{ text: '➕ Додати автомобіль у гараж', callback_data: 'garage_add_car' }],
          [{ text: '📅 Записатися на СТО з новим авто', callback_data: 'mg_add_car_book' }],
          [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
        ],
      }
    );
    return;
  }

  // If 2 or more cars -> ALWAYS show car selection buttons first!
  if (cars.length >= 2) {
    const titles = {
      mileage: '🛣 <b>Оновлення пробігу</b>\nОберіть автомобіль, для якого потрібно оновити пробіг:',
      edit_car: '✏️ <b>Редагування даних авто / VIN</b>\nОберіть автомобіль для редагування:',
      to_reminder: '🔔 <b>Нагадування про ТО</b>\nОберіть автомобіль, щоб перевірити регламент ТО:',
      history: '📖 <b>Історія обслуговування</b>\nОберіть автомобіль для перегляду електронної сервісної книжки:',
    };

    const rows = cars.map((car, idx) => [
      {
        text: `🚗 ${getCarLabel(car)} • ${(car.mileage || 0).toLocaleString('uk-UA')} км`,
        callback_data: `mg_pick:${action}:${idx}`,
      },
    ]);
    rows.push([{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }]);

    await sendMessage(chatId, titles[action] || '🚗 Оберіть автомобіль:', { inline_keyboard: rows });
    return;
  }

  // Exactly 1 car -> execute directly on index 0
  await executeCarAction(chatId, action, 0);
}

async function executeCarAction(chatId, action, carIdx) {
  const client = findClientByChatId(chatId);
  const cars = getClientCars(client);
  const car = cars[carIdx];
  if (!client || !car) {
    await sendMessage(chatId, '⚠️ Автомобіль не знайдено. Спробуйте відкрити гараж ще раз.', getReplyMainKeyboard(chatId));
    return;
  }

  const session = getSession(chatId);

  if (action === 'mileage') {
    session.step = 'FSM_UPDATE_CAR_MILEAGE';
    session.draft = { carIdx };
    await sendMessage(
      chatId,
      `🛣 <b>Оновлення пробігу для ${escapeHtml(getCarLabel(car))}</b>\n` +
        `Поточний збережений пробіг: <b>${(car.mileage || 0).toLocaleString('uk-UA')} км</b>\n\n` +
        `Введіть новий актуальний пробіг числом (від 1 до 2 000 000 км):`,
      getCancelReplyKeyboard()
    );
    return;
  }

  if (action === 'edit_car') {
    const vinText =
      car.vin && car.vin !== 'Не вказано'
        ? `<code>${escapeHtml(car.vin)}</code>`
        : car.vinPhotoFileId
          ? '📸 Фото техпаспорта'
          : 'Не вказано';
    await sendMessage(
      chatId,
      `🚗 <b>Редагування авто: ${escapeHtml(getCarLabel(car))}</b>\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `🔢 <b>VIN-код:</b> ${vinText}\n` +
        `🚘 <b>Держномер:</b> ${car.plate ? `<code>${escapeHtml(car.plate)}</code>` : 'Не вказано'}\n` +
        `🗓 <b>Рік випуску:</b> ${car.carYear || 'Не вказано'}\n` +
        `🛣 <b>Пробіг:</b> ${(car.mileage || 0).toLocaleString('uk-UA')} км\n\n` +
        `Оберіть, що саме бажаєте оновити:`,
      {
        inline_keyboard: [
          [{ text: '✏️ Змінити марку та модель авто', callback_data: `car_ed:${carIdx}:model` }],
          [{ text: '🗓 Змінити рік випуску авто', callback_data: `car_ed:${carIdx}:year` }],
          [{ text: '🔢 Оновити VIN-код або надіслати фото техпаспорта', callback_data: `car_ed:${carIdx}:vin` }],
          [{ text: '🚘 Додати / змінити держномер авто', callback_data: `car_ed:${carIdx}:plate` }],
          [{ text: '🛣 Оновити пробіг авто', callback_data: `mg_pick:mileage:${carIdx}` }],
          [{ text: '⬅️ Назад у мій гараж', callback_data: 'menu_garage' }],
        ],
      }
    );
    return;
  }

  if (action === 'to_reminder') {
    await sendMessage(chatId, formatToReminderForCar(car), {
      inline_keyboard: [
        [{ text: '📅 Записати це авто на ТО', callback_data: `mg_pick:book:${carIdx}` }],
        [{ text: '🛣 Оновити пробіг цього авто', callback_data: `mg_pick:mileage:${carIdx}` }],
        [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
      ],
    });
    return;
  }

  if (action === 'history') {
    const history = Array.isArray(car.serviceHistory) ? car.serviceHistory : [];
    const carBookings = db.bookings.filter(
      (b) =>
        String(b.telegramChatId) === String(chatId) &&
        ((b.carId && b.carId === car.id) ||
          (`${b.carBrand} ${b.carModel}`.toLowerCase() === `${car.carBrand} ${car.carModel}`.toLowerCase()))
    );

    let msg = `📖 <b>Електронна сервісна книжка — ${escapeHtml(getCarLabel(car))}</b>\n`;
    msg += `🔢 <b>VIN:</b> <code>${escapeHtml(car.vin || 'Не вказано')}</code>\n`;
    msg += `━━━━━━━━━━━━━━━━━━\n\n`;

    if (history.length > 0) {
      msg += `🛠 <b>Виконані роботи на СТО «V8 service»:</b>\n`;
      msg += history
        .map(
          (rec, i) =>
            `${i + 1}. <b>${escapeHtml(rec.date)}</b> — Пробіг: <b>${(rec.mileage || 0).toLocaleString('uk-UA')} км</b>\n` +
            `   🔧 ${escapeHtml(rec.description)}`
        )
        .join('\n\n');
    } else {
      msg += `ℹ️ Записів про виконані ремонти від майстра поки немає.`;
    }

    if (carBookings.length > 0) {
      msg += `\n\n📋 <b>Останні заявки по цьому авто:</b>\n`;
      msg += carBookings
        .slice(0, 5)
        .map(
          (b) =>
            `• <b>#${escapeHtml(b.id)}</b> (${escapeHtml(b.preferredDate)}) — ${escapeHtml(b.serviceType)} [${STATUS_LABELS[b.status] || escapeHtml(b.status)}]`
        )
        .join('\n');
    }

    await sendMessage(chatId, msg, {
      inline_keyboard: [
        [{ text: '📅 Записати це авто на сервіс', callback_data: `mg_pick:book:${carIdx}` }],
        [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
      ],
    });
    return;
  }

  if (action === 'book') {
    // Booking with an existing saved car -> update/verify mileage -> phone -> date -> time -> service -> confirm
    session.step = 'FSM_EXISTING_CAR_MILEAGE';
    session.draft = {
      mode: 'booking_existing_car',
      existingCarIdx: carIdx,
      carId: car.id,
      carBrand: car.carBrand,
      carModel: car.carModel,
      carYear: car.carYear || 0,
      plate: car.plate || '',
      vin: car.vin || 'Не вказано',
      vinPhotoFileId: car.vinPhotoFileId || '',
      mileage: car.mileage || 0,
      clientName: client.name,
      savedPhone: client.phone !== 'Не вказано' ? client.phone : '',
    };

    await sendMessage(
      chatId,
      `🚗 <b>Обрано авто: ${escapeHtml(getCarLabel(car))}</b>\n` +
        `🔢 <b>VIN:</b> <code>${escapeHtml(car.vin || 'Не вказано')}</code>\n` +
        `🛣 <b>Попередній пробіг:</b> ${(car.mileage || 0).toLocaleString('uk-UA')} км\n\n` +
        `Введіть <b>актуальний пробіг (числом в км)</b> для запису:`,
      getCancelReplyKeyboard()
    );
    if (car.mileage > 0) {
      await sendMessage(chatId, 'Або підтвердіть попередній пробіг кнопкою нижче:', {
        inline_keyboard: [
          [{ text: `✅ Залишити пробіг ${car.mileage.toLocaleString('uk-UA')} км`, callback_data: 'fsm_keep_mileage' }],
        ],
      });
    }
  }
}

// ----------------------------------------------------------------------------
// 11. Strict Step-by-Step FSM Flow (1 question = 1 field, save ONLY on confirm)
// ----------------------------------------------------------------------------
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_SESSIONS = 2000;

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [k, s] of sessions.entries()) {
    if (now - (s.updatedAt || 0) > SESSION_TTL_MS) {
      sessions.delete(k);
    }
  }
  if (sessions.size > MAX_SESSIONS) {
    const excess = sessions.size - MAX_SESSIONS;
    let removed = 0;
    for (const k of sessions.keys()) {
      sessions.delete(k);
      if (++removed >= excess) break;
    }
  }
}

function getSession(chatId) {
  if (sessions.size > 500) pruneExpiredSessions();
  const existing = sessions.get(chatId);
  if (!existing || Date.now() - (existing.updatedAt || 0) > SESSION_TTL_MS) {
    const fresh = { step: 'IDLE', draft: {}, updatedAt: Date.now() };
    sessions.set(chatId, fresh);
    return fresh;
  }
  existing.updatedAt = Date.now();
  return existing;
}

function resetSession(chatId) {
  sessions.set(chatId, { step: 'IDLE', draft: {}, updatedAt: Date.now() });
}

async function startStrictCarFsm(chatId, mode = 'booking') {
  const client = findClientByChatId(chatId);
  const session = getSession(chatId);
  session.step = 'FSM_CAR_MAKE_MODEL';
  session.draft = {
    mode, // 'booking' | 'add_car'
    clientName: client?.name || '',
    savedPhone: client?.phone && client.phone !== 'Не вказано' ? client.phone : '',
  };

  const title = mode === 'add_car' ? '➕ <b>Додавання нового авто в гараж</b>' : '📅 <b>Запис на СТО «V8 service»</b>';
  await sendMessage(
    chatId,
    `${title}\n\n` +
      `<b>Крок 1:</b> Введіть <b>марку та модель автомобіля</b> (наприклад: <i>BMW X5</i> або <i>Land Rover Discovery</i>):`,
    getCancelReplyKeyboard()
  );
}

async function promptForPhoneStep(chatId, session) {
  session.step = 'FSM_PHONE';
  await sendMessage(
    chatId,
    `📞 <b>Крок 5: Номер телефону для зв’язку</b>\n\n` +
      `Натисніть кнопку <b>«${SEND_PHONE_BUTTON_TEXT}»</b> нижче або введіть номер вручну (лише цифри у форматі <code>0XXXXXXXXX</code> чи <code>+380XXXXXXXXX</code>, без слів і дати):`,
    getPhoneRequestReplyKeyboard()
  );

  if (session.draft.savedPhone) {
    const check = validatePhoneStrict(session.draft.savedPhone, true);
    if (check.ok) {
      await sendMessage(chatId, `Або використайте ваш збережений номер <code>${escapeHtml(check.phone)}</code>:`, {
        inline_keyboard: [
          [{ text: `✅ Використати мій номер ${check.phone}`, callback_data: 'fsm_use_saved_phone' }],
        ],
      });
    }
  }
}

async function promptForVisitDateStep(chatId, session) {
  session.step = 'FSM_VISIT_DATE';
  await sendMessage(chatId, '📅 <b>Крок 6: Бажана дата візиту на СТО</b>', getCancelReplyKeyboard());
  await sendMessage(chatId, 'Оберіть зручний день візиту:', {
    inline_keyboard: [
      [{ text: '📅 Сьогодні', callback_data: 'fsm_date:Сьогодні' }],
      [{ text: '📅 Завтра', callback_data: 'fsm_date:Завтра' }],
      [{ text: '🗓 Інша дата (ввести вручну)', callback_data: 'fsm_date:custom' }],
    ],
  });
}

async function promptForVisitTimeStep(chatId, session) {
  session.step = 'FSM_VISIT_TIME';
  await sendMessage(
    chatId,
    `⏰ <b>Оберіть бажаний час візиту (${escapeHtml(session.draft.preferredDate)})</b> або напишіть свій час у чат:`,
    {
      inline_keyboard: [
        [{ text: '🕘 09:00 — Ранок', callback_data: 'fsm_time:09:00' }],
        [{ text: '🕚 11:00 — До обіду', callback_data: 'fsm_time:11:00' }],
        [{ text: '🕐 13:00 — Обід', callback_data: 'fsm_time:13:00' }],
        [{ text: '🕒 15:00 — Після обіду', callback_data: 'fsm_time:15:00' }],
        [{ text: '🕔 17:00 — Вечір', callback_data: 'fsm_time:17:00' }],
      ],
    }
  );
}

async function promptForServiceStep(chatId, session) {
  session.step = 'FSM_SERVICE';
  await sendMessage(
    chatId,
    `🔧 <b>Оберіть вид робіт</b> або напишіть своїми словами, що потрібно зробити в авто:`,
    {
      inline_keyboard: [
        [{ text: '🛢 Планове ТО (мастило + фільтри)', callback_data: 'fsm_svc:to' }],
        [{ text: '⚙️ Діагностика та ремонт ходової', callback_data: 'fsm_svc:chassis' }],
        [{ text: '🛑 Гальмівна система (колодки / диски)', callback_data: 'fsm_svc:brakes' }],
        [{ text: '💻 Комп’ютерна діагностика (OBD2)', callback_data: 'fsm_svc:obd' }],
        [{ text: '⚡ Ремонт двигуна / ГРМ / V6-V8', callback_data: 'fsm_svc:engine' }],
      ],
    }
  );
}

async function showFsmSummaryConfirmation(chatId, session) {
  session.step = 'FSM_CONFIRM';
  const d = session.draft;
  const vinDisplay =
    d.vin && d.vin !== 'Не вказано'
      ? `<code>${escapeHtml(d.vin)}</code>`
      : d.vinPhotoFileId
        ? '📸 Фото техпаспорта прикріплено'
        : 'Не вказано';

  let text = '';
  if (d.mode === 'add_car') {
    text =
      `📋 <b>Перевірте дані нового автомобіля перед збереженням:</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🚗 <b>Авто:</b> ${escapeHtml(d.carBrand)} ${escapeHtml(d.carModel)}\n` +
      `🗓 <b>Рік випуску:</b> ${d.carYear}\n` +
      `🛣 <b>Пробіг:</b> ${(d.mileage || 0).toLocaleString('uk-UA')} км\n` +
      `🔢 <b>VIN-код:</b> ${vinDisplay}\n\n` +
      `Якщо все вірно — натисніть <b>«✅ Підтвердити»</b>:`;
  } else {
    text =
      `📋 <b>Перевірте заявку перед відправкою на СТО «V8 service»:</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🚗 <b>Авто:</b> ${escapeHtml(d.carBrand)} ${escapeHtml(d.carModel)}${d.carYear ? ` (${d.carYear})` : ''}\n` +
      `🛣 <b>Пробіг:</b> ${(d.mileage || 0).toLocaleString('uk-UA')} км\n` +
      `🔢 <b>VIN-код:</b> ${vinDisplay}\n` +
      `📞 <b>Телефон:</b> <code>${escapeHtml(d.phone)}</code>\n` +
      `📅 <b>Дата візиту:</b> ${escapeHtml(d.preferredDate)}\n` +
      `⏰ <b>Час візиту:</b> ${escapeHtml(d.preferredTime)}\n` +
      `🔧 <b>Послуга / опис:</b> ${escapeHtml(d.serviceType)}\n\n` +
      `Підтверджуєте відправку заявки майстру?`;
  }

  await sendMessage(chatId, text, {
    inline_keyboard: [
      [{ text: '✅ Підтвердити', callback_data: 'fsm_confirm_yes' }],
      [{ text: '✏️ Заповнити заново', callback_data: 'fsm_confirm_restart' }],
      [{ text: '❌ Скасувати', callback_data: 'fsm_confirm_cancel' }],
    ],
  });
}

async function commitFsmToDatabase(chatId, fromUser, session) {
  const d = session.draft;
  let client = findClientByChatId(chatId);
  const fallbackName =
    d.clientName ||
    [fromUser?.first_name, fromUser?.last_name].filter(Boolean).join(' ').trim() ||
    'Клієнт СТО';

  if (!client) {
    client = normalizeClientRecord({
      id: `CL-${Date.now().toString().slice(-5)}`,
      name: fallbackName,
      phone: d.phone || 'Не вказано',
      telegramChatId: String(chatId),
      totalVisits: 0,
      registeredAt: new Date().toISOString(),
      cars: [],
    });
    db.clients.unshift(client);
  } else {
    if (d.phone) client.phone = d.phone;
    if ((!client.name || client.name === 'Клієнт СТО') && fallbackName) {
      client.name = fallbackName;
    }
  }

  // Upsert car into client's multi-garage
  let targetCar = null;
  if (d.mode === 'booking_existing_car' && typeof d.existingCarIdx === 'number' && client.cars[d.existingCarIdx]) {
    targetCar = client.cars[d.existingCarIdx];
    targetCar.mileage = Number(d.mileage) || targetCar.mileage;
  } else {
    targetCar = normalizeCarRecord(
      {
        id: `CAR-${Date.now().toString().slice(-5)}`,
        carBrand: d.carBrand,
        carModel: d.carModel,
        carYear: d.carYear,
        plate: d.plate || '',
        vin: d.vin || 'Фото техпаспорта',
        vinPhotoFileId: d.vinPhotoFileId || '',
        mileage: d.mileage,
        lastServiceMileageKm: d.mileage,
        serviceHistory: [],
      },
      client.cars.length
    );
    client.cars.push(targetCar);
  }

  syncClientPrimaryCarFields(client);

  // Mode 1: Only adding car to garage
  if (d.mode === 'add_car') {
    saveDatabase();
    resetSession(chatId);
    await sendMessage(
      chatId,
      `✅ <b>Автомобіль ${escapeHtml(getCarLabel(targetCar))} успішно додано у ваш гараж!</b>`,
      getReplyMainKeyboard(chatId)
    );
    await showClientGarage(chatId);
    return;
  }

  // Mode 2: Creating booking
  client.totalVisits = (client.totalVisits || 0) + 1;
  const booking = normalizeBookingRecord({
    id: `V8-${Math.floor(1000 + Math.random() * 9000)}`,
    clientId: client.id,
    clientName: client.name,
    phone: client.phone,
    telegramChatId: String(chatId),
    carId: targetCar.id,
    carBrand: targetCar.carBrand,
    carModel: targetCar.carModel,
    carYear: targetCar.carYear,
    plate: targetCar.plate,
    vin: targetCar.vin,
    vinPhotoFileId: targetCar.vinPhotoFileId || d.vinPhotoFileId || '',
    mileage: targetCar.mileage,
    serviceType: d.serviceType || 'Обслуговування та діагностика',
    preferredDate: d.preferredDate || 'За домовленістю',
    preferredTime: d.preferredTime || 'За домовленістю',
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  db.bookings.unshift(booking);
  saveDatabase();
  resetSession(chatId);

  await sendMessage(
    chatId,
    `🎉 <b>Заявку #${escapeHtml(booking.id)} успішно надіслано на СТО «V8 service»!</b>\n\n` +
      `${formatBookingCard(booking)}\n\n` +
      `📍 <b>Адреса:</b> ${STO_CONFIG.city}, ${STO_CONFIG.address}\n` +
      `Очікуйте сповіщення про підтвердження від майстра Ростислава!`,
    getReplyMainKeyboard(chatId)
  );

  await notifyAllMasters(
    `🔔 <b>НОВА ЗАЯВКА НА СТО «V8 service»!</b>\n\n${formatBookingCard(booking)}`,
    getMasterBookingKeyboard(booking),
    booking.vinPhotoFileId
  );
}

// ----------------------------------------------------------------------------
// 12. Client Garage & Profile Screens
// ----------------------------------------------------------------------------
async function showClientGarage(chatId) {
  const client = findClientByChatId(chatId);
  const cars = getClientCars(client);

  let text =
    `🚗 <b>Мій гараж та профіль — СТО «V8 service»</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Ім’я:</b> ${escapeHtml(client?.name || 'Не вказано')}\n` +
    `📞 <b>Телефон:</b> ${client?.phone && client.phone !== 'Не вказано' ? `<code>${escapeHtml(client.phone)}</code>` : 'Не вказано'}\n` +
    `🔧 <b>Візитів на СТО:</b> ${client?.totalVisits || 0}\n\n`;

  if (cars.length === 0) {
    text += `<i>У вашому гаражі поки немає збережених автомобілів.</i>`;
  } else {
    text += `<b>Збережені автомобілі (${cars.length}):</b>\n`;
    text += cars
      .map(
        (car, idx) =>
          `${idx + 1}. <b>${escapeHtml(getCarLabel(car))}</b>\n` +
          `   🔢 VIN: <code>${escapeHtml(car.vin || 'Не вказано')}</code>\n` +
          `   🛣 Пробіг: ${(car.mileage || 0).toLocaleString('uk-UA')} км`
      )
      .join('\n\n');
  }

  await sendMessage(chatId, text, {
    inline_keyboard: [
      [{ text: '➕ Додати новий автомобіль у гараж', callback_data: 'garage_add_car' }],
      [{ text: '✏️ Редагувати дані авто / VIN', callback_data: 'menu_edit_car' }],
      [{ text: '🛣 Оновити пробіг авто', callback_data: 'menu_update_mileage' }],
      [{ text: '🔔 Перевірити нагадування про ТО', callback_data: 'menu_to_reminder' }],
      [{ text: '📖 Відкрити історію обслуговування', callback_data: 'menu_service_history' }],
      [{ text: '👤 Змінити моє ім’я або телефон', callback_data: 'profile_edit_menu' }],
      [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
    ],
  });
}

// ----------------------------------------------------------------------------
// 13. Master Dashboard, Paginated Client Base, Search & Service Book
// ----------------------------------------------------------------------------
const CLIENTS_PER_PAGE = 6;
const BOOKINGS_PER_PAGE = 6;

async function showMasterDashboard(chatId) {
  const pending = db.bookings.filter((b) => b.status === 'pending').length;
  const active = db.bookings.filter((b) => ['confirmed', 'diagnostics', 'in_progress', 'waiting_parts'].includes(b.status)).length;
  const ready = db.bookings.filter((b) => b.status === 'ready').length;
  const totalCars = db.clients.reduce((sum, c) => sum + getClientCars(c).length, 0);

  await sendMessage(
    chatId,
    `👑 <b>ПУЛЬТ МАЙСТРА — СТО «V8 service»</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `⏳ Нових заявок: <b>${pending}</b>\n` +
      `🔧 Авто в роботі / діагностиці: <b>${active}</b>\n` +
      `🏁 Готові до видачі: <b>${ready}</b>\n` +
      `👥 Клієнтів у базі: <b>${db.clients.length}</b> (Авто: <b>${totalCars}</b>)\n` +
      `🛡 Автобекап бази: <b>щодня о 22:00 (Київ)</b>`,
    {
      inline_keyboard: [
        [{ text: `📋 Всі заявки СТО (${db.bookings.length})`, callback_data: 'master_bookings:1' }],
        [{ text: `👥 База клієнтів (${db.clients.length})`, callback_data: 'master_clients:1' }],
        [{ text: '🔍 Пошук клієнта (ім’я / тел / держномер / VIN)', callback_data: 'master_search' }],
        [{ text: '📥 Завантажити базу (.CSV для Excel)', callback_data: 'master_export_csv' }],
        [{ text: '💾 Бекап бази (.JSON файл)', callback_data: 'master_backup_db' }],
        [{ text: `👤 Майстри СТО (Додати ID • Зараз: ${db.masterChatIds.length})`, callback_data: 'master_manage_admins' }],
        [{ text: '⬅️ Головне меню', callback_data: 'back_main' }],
      ],
    }
  );
}

async function showMasterClientsPage(chatId, page = 1) {
  const total = db.clients.length;
  const totalPages = Math.max(1, Math.ceil(total / CLIENTS_PER_PAGE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * CLIENTS_PER_PAGE;
  const slice = db.clients.slice(start, start + CLIENTS_PER_PAGE);

  const rows = slice.map((c) => {
    const cars = getClientCars(c);
    const carShort = cars.length > 0 ? getCarLabel(cars[0]) : 'Без авто';
    const extraCars = cars.length > 1 ? ` (+${cars.length - 1})` : '';
    return [
      {
        text: `👤 ${c.name} • ${carShort}${extraCars}`,
        callback_data: `mst_cl_open:${c.id}:${safePage}`,
      },
    ];
  });

  // Pagination controls row
  if (totalPages > 1) {
    const navRow = [];
    if (safePage > 1) {
      navRow.push({ text: '⬅️ Назад', callback_data: `master_clients:${safePage - 1}` });
    }
    navRow.push({ text: `Стор. ${safePage}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages) {
      navRow.push({ text: 'Вперед ➡️', callback_data: `master_clients:${safePage + 1}` });
    }
    rows.push(navRow);
  }

  rows.push([{ text: '🔍 Пошук клієнта', callback_data: 'master_search' }]);
  rows.push([{ text: '📥 Завантажити базу (.CSV для Excel)', callback_data: 'master_export_csv' }]);
  rows.push([{ text: '⬅️ Назад у Пульт майстра', callback_data: 'master_dashboard' }]);

  await sendMessage(
    chatId,
    `👥 <b>База клієнтів СТО «V8 service»</b>\n` +
      `Всього клієнтів: <b>${total}</b> | Сторінка <b>${safePage}</b> з <b>${totalPages}</b>\n\n` +
      (total === 0 ? '<i>База клієнтів поки порожня.</i>' : 'Оберіть клієнта для відкриття повної картки:'),
    { inline_keyboard: rows }
  );
}

async function showMasterBookingsPage(chatId, page = 1) {
  const total = db.bookings.length;
  const totalPages = Math.max(1, Math.ceil(total / BOOKINGS_PER_PAGE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * BOOKINGS_PER_PAGE;
  const slice = db.bookings.slice(start, start + BOOKINGS_PER_PAGE);

  const rows = slice.map((b) => {
    const icon = (STATUS_LABELS[b.status] || '📌').split(' ')[0];
    return [
      {
        text: `${icon} #${b.id} • ${b.carBrand} ${b.carModel} (${b.clientName})`,
        callback_data: `mst_bk_open:${b.id}`,
      },
    ];
  });

  if (totalPages > 1) {
    const navRow = [];
    if (safePage > 1) {
      navRow.push({ text: '⬅️ Назад', callback_data: `master_bookings:${safePage - 1}` });
    }
    navRow.push({ text: `Стор. ${safePage}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages) {
      navRow.push({ text: 'Вперед ➡️', callback_data: `master_bookings:${safePage + 1}` });
    }
    rows.push(navRow);
  }

  rows.push([{ text: '⬅️ Назад у Пульт майстра', callback_data: 'master_dashboard' }]);

  await sendMessage(
    chatId,
    `📋 <b>Всі заявки СТО «V8 service»</b>\n` +
      `Всього заявок: <b>${total}</b> | Сторінка <b>${safePage}</b> з <b>${totalPages}</b>\n\n` +
      (total === 0 ? '<i>Активних заявок поки немає.</i>' : 'Натисніть на заявку, щоб змінити статус ремонту або написати клієнту:'),
    { inline_keyboard: rows }
  );
}

async function showMasterClientCard(chatId, clientId, backPage = 1) {
  const c = db.clients.find((item) => item.id === clientId);
  if (!c) {
    await sendMessage(chatId, '⚠️ Клієнта не знайдено в базі.', {
      inline_keyboard: [[{ text: '⬅️ До бази клієнтів', callback_data: `master_clients:${backPage}` }]],
    });
    return;
  }

  const cars = getClientCars(c);
  const rows = cars.map((car, idx) => [
    {
      text: `🚗 Авто #${idx + 1}: ${getCarLabel(car)} (Історія / Редагувати)`,
      callback_data: `mst_car_open:${c.id}:${idx}`,
    },
  ]);

  rows.push([{ text: '✏️ Редагувати ім’я клієнта', callback_data: `mst_cl_ed:${c.id}:name` }]);
  rows.push([{ text: '📞 Редагувати телефон клієнта', callback_data: `mst_cl_ed:${c.id}:phone` }]);
  rows.push([{ text: '📝 Редагувати примітку майстра', callback_data: `mst_cl_ed:${c.id}:notes` }]);
  rows.push([{ text: '🗑 Видалити клієнта з бази', callback_data: `mst_cl_del_ask:${c.id}:${backPage}` }]);
  rows.push([{ text: '⬅️ Назад до списку клієнтів', callback_data: `master_clients:${backPage}` }]);

  await sendMessage(chatId, formatClientCardForMaster(c), { inline_keyboard: rows });
}

async function showMasterCarCard(chatId, clientId, carIdx) {
  const c = db.clients.find((item) => item.id === clientId);
  const car = c && getClientCars(c)[carIdx];
  if (!c || !car) {
    await sendMessage(chatId, '⚠️ Автомобіль не знайдено.');
    return;
  }

  const history = Array.isArray(car.serviceHistory) ? car.serviceHistory : [];
  const historyPreview =
    history.length > 0
      ? history
          .slice(0, 6)
          .map(
            (h, i) =>
              `   ${i + 1}. <b>${escapeHtml(h.date)}</b> (${(h.mileage || 0).toLocaleString('uk-UA')} км) — ${escapeHtml(h.description)}`
          )
          .join('\n')
      : '   <i>Записів про ремонт ще немає</i>';

  const vinStr =
    car.vin && car.vin !== 'Не вказано'
      ? `<code>${escapeHtml(car.vin)}</code>`
      : car.vinPhotoFileId
        ? '📸 Фото техпаспорта'
        : 'Не вказано';

  const text =
    `🚗 <b>Картка авто клієнта ${escapeHtml(c.name)}</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `🚘 <b>Модель:</b> ${escapeHtml(getCarLabel(car))}\n` +
    `🔢 <b>VIN-код:</b> ${vinStr}\n` +
    `🏷 <b>Держномер:</b> ${car.plate ? `<code>${escapeHtml(car.plate)}</code>` : 'Не вказано'}\n` +
    `🛣 <b>Пробіг:</b> ${(car.mileage || 0).toLocaleString('uk-UA')} км\n` +
    `📞 <b>Тел. власника:</b> <code>${escapeHtml(c.phone)}</code>\n\n` +
    `📖 <b>Історія обслуговування (${history.length}):</b>\n${historyPreview}`;

  const rows = [
    [{ text: '📝 Додати запис про ремонт', callback_data: `mst_srv_add:${c.id}:${carIdx}` }],
    [{ text: '🛣 Оновити пробіг авто', callback_data: `mst_car_ed:${c.id}:${carIdx}:mileage` }],
    [{ text: '🔢 Змінити VIN-код авто', callback_data: `mst_car_ed:${c.id}:${carIdx}:vin` }],
    [{ text: '🏷 Змінити держномер авто', callback_data: `mst_car_ed:${c.id}:${carIdx}:plate` }],
  ];
  if (car.vinPhotoFileId) {
    rows.push([{ text: '📸 Показати фото техпаспорта', callback_data: `mst_car_photo:${c.id}:${carIdx}` }]);
  }
  rows.push([{ text: '⬅️ Назад до картки клієнта', callback_data: `mst_cl_open:${c.id}:1` }]);

  await sendMessage(chatId, text, { inline_keyboard: rows });
}

// ----------------------------------------------------------------------------
// 14. Backup Sending Helper (Manual & Daily 22:00 Europe/Kyiv Auto-Backup)
// ----------------------------------------------------------------------------
async function sendDatabaseBackupToChat(chatId, isAuto = false) {
  try {
    saveDatabase();
    const rawJson = fs.existsSync(DATA_FILE)
      ? fs.readFileSync(DATA_FILE)
      : Buffer.from(JSON.stringify(db, null, 2), 'utf8');

    const dateStamp = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const totalCars = db.clients.reduce((s, c) => s + getClientCars(c).length, 0);
    const caption =
      (isAuto
        ? '🤖 <b>Щоденний автобекап бази даних СТО «V8 service» (22:00 Київ)</b>\n'
        : '💾 <b>Бекап бази даних СТО «V8 service»</b>\n') +
      `📅 Дата: <b>${dateStamp}</b>\n` +
      `👥 Клієнтів: <b>${db.clients.length}</b> | 🚗 Авто: <b>${totalCars}</b> | 📋 Заявок: <b>${db.bookings.length}</b>`;

    await sendDocumentBuffer(
      chatId,
      `v8_sto_database_backup_${dateStamp}.json`,
      rawJson,
      'application/json',
      caption
    );
  } catch (e) {
    console.warn(`[Backup Send Error] chat=${chatId}: ${e?.message || e}`);
  }
}

let lastAutoBackupKyivDate = '';
let backupSchedulerStarted = false;

function startDailyKyivBackupScheduler() {
  if (backupSchedulerStarted) return;
  backupSchedulerStarted = true;

  setInterval(() => {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Kyiv',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);

      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      const todayKey = `${map.year}-${map.month}-${map.day}`;
      const hour = Number(map.hour);
      const minute = Number(map.minute);

      if (hour === 22 && minute === 0 && lastAutoBackupKyivDate !== todayKey) {
        lastAutoBackupKyivDate = todayKey;
        const primaryAdminId = db.masterChatIds[0];
        if (primaryAdminId) {
          console.log(`[Auto-Backup] Sending daily 22:00 Kyiv backup to admin ${primaryAdminId}...`);
          sendDatabaseBackupToChat(primaryAdminId, true).catch(() => {});
        }
      }
    } catch (e) {
      console.warn(`[Auto-Backup Scheduler Warn] ${e?.message || e}`);
    }
  }, 30000);
}

// ----------------------------------------------------------------------------
// 15. Callback Query Handler
// ----------------------------------------------------------------------------
async function handleCallbackQuery(cb) {
  const chatId = cb.message?.chat?.id;
  const data = cb.data || '';
  if (!chatId) return;

  // Immediate feedback on heavy file generation buttons
  if (data === 'master_export_csv') {
    await tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
      text: '⏳ Формую файл бази клієнтів (.CSV)...',
    });
  } else if (data === 'master_backup_db') {
    await tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
      text: '💾 Формую бекап бази даних...',
    });
  } else {
    await tgCall('answerCallbackQuery', { callback_query_id: cb.id });
  }

  if (data === 'noop') return;

  const session = getSession(chatId);

  // Navigation & Client Main Menu
  if (data === 'back_main') {
    resetSession(chatId);
    await sendMessage(
      chatId,
      `🏎 <b>СТО «${STO_CONFIG.stationName}» (${STO_CONFIG.city}, ${STO_CONFIG.address})</b>\nОберіть потрібний розділ:`,
      getMainMenuInlineKeyboard(chatId)
    );
    return;
  }

  if (data === 'menu_map') {
    await tgCall('sendLocation', {
      chat_id: chatId,
      latitude: STO_CONFIG.coordinates.lat,
      longitude: STO_CONFIG.coordinates.lng,
    });
    await sendMessage(
      chatId,
      `📍 <b>СТО «${STO_CONFIG.stationName}»</b>\n` +
        `Адреса: <b>${STO_CONFIG.city}, ${STO_CONFIG.address}</b>\n` +
        `📞 Телефон: <code>${STO_CONFIG.phone}</code>\n` +
        `🕒 Графік: ${STO_CONFIG.workingHours}`,
      {
        inline_keyboard: [
          [{ text: '🗺 Прокласти маршрут у Google Maps', url: STO_CONFIG.googleMapsUrl }],
          [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
        ],
      }
    );
    return;
  }

  if (data === 'menu_contact_rostislav') {
    await sendMessage(
      chatId,
      `👨‍🔧 <b>Прямий зв’язок з майстром Ростиславом (СТО «V8 service»)</b>\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `💬 <b>Telegram:</b> <a href="${STO_CONFIG.masterTelegram}">${STO_CONFIG.masterUsername}</a>\n` +
        `📞 <b>Телефон:</b> <code>${STO_CONFIG.phone}</code>\n` +
        `📍 <b>Адреса:</b> ${STO_CONFIG.city}, ${STO_CONFIG.address}`,
      {
        inline_keyboard: [
          [{ text: '✈️ Написати в Telegram (@V8_Service)', url: STO_CONFIG.masterTelegram }],
          [{ text: '📲 Зателефонувати (+380934712010)', callback_data: 'client_call_rostislav' }],
          [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
        ],
      }
    );
    return;
  }

  if (data === 'client_call_rostislav') {
    await tgCall('sendContact', {
      chat_id: chatId,
      phone_number: STO_CONFIG.phone,
      first_name: 'Ростислав',
      last_name: 'СТО V8 service (Волинська 65)',
    });
    return;
  }

  if (data === 'menu_garage') {
    await showClientGarage(chatId);
    return;
  }

  if (data === 'garage_add_car') {
    await startStrictCarFsm(chatId, 'add_car');
    return;
  }

  if (data === 'menu_book') {
    await dispatchMultiGarageAction(chatId, 'book');
    return;
  }

  if (data === 'menu_update_mileage') {
    await dispatchMultiGarageAction(chatId, 'mileage');
    return;
  }

  if (data === 'menu_edit_car') {
    await dispatchMultiGarageAction(chatId, 'edit_car');
    return;
  }

  if (data === 'menu_to_reminder') {
    await dispatchMultiGarageAction(chatId, 'to_reminder');
    return;
  }

  if (data === 'menu_service_history') {
    await dispatchMultiGarageAction(chatId, 'history');
    return;
  }

  if (data === 'mg_add_car_book') {
    await startStrictCarFsm(chatId, 'booking');
    return;
  }

  if (data.startsWith('mg_pick:')) {
    const [, action, idxStr] = data.split(':');
    await executeCarAction(chatId, action, parseInt(idxStr, 10) || 0);
    return;
  }

  if (data === 'menu_status') {
    const myBookings = db.bookings.filter((b) => String(b.telegramChatId) === String(chatId));
    if (myBookings.length === 0) {
      await sendMessage(chatId, 'ℹ️ У вас поки немає активних заявок на СТО.', getMainMenuInlineKeyboard(chatId));
      return;
    }
    await sendMessage(chatId, formatBookingCard(myBookings[0]), {
      inline_keyboard: [
        [{ text: '👨‍🔧 Зв’язатися з Ростиславом', callback_data: 'menu_contact_rostislav' }],
        [{ text: '⬅️ Повернутися в головне меню', callback_data: 'back_main' }],
      ],
    });
    return;
  }

  // Client Profile Edit
  if (data === 'profile_edit_menu') {
    await sendMessage(chatId, '👤 <b>Редагування особистого профілю:</b>\nОберіть, що саме змінити:', {
      inline_keyboard: [
        [{ text: '✏️ Змінити моє ім’я та прізвище', callback_data: 'prof_ed:name' }],
        [{ text: '📞 Змінити мій номер телефону', callback_data: 'prof_ed:phone' }],
        [{ text: '⬅️ Назад у мій гараж', callback_data: 'menu_garage' }],
      ],
    });
    return;
  }

  if (data.startsWith('prof_ed:')) {
    const field = data.replace('prof_ed:', '');
    session.step = field === 'phone' ? 'FSM_PROF_EDIT_PHONE' : 'FSM_PROF_EDIT_NAME';
    if (field === 'phone') {
      await sendMessage(
        chatId,
        '📞 Натисніть «📱 Надіслати мій номер» або введіть новий номер телефону (10–12 цифр):',
        getPhoneRequestReplyKeyboard()
      );
    } else {
      await sendMessage(chatId, '✏️ Введіть ваше нове ім’я та прізвище:', getCancelReplyKeyboard());
    }
    return;
  }

  // Client Car Field Edit
  if (data.startsWith('car_ed:')) {
    const [, idxStr, field] = data.split(':');
    const carIdx = parseInt(idxStr, 10) || 0;
    session.draft = { carIdx, field };
    session.step = `FSM_CAR_EDIT_${field.toUpperCase()}`;
    const prompts = {
      model: '✏️ Введіть нову <b>марку та модель авто</b> (наприклад: <i>BMW X5</i>):',
      year: '🗓 Введіть новий <b>рік випуску</b> (4 цифри від 1980 до 2026):',
      vin: '🔢 Введіть новий <b>VIN-код (17 символів латиницею)</b> або надішліть <b>фото техпаспорта</b>:',
      plate: '🚘 Введіть <b>держномер авто</b> (наприклад: <i>AA 7788 BC</i>):',
    };
    await sendMessage(chatId, prompts[field] || '✍️ Введіть нове значення:', getCancelReplyKeyboard());
    return;
  }

  // Strict FSM Inline Callbacks
  if (data === 'fsm_keep_mileage' && session.step === 'FSM_EXISTING_CAR_MILEAGE') {
    await promptForPhoneStep(chatId, session);
    return;
  }

  if (data === 'fsm_use_saved_phone' && session.step === 'FSM_PHONE') {
    const check = validatePhoneStrict(session.draft.savedPhone, true);
    if (check.ok) {
      session.draft.phone = check.phone;
      await promptForVisitDateStep(chatId, session);
    } else {
      await sendMessage(chatId, check.error, getPhoneRequestReplyKeyboard());
    }
    return;
  }

  if (data.startsWith('fsm_date:') && session.step === 'FSM_VISIT_DATE') {
    const picked = data.replace('fsm_date:', '');
    if (picked === 'custom') {
      session.step = 'FSM_VISIT_DATE_CUSTOM';
      await sendMessage(
        chatId,
        '🗓 Введіть бажану дату візиту вручну (наприклад: <i>15.12</i> або <i>у п’ятницю</i>):',
        getCancelReplyKeyboard()
      );
      return;
    }
    session.draft.preferredDate = picked;
    await promptForVisitTimeStep(chatId, session);
    return;
  }

  if (data.startsWith('fsm_time:') && session.step === 'FSM_VISIT_TIME') {
    session.draft.preferredTime = data.replace('fsm_time:', '');
    await promptForServiceStep(chatId, session);
    return;
  }

  if (data.startsWith('fsm_svc:') && session.step === 'FSM_SERVICE') {
    const code = data.replace('fsm_svc:', '');
    const map = {
      to: 'Планове ТО (мастило + фільтри)',
      chassis: 'Діагностика та ремонт ходової',
      brakes: 'Гальмівна система (колодки / диски)',
      obd: 'Комп’ютерна діагностика (OBD2)',
      engine: 'Ремонт двигуна / ГРМ / V6-V8',
    };
    session.draft.serviceType = map[code] || 'Обслуговування та діагностика';
    await showFsmSummaryConfirmation(chatId, session);
    return;
  }

  if (data === 'fsm_confirm_yes' && session.step === 'FSM_CONFIRM') {
    await commitFsmToDatabase(chatId, cb.from, session);
    return;
  }

  if (data === 'fsm_confirm_restart' && session.step === 'FSM_CONFIRM') {
    const mode = session.draft.mode === 'add_car' ? 'add_car' : 'booking';
    await startStrictCarFsm(chatId, mode);
    return;
  }

  if (data === 'fsm_confirm_cancel') {
    resetSession(chatId);
    await sendMessage(chatId, '❌ Заповнення скасовано. Повертаємося в головне меню.', getReplyMainKeyboard(chatId));
    return;
  }

  // ==========================================================================
  // MASTER PANEL CALLBACKS
  // ==========================================================================
  if (!isMaster(chatId)) return;

  if (data === 'master_dashboard') {
    resetSession(chatId);
    await showMasterDashboard(chatId);
    return;
  }

  if (data.startsWith('master_clients:')) {
    const page = parseInt(data.replace('master_clients:', ''), 10) || 1;
    await showMasterClientsPage(chatId, page);
    return;
  }

  if (data.startsWith('master_bookings:')) {
    const page = parseInt(data.replace('master_bookings:', ''), 10) || 1;
    await showMasterBookingsPage(chatId, page);
    return;
  }

  if (data === 'master_search') {
    session.step = 'MST_SEARCH_CLIENT';
    await sendMessage(
      chatId,
      '🔍 <b>Швидкий пошук по базі клієнтів:</b>\n\n' +
        'Введіть <b>ім’я</b>, <b>останні 4 цифри телефону</b>, <b>держномер</b> або <b>частину VIN-коду</b>:',
      getCancelReplyKeyboard()
    );
    return;
  }

  if (data === 'master_export_csv') {
    const csvBuf = generateClientsCsvBuffer();
    const dateStamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
    await sendDocumentBuffer(
      chatId,
      `V8_Service_Clients_${dateStamp}.csv`,
      csvBuf,
      'text/csv;charset=utf-8',
      `📥 <b>База клієнтів СТО «V8 service» (${db.clients.length} клієнтів)</b>\nФормат: <code>UTF-8 with BOM</code>, роздільник <code>;</code> — ідеально відкривається в Excel та Google Таблицях.`
    );
    return;
  }

  if (data === 'master_backup_db') {
    await sendDatabaseBackupToChat(chatId, false);
    return;
  }

  if (data === 'master_manage_admins') {
    session.step = 'MST_ADD_ADMIN_ID';
    await sendMessage(
      chatId,
      `👤 <b>Підключені майстер-акаунти СТО «V8 service»:</b>\n` +
        db.masterChatIds.map((id, i) => `${i + 1}. <code>${escapeHtml(id)}</code>`).join('\n') +
        `\n\nВведіть числовий Telegram ID нового майстра, щоб додати його до Пульта:`,
      getCancelReplyKeyboard()
    );
    return;
  }

  // Booking status updates & notifications (Block 5.1)
  if (data.startsWith('mst_bk_open:')) {
    const bId = data.replace('mst_bk_open:', '');
    const booking = db.bookings.find((b) => b.id === bId);
    if (booking) {
      await sendMessage(chatId, formatBookingCard(booking), getMasterBookingKeyboard(booking));
    }
    return;
  }

  if (data.startsWith('mst_bk_photo:')) {
    const bId = data.replace('mst_bk_photo:', '');
    const booking = db.bookings.find((b) => b.id === bId);
    if (booking?.vinPhotoFileId) {
      await sendPhoto(
        chatId,
        booking.vinPhotoFileId,
        `📸 Фото техпаспорта до заявки <b>#${escapeHtml(booking.id)}</b> (${escapeHtml(booking.carBrand)} ${escapeHtml(booking.carModel)})`
      );
    }
    return;
  }

  if (data.startsWith('mst_note:')) {
    const bId = data.replace('mst_note:', '');
    session.step = 'MST_BOOKING_NOTE';
    session.draft = { bookingId: bId };
    await sendMessage(
      chatId,
      `✍️ Введіть повідомлення або нотатку майстра для заявки <b>#${escapeHtml(bId)}</b> (буде збережено та надіслано клієнту):`,
      getCancelReplyKeyboard()
    );
    return;
  }

  if (data.startsWith('mst_st:')) {
    const [, bId, newStatus] = data.split(':');
    const booking = db.bookings.find((b) => b.id === bId);
    if (!booking) return;

    booking.status = newStatus;
    saveDatabase();

    await sendMessage(
      chatId,
      `✅ <b>Статус заявки #${escapeHtml(booking.id)} оновлено!</b>\n\n${formatBookingCard(booking)}`,
      getMasterBookingKeyboard(booking)
    );

    // Polite Ukrainian notification to client with car name & status
    if (booking.telegramChatId) {
      const carName = escapeHtml(`${booking.carBrand} ${booking.carModel}`.trim());
      const clientNotifications = {
        confirmed:
          `✅ <b>Ваш запис #${escapeHtml(booking.id)} підтверджено!</b>\n\n` +
          `🚗 Авто: <b>${carName}</b>\n` +
          `📅 Чекаємо вас: <b>${escapeHtml(booking.preferredDate)}</b> о <b>${escapeHtml(booking.preferredTime)}</b>\n` +
          `📍 Адреса: ${STO_CONFIG.city}, ${STO_CONFIG.address}\n` +
          `📞 Тел: <code>${STO_CONFIG.phone}</code>`,
        diagnostics:
          `🔍 <b>Статус вашого авто оновлено — На діагностиці</b>\n\n` +
          `🚗 Авто: <b>${carName}</b> (Заявка #${escapeHtml(booking.id)})\n` +
          `Майстри СТО «V8 service» проводять діагностику. Як тільки будуть результати — ми повідомимо вас!`,
        in_progress:
          `🔧 <b>Статус вашого авто оновлено — В роботі</b>\n\n` +
          `🚗 Авто: <b>${carName}</b> (Заявка #${escapeHtml(booking.id)})\n` +
          `Ваша машина вже в боксі СТО «V8 service», виконуємо узгоджені роботи.`,
        waiting_parts:
          `📦 <b>Статус вашого авто оновлено — Чекаємо запчастини</b>\n\n` +
          `🚗 Авто: <b>${carName}</b> (Заявка #${escapeHtml(booking.id)})\n` +
          `Очікуємо доставку необхідних запчастин. Щойно вони прибудуть — одразу продовжимо роботу!`,
        ready:
          `🏁 <b>Чудова новина! Ваше авто готове до видачі!</b>\n\n` +
          `🚗 Авто: <b>${carName}</b> (Заявка #${escapeHtml(booking.id)})\n` +
          `Всі роботи на СТО «V8 service» завершено.\n` +
          `📍 Чекаємо на вас: ${STO_CONFIG.city}, ${STO_CONFIG.address}\n` +
          `📞 Тел: <code>${STO_CONFIG.phone}</code>`,
        completed:
          `🎉 <b>Дякуємо, що обрали СТО «V8 service»!</b>\n\n` +
          `🚗 Заявку #${escapeHtml(booking.id)} по авто <b>${carName}</b> успішно завершено. Бажаємо безпечних доріг!`,
        cancelled:
          `❌ <b>Заявку #${escapeHtml(booking.id)} (${carName}) скасовано.</b>\n` +
          `Якщо потрібно перенести запис — скористайтеся меню або зателефонуйте <code>${STO_CONFIG.phone}</code>.`,
      };

      const msgToClient = clientNotifications[newStatus];
      if (msgToClient) {
        await sendMessage(booking.telegramChatId, msgToClient);
      }
    }
    return;
  }

  // Master Client Card & Car Management
  if (data.startsWith('mst_cl_open:')) {
    const [, clientId, pageStr] = data.split(':');
    await showMasterClientCard(chatId, clientId, parseInt(pageStr, 10) || 1);
    return;
  }

  if (data.startsWith('mst_cl_ed:')) {
    const [, clientId, field] = data.split(':');
    session.step = 'MST_EDIT_CLIENT';
    session.draft = { clientId, field };
    const labels = {
      name: 'нове ім’я клієнта',
      phone: 'новий телефон клієнта (10–12 цифр)',
      notes: 'текст примітки майстра',
    };
    await sendMessage(chatId, `✍️ Введіть ${labels[field] || 'нове значення'}:`, getCancelReplyKeyboard());
    return;
  }

  // Delete confirmation step (Block 4.3)
  if (data.startsWith('mst_cl_del_ask:')) {
    const [, clientId, pageStr] = data.split(':');
    const c = db.clients.find((item) => item.id === clientId);
    if (!c) return;
    await sendMessage(
      chatId,
      `⚠️ <b>Ви точно хочете видалити клієнта з бази?</b>\n\n` +
        `👤 ${escapeHtml(c.name)} (<code>${escapeHtml(c.phone)}</code>)\n` +
        `Цю дію неможливо скасувати.`,
      {
        inline_keyboard: [
          [{ text: '🗑 Так, видалити назавжди', callback_data: `mst_cl_del_yes:${c.id}:${pageStr || 1}` }],
          [{ text: '⬅️ Ні, повернутися до картки', callback_data: `mst_cl_open:${c.id}:${pageStr || 1}` }],
        ],
      }
    );
    return;
  }

  if (data.startsWith('mst_cl_del_yes:')) {
    const [, clientId, pageStr] = data.split(':');
    db.clients = db.clients.filter((item) => item.id !== clientId);
    saveDatabase();
    await sendMessage(chatId, `🗑 Клієнта <b>#${escapeHtml(clientId)}</b> успішно видалено з бази.`);
    await showMasterClientsPage(chatId, parseInt(pageStr, 10) || 1);
    return;
  }

  if (data.startsWith('mst_car_open:')) {
    const [, clientId, idxStr] = data.split(':');
    await showMasterCarCard(chatId, clientId, parseInt(idxStr, 10) || 0);
    return;
  }

  if (data.startsWith('mst_car_photo:')) {
    const [, clientId, idxStr] = data.split(':');
    const c = db.clients.find((item) => item.id === clientId);
    const car = c && getClientCars(c)[parseInt(idxStr, 10) || 0];
    if (car?.vinPhotoFileId) {
      await sendPhoto(chatId, car.vinPhotoFileId, `📸 Фото техпаспорта: <b>${escapeHtml(getCarLabel(car))}</b>`);
    }
    return;
  }

  if (data.startsWith('mst_car_ed:')) {
    const [, clientId, idxStr, field] = data.split(':');
    session.step = 'MST_EDIT_CAR';
    session.draft = { clientId, carIdx: parseInt(idxStr, 10) || 0, field };
    const labels = {
      mileage: 'новий пробіг авто (числом від 1 до 2 000 000)',
      vin: 'новий 17-значний VIN-код латиницею',
      plate: 'держномер авто (наприклад: AA 7788 BC)',
    };
    await sendMessage(chatId, `✍️ Введіть ${labels[field] || 'нове значення'}:`, getCancelReplyKeyboard());
    return;
  }

  // Electronic Service Book — Add Repair Record (Block 5.2)
  if (data.startsWith('mst_srv_add:')) {
    const [, clientId, idxStr] = data.split(':');
    const carIdx = parseInt(idxStr, 10) || 0;
    const c = db.clients.find((item) => item.id === clientId);
    const car = c && getClientCars(c)[carIdx];
    if (!c || !car) return;

    const todayStr = formatDateUk(new Date());
    session.step = 'MST_SRV_DATE';
    session.draft = { clientId, carIdx, defaultDate: todayStr, defaultMileage: car.mileage || 0 };

    await sendMessage(
      chatId,
      `📝 <b>Новий запис про ремонт — ${escapeHtml(getCarLabel(car))}</b>\n\n` +
        `<b>Крок 1/3:</b> Введіть дату виконання робіт (наприклад: <i>${todayStr}</i>) або натисніть кнопку нижче:`,
      getCancelReplyKeyboard()
    );
    await sendMessage(chatId, 'Швидкий вибір дати:', {
      inline_keyboard: [[{ text: `📅 Сьогодні (${todayStr})`, callback_data: 'mst_srv_date_today' }]],
    });
    return;
  }

  if (data === 'mst_srv_date_today' && session.step === 'MST_SRV_DATE') {
    session.draft.date = session.draft.defaultDate || formatDateUk(new Date());
    session.step = 'MST_SRV_MILEAGE';
    await sendMessage(
      chatId,
      `🛣 <b>Крок 2/3:</b> Введіть пробіг авто на момент ремонту (числом в км):`,
      getCancelReplyKeyboard()
    );
    if (session.draft.defaultMileage > 0) {
      await sendMessage(chatId, 'Або залиште поточний пробіг:', {
        inline_keyboard: [
          [
            {
              text: `✅ Залишити ${session.draft.defaultMileage.toLocaleString('uk-UA')} км`,
              callback_data: 'mst_srv_keep_mileage',
            },
          ],
        ],
      });
    }
    return;
  }

  if (data === 'mst_srv_keep_mileage' && session.step === 'MST_SRV_MILEAGE') {
    session.draft.mileage = session.draft.defaultMileage || 0;
    session.step = 'MST_SRV_DESC';
    await sendMessage(
      chatId,
      '🔧 <b>Крок 3/3:</b> Напишіть короткий опис виконаних робіт (наприклад: <i>Заміна мастила 5W-40, фільтри, передні гальмівні колодки</i>):',
      getCancelReplyKeyboard()
    );
    return;
  }
}

// ----------------------------------------------------------------------------
// 16. Incoming Message Handler (Strict FSM + Menu Button Guard)
// ----------------------------------------------------------------------------
async function handleMessage(msg) {
  const chatId = msg.chat?.id;
  if (!chatId) return;

  const text = String(msg.text || '').trim();
  const session = getSession(chatId);

  // Global /start or /menu resets any FSM safely
  if (text === '/start' || text === '/menu') {
    resetSession(chatId);
    const masterBadge = isMaster(chatId) ? '\n👑 <i>Режим Майстра СТО активовано</i>' : '';
    await sendMessage(
      chatId,
      `🏎 <b>Вітаємо в автосервісі СТО «${STO_CONFIG.stationName}»!</b>${masterBadge}\n` +
        `📍 ${STO_CONFIG.city}, ${STO_CONFIG.address}\n` +
        `📞 Тел: <code>${STO_CONFIG.phone}</code> | Telegram: ${STO_CONFIG.masterUsername}\n\n` +
        `Оберіть потрібну дію в меню нижче:`,
      getReplyMainKeyboard(chatId)
    );
    await sendMessage(chatId, '⚡ <b>Швидка навігація:</b>', getMainMenuInlineKeyboard(chatId));
    return;
  }

  // Global Cancel button during any FSM
  if (text === CANCEL_BUTTON_TEXT || text === '/cancel') {
    resetSession(chatId);
    await sendMessage(
      chatId,
      '❌ <b>Дію скасовано.</b> Повертаємося в головне меню.',
      getReplyMainKeyboard(chatId)
    );
    return;
  }

  // /addmaster command
  if (text.startsWith('/addmaster ') && isMaster(chatId)) {
    const newId = text.replace('/addmaster ', '').trim();
    if (addMasterId(newId)) {
      await sendMessage(chatId, `✅ Telegram ID <code>${escapeHtml(newId)}</code> додано до списку майстрів СТО!`);
    } else {
      await sendMessage(chatId, '⚠️ Невірний формат числового Telegram ID.');
    }
    return;
  }

  // --------------------------------------------------------------------------
  // GUARD: If user is inside an active FSM and clicks/sends a Main Menu button
  // -> NEVER save button text to DB! Prompt to press Cancel or answer properly.
  // --------------------------------------------------------------------------
  if (session.step !== 'IDLE' && text && isMenuButtonText(text)) {
    await sendMessage(
      chatId,
      `⚠️ <b>Зараз ви заповнюєте анкету.</b>\n` +
        `Текст кнопки меню «${escapeHtml(text)}» не збережено.\n\n` +
        `Щоб перервати заповнення та перейти в меню, натисніть кнопку <b>«${CANCEL_BUTTON_TEXT}»</b>, або введіть відповідь на поточне питання.`,
      session.step === 'FSM_PHONE' || session.step === 'FSM_PROF_EDIT_PHONE'
        ? getPhoneRequestReplyKeyboard()
        : getCancelReplyKeyboard()
    );
    return;
  }

  // --------------------------------------------------------------------------
  // CONTACT SHARING HANDLER (Phone Step / Profile Edit)
  // --------------------------------------------------------------------------
  if (msg.contact && msg.contact.phone_number) {
    const check = validatePhoneStrict(msg.contact.phone_number, true);
    if (session.step === 'FSM_PHONE') {
      if (!check.ok) {
        await sendMessage(chatId, check.error, getPhoneRequestReplyKeyboard());
        return;
      }
      session.draft.phone = check.phone;
      if (!session.draft.clientName && msg.contact.first_name) {
        session.draft.clientName = [msg.contact.first_name, msg.contact.last_name].filter(Boolean).join(' ');
      }
      await promptForVisitDateStep(chatId, session);
      return;
    }

    if (session.step === 'FSM_PROF_EDIT_PHONE') {
      if (!check.ok) {
        await sendMessage(chatId, check.error, getPhoneRequestReplyKeyboard());
        return;
      }
      let client = findClientByChatId(chatId);
      if (!client) {
        client = normalizeClientRecord({
          id: `CL-${Date.now().toString().slice(-5)}`,
          name: msg.from?.first_name || 'Клієнт СТО',
          phone: check.phone,
          telegramChatId: String(chatId),
        });
        db.clients.unshift(client);
      } else {
        client.phone = check.phone;
      }
      saveDatabase();
      resetSession(chatId);
      await sendMessage(
        chatId,
        `✅ Номер телефону оновлено: <code>${escapeHtml(check.phone)}</code>`,
        getReplyMainKeyboard(chatId)
      );
      return;
    }
  }

  // --------------------------------------------------------------------------
  // PHOTO HANDLER (VIN Step or Car VIN Edit)
  // --------------------------------------------------------------------------
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    const fileId = largest.file_id;

    if (session.step === 'FSM_CAR_VIN') {
      await sendMessage(chatId, '📸 <b>Фото техпаспорта отримано!</b> Обробляю VIN-код...');
      const ocrVin = await tryExtractVinFromPhoto(fileId);
      session.draft.vinPhotoFileId = fileId;
      session.draft.vin = ocrVin || 'Фото техпаспорта';

      const statusMsg = ocrVin
        ? `✅ <b>Розпізнано VIN-код з фото:</b> <code>${escapeHtml(ocrVin)}</code>\nФото техпаспорта також прикріплено!`
        : '✅ <b>Фото техпаспорта успішно прикріплено до авто та буде передано майстру!</b>';
      await sendMessage(chatId, statusMsg);

      if (session.draft.mode === 'add_car') {
        await showFsmSummaryConfirmation(chatId, session);
      } else {
        await promptForPhoneStep(chatId, session);
      }
      return;
    }

    if (session.step === 'FSM_CAR_EDIT_VIN') {
      const client = findClientByChatId(chatId);
      const car = client && getClientCars(client)[session.draft.carIdx];
      if (car) {
        const ocrVin = await tryExtractVinFromPhoto(fileId);
        car.vinPhotoFileId = fileId;
        if (ocrVin) car.vin = ocrVin;
        else if (!car.vin || car.vin === 'Не вказано') car.vin = 'Фото техпаспорта';
        syncClientPrimaryCarFields(client);
        saveDatabase();
        resetSession(chatId);
        await sendMessage(
          chatId,
          ocrVin
            ? `✅ VIN-код оновлено з фото: <code>${escapeHtml(ocrVin)}</code>`
            : '✅ Фото техпаспорта збережено до картки вашого авто!',
          getReplyMainKeyboard(chatId)
        );
        return;
      }
    }

    await sendMessage(
      chatId,
      '📸 Фото отримано! Якщо хочете додати авто або записатися на СТО з фото техпаспорта — натисніть «📅 Записатися на СТО».',
      getReplyMainKeyboard(chatId)
    );
    return;
  }

  // --------------------------------------------------------------------------
  // ACTIVE FSM TEXT HANDLERS (Strict 1-question = 1-field validation)
  // --------------------------------------------------------------------------
  if (session.step === 'FSM_CAR_MAKE_MODEL') {
    const res = validateCarMakeModel(text);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getCancelReplyKeyboard());
      return;
    }
    session.draft.carBrand = res.brand;
    session.draft.carModel = res.model;
    session.step = 'FSM_CAR_YEAR';
    await sendMessage(
      chatId,
      `✅ Авто: <b>${escapeHtml(res.fullName)}</b>\n\n` +
        `<b>Крок 2:</b> Введіть <b>рік випуску авто</b> (рівно 4 цифри від 1980 до 2026, наприклад: <i>2018</i>):`,
      getCancelReplyKeyboard()
    );
    return;
  }

  if (session.step === 'FSM_CAR_YEAR') {
    const res = validateCarYear(text);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getCancelReplyKeyboard());
      return;
    }
    session.draft.carYear = res.year;
    session.step = 'FSM_CAR_MILEAGE';
    await sendMessage(
      chatId,
      `✅ Рік випуску: <b>${res.year}</b>\n\n` +
        `<b>Крок 3:</b> Введіть <b>поточний пробіг авто</b> числом у км (від 1 до 2 000 000, наприклад: <i>145000</i>):`,
      getCancelReplyKeyboard()
    );
    return;
  }

  if (session.step === 'FSM_CAR_MILEAGE' || session.step === 'FSM_EXISTING_CAR_MILEAGE') {
    const res = validateMileage(text);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getCancelReplyKeyboard());
      return;
    }
    session.draft.mileage = res.mileage;

    if (session.step === 'FSM_EXISTING_CAR_MILEAGE') {
      await promptForPhoneStep(chatId, session);
      return;
    }

    session.step = 'FSM_CAR_VIN';
    await sendMessage(
      chatId,
      `✅ Пробіг: <b>${res.mileage.toLocaleString('uk-UA')} км</b>\n\n` +
        `<b>Крок 4 (обов’язково):</b> Введіть <b>VIN-код авто (рівно 17 символів латиницею без I, O, Q)</b> або надішліть <b>фото техпаспорта</b>:`,
      getCancelReplyKeyboard()
    );
    return;
  }

  if (session.step === 'FSM_CAR_VIN') {
    const res = validateVinStrict(text);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getCancelReplyKeyboard());
      return;
    }
    session.draft.vin = res.vin;
    if (session.draft.mode === 'add_car') {
      await showFsmSummaryConfirmation(chatId, session);
    } else {
      await promptForPhoneStep(chatId, session);
    }
    return;
  }

  if (session.step === 'FSM_PHONE') {
    const res = validatePhoneStrict(text, false);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getPhoneRequestReplyKeyboard());
      return;
    }
    session.draft.phone = res.phone;
    await promptForVisitDateStep(chatId, session);
    return;
  }

  if (session.step === 'FSM_VISIT_DATE' || session.step === 'FSM_VISIT_DATE_CUSTOM') {
    if (text.length < 2 || text.length > 60) {
      await sendMessage(chatId, '⚠️ Введіть коректну дату візиту (наприклад: <i>15.12</i> або <i>у п’ятницю</i>):', getCancelReplyKeyboard());
      return;
    }
    session.draft.preferredDate = text;
    await promptForVisitTimeStep(chatId, session);
    return;
  }

  if (session.step === 'FSM_VISIT_TIME') {
    if (text.length < 2 || text.length > 60) {
      await sendMessage(chatId, '⚠️ Вкажіть бажаний час візиту (наприклад: <i>14:30</i> або оберіть кнопку вище):', getCancelReplyKeyboard());
      return;
    }
    session.draft.preferredTime = text;
    await promptForServiceStep(chatId, session);
    return;
  }

  if (session.step === 'FSM_SERVICE') {
    if (text.length < 3) {
      await sendMessage(chatId, '⚠️ Коротко опишіть потрібну послугу або оберіть варіант із кнопок вище:', getCancelReplyKeyboard());
      return;
    }
    session.draft.serviceType = text;
    await showFsmSummaryConfirmation(chatId, session);
    return;
  }

  // Client Quick Mileage Update (Multi-Garage)
  if (session.step === 'FSM_UPDATE_CAR_MILEAGE') {
    const res = validateMileage(text);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getCancelReplyKeyboard());
      return;
    }
    const client = findClientByChatId(chatId);
    const car = client && getClientCars(client)[session.draft.carIdx];
    if (car) {
      car.mileage = res.mileage;
      syncClientPrimaryCarFields(client);
      saveDatabase();
      resetSession(chatId);
      await sendMessage(
        chatId,
        `✅ <b>Пробіг для ${escapeHtml(getCarLabel(car))} оновлено: ${res.mileage.toLocaleString('uk-UA')} км!</b>`,
        getReplyMainKeyboard(chatId)
      );
      await sendMessage(chatId, formatToReminderForCar(car));
    } else {
      resetSession(chatId);
    }
    return;
  }

  // Client Profile Edits
  if (session.step === 'FSM_PROF_EDIT_NAME') {
    if (text.length < 2 || text.length > 60) {
      await sendMessage(chatId, '⚠️ Введіть коректне ім’я (від 2 до 60 символів):', getCancelReplyKeyboard());
      return;
    }
    let client = findClientByChatId(chatId);
    if (!client) {
      client = normalizeClientRecord({
        id: `CL-${Date.now().toString().slice(-5)}`,
        name: text,
        phone: 'Не вказано',
        telegramChatId: String(chatId),
      });
      db.clients.unshift(client);
    } else {
      client.name = text;
    }
    saveDatabase();
    resetSession(chatId);
    await sendMessage(chatId, `✅ Ім’я оновлено: <b>${escapeHtml(text)}</b>`, getReplyMainKeyboard(chatId));
    return;
  }

  if (session.step === 'FSM_PROF_EDIT_PHONE') {
    const res = validatePhoneStrict(text, false);
    if (!res.ok) {
      await sendMessage(chatId, res.error, getPhoneRequestReplyKeyboard());
      return;
    }
    let client = findClientByChatId(chatId);
    if (!client) {
      client = normalizeClientRecord({
        id: `CL-${Date.now().toString().slice(-5)}`,
        name: msg.from?.first_name || 'Клієнт СТО',
        phone: res.phone,
        telegramChatId: String(chatId),
      });
      db.clients.unshift(client);
    } else {
      client.phone = res.phone;
    }
    saveDatabase();
    resetSession(chatId);
    await sendMessage(chatId, `✅ Телефон оновлено: <code>${escapeHtml(res.phone)}</code>`, getReplyMainKeyboard(chatId));
    return;
  }

  // Client Car Field Edits
  if (session.step.startsWith('FSM_CAR_EDIT_')) {
    const client = findClientByChatId(chatId);
    const car = client && getClientCars(client)[session.draft.carIdx];
    if (!car) {
      resetSession(chatId);
      return;
    }

    if (session.step === 'FSM_CAR_EDIT_MODEL') {
      const res = validateCarMakeModel(text);
      if (!res.ok) {
        await sendMessage(chatId, res.error, getCancelReplyKeyboard());
        return;
      }
      car.carBrand = res.brand;
      car.carModel = res.model;
    } else if (session.step === 'FSM_CAR_EDIT_YEAR') {
      const res = validateCarYear(text);
      if (!res.ok) {
        await sendMessage(chatId, res.error, getCancelReplyKeyboard());
        return;
      }
      car.carYear = res.year;
    } else if (session.step === 'FSM_CAR_EDIT_VIN') {
      const res = validateVinStrict(text);
      if (!res.ok) {
        await sendMessage(chatId, res.error, getCancelReplyKeyboard());
        return;
      }
      car.vin = res.vin;
    } else if (session.step === 'FSM_CAR_EDIT_PLATE') {
      if (text.length < 3 || text.length > 16) {
        await sendMessage(chatId, '⚠️ Введіть коректний держномер (наприклад: <i>AA 7788 BC</i>):', getCancelReplyKeyboard());
        return;
      }
      car.plate = text.toUpperCase();
    }

    syncClientPrimaryCarFields(client);
    saveDatabase();
    resetSession(chatId);
    await sendMessage(
      chatId,
      `✅ Дані авто <b>${escapeHtml(getCarLabel(car))}</b> успішно оновлено!`,
      getReplyMainKeyboard(chatId)
    );
    return;
  }

  // --------------------------------------------------------------------------
  // MASTER FSM TEXT HANDLERS
  // --------------------------------------------------------------------------
  if (isMaster(chatId)) {
    if (session.step === 'MST_SEARCH_CLIENT') {
      const q = text.toLowerCase();
      const qDigits = text.replace(/\D/g, '');
      const matches = db.clients.filter((c) => {
        if ((c.name || '').toLowerCase().includes(q)) return true;
        if (qDigits.length >= 3 && (c.phone || '').replace(/\D/g, '').includes(qDigits)) return true;
        if ((c.phone || '').toLowerCase().includes(q)) return true;
        const cars = getClientCars(c);
        return cars.some(
          (car) =>
            (car.vin || '').toLowerCase().includes(q) ||
            (car.plate || '').toLowerCase().includes(q) ||
            `${car.carBrand} ${car.carModel}`.toLowerCase().includes(q)
        );
      });

      resetSession(chatId);
      if (matches.length === 0) {
        await sendMessage(
          chatId,
          `🔍 За запитом «<b>${escapeHtml(text)}</b>» клієнтів не знайдено.`,
          getReplyMainKeyboard(chatId)
        );
        await sendMessage(chatId, 'Спробуйте інший запит:', {
          inline_keyboard: [
            [{ text: '🔍 Новий пошук клієнта', callback_data: 'master_search' }],
            [{ text: '⬅️ Назад у Пульт майстра', callback_data: 'master_dashboard' }],
          ],
        });
        return;
      }

      const rows = matches.slice(0, 15).map((c) => {
        const cars = getClientCars(c);
        const carStr = cars[0] ? getCarLabel(cars[0]) : 'Без авто';
        return [{ text: `👤 ${c.name} • ${carStr} (${c.phone})`, callback_data: `mst_cl_open:${c.id}:1` }];
      });
      rows.push([{ text: '🔍 Новий пошук', callback_data: 'master_search' }]);
      rows.push([{ text: '⬅️ Назад у Пульт майстра', callback_data: 'master_dashboard' }]);

      await sendMessage(
        chatId,
        `🔍 <b>Результати пошуку за запитом «${escapeHtml(text)}» (знайдено: ${matches.length}):</b>`,
        getReplyMainKeyboard(chatId)
      );
      await sendMessage(chatId, 'Оберіть клієнта зі списку:', { inline_keyboard: rows });
      return;
    }

    if (session.step === 'MST_ADD_ADMIN_ID') {
      resetSession(chatId);
      if (addMasterId(text)) {
        await sendMessage(
          chatId,
          `✅ Майстра <code>${escapeHtml(text)}</code> успішно додано до Пульта!`,
          getReplyMainKeyboard(chatId)
        );
      } else {
        await sendMessage(chatId, '⚠️ Невірний числовий Telegram ID.', getReplyMainKeyboard(chatId));
      }
      return;
    }

    if (session.step === 'MST_BOOKING_NOTE') {
      const booking = db.bookings.find((b) => b.id === session.draft.bookingId);
      resetSession(chatId);
      if (booking) {
        booking.masterNotes = text;
        saveDatabase();
        await sendMessage(chatId, '✅ Коментар збережено та надіслано клієнту!', getReplyMainKeyboard(chatId));
        await sendMessage(chatId, formatBookingCard(booking), getMasterBookingKeyboard(booking));
        if (booking.telegramChatId) {
          await sendMessage(
            booking.telegramChatId,
            `👨‍🔧 <b>Повідомлення від майстра СТО «V8 service» по заявці #${escapeHtml(booking.id)}:</b>\n\n` +
              `<i>«${escapeHtml(text)}»</i>`
          );
        }
      }
      return;
    }

    if (session.step === 'MST_EDIT_CLIENT') {
      const { clientId, field } = session.draft;
      const c = db.clients.find((item) => item.id === clientId);
      if (!c) {
        resetSession(chatId);
        return;
      }
      if (field === 'phone') {
        const res = validatePhoneStrict(text, false);
        if (!res.ok) {
          await sendMessage(chatId, res.error, getCancelReplyKeyboard());
          return;
        }
        c.phone = res.phone;
      } else if (field === 'name') {
        c.name = text;
      } else if (field === 'notes') {
        c.notes = text;
      }
      saveDatabase();
      resetSession(chatId);
      await sendMessage(chatId, '✅ Картку клієнта оновлено!', getReplyMainKeyboard(chatId));
      await showMasterClientCard(chatId, c.id, 1);
      return;
    }

    if (session.step === 'MST_EDIT_CAR') {
      const { clientId, carIdx, field } = session.draft;
      const c = db.clients.find((item) => item.id === clientId);
      const car = c && getClientCars(c)[carIdx];
      if (!c || !car) {
        resetSession(chatId);
        return;
      }
      if (field === 'mileage') {
        const res = validateMileage(text);
        if (!res.ok) {
          await sendMessage(chatId, res.error, getCancelReplyKeyboard());
          return;
        }
        car.mileage = res.mileage;
      } else if (field === 'vin') {
        const res = validateVinStrict(text);
        if (!res.ok) {
          await sendMessage(chatId, res.error, getCancelReplyKeyboard());
          return;
        }
        car.vin = res.vin;
      } else if (field === 'plate') {
        car.plate = text.toUpperCase();
      }
      syncClientPrimaryCarFields(c);
      saveDatabase();
      resetSession(chatId);
      await sendMessage(chatId, '✅ Дані автомобіля оновлено!', getReplyMainKeyboard(chatId));
      await showMasterCarCard(chatId, c.id, carIdx);
      return;
    }

    // Master Electronic Service Book FSM
    if (session.step === 'MST_SRV_DATE') {
      session.draft.date = text;
      session.step = 'MST_SRV_MILEAGE';
      await sendMessage(
        chatId,
        '🛣 <b>Крок 2/3:</b> Введіть пробіг авто на момент ремонту (числом в км):',
        getCancelReplyKeyboard()
      );
      if (session.draft.defaultMileage > 0) {
        await sendMessage(chatId, 'Або залиште поточний пробіг:', {
          inline_keyboard: [
            [
              {
                text: `✅ Залишити ${session.draft.defaultMileage.toLocaleString('uk-UA')} км`,
                callback_data: 'mst_srv_keep_mileage',
              },
            ],
          ],
        });
      }
      return;
    }

    if (session.step === 'MST_SRV_MILEAGE') {
      const res = validateMileage(text);
      if (!res.ok) {
        await sendMessage(chatId, res.error, getCancelReplyKeyboard());
        return;
      }
      session.draft.mileage = res.mileage;
      session.step = 'MST_SRV_DESC';
      await sendMessage(
        chatId,
        '🔧 <b>Крок 3/3:</b> Напишіть короткий опис виконаних робіт:',
        getCancelReplyKeyboard()
      );
      return;
    }

    if (session.step === 'MST_SRV_DESC') {
      const { clientId, carIdx, date, mileage } = session.draft;
      const c = db.clients.find((item) => item.id === clientId);
      const car = c && getClientCars(c)[carIdx];
      resetSession(chatId);
      if (!c || !car) return;

      if (!Array.isArray(car.serviceHistory)) car.serviceHistory = [];
      car.serviceHistory.unshift({
        id: `SRV-${Date.now().toString().slice(-5)}`,
        date: date || formatDateUk(new Date()),
        mileage: Number(mileage) || car.mileage || 0,
        description: text,
        createdAt: new Date().toISOString(),
      });

      if (mileage > 0) {
        car.mileage = Math.max(car.mileage || 0, mileage);
        car.lastServiceMileageKm = mileage;
        car.lastServiceDate = date || formatDateUk(new Date());
      }
      syncClientPrimaryCarFields(c);
      saveDatabase();

      await sendMessage(
        chatId,
        `✅ <b>Запис про ремонт додано до електронної сервісної книжки ${escapeHtml(getCarLabel(car))}!</b>`,
        getReplyMainKeyboard(chatId)
      );
      await showMasterCarCard(chatId, c.id, carIdx);

      // Notify client safely
      if (c.telegramChatId) {
        await sendMessage(
          c.telegramChatId,
          `📖 <b>Оновлено вашу сервісну книжку СТО «V8 service»!</b>\n\n` +
            `🚗 <b>Авто:</b> ${escapeHtml(getCarLabel(car))}\n` +
            `📅 <b>Дата:</b> ${escapeHtml(date || formatDateUk(new Date()))}\n` +
            `🛣 <b>Пробіг:</b> ${(Number(mileage) || 0).toLocaleString('uk-UA')} км\n` +
            `🔧 <b>Виконані роботи:</b> ${escapeHtml(text)}`
        );
      }
      return;
    }
  }

  // --------------------------------------------------------------------------
  // IDLE STATE: Reply Keyboard Main Menu Triggers
  // --------------------------------------------------------------------------
  if (text === '📅 Записатися на СТО') {
    await dispatchMultiGarageAction(chatId, 'book');
    return;
  }
  if (text === '🚗 Мій гараж' || text === '👤 Мій кабінет' || text === '👤 Мій кабінет & Історія') {
    await showClientGarage(chatId);
    return;
  }
  if (text === '🛣 Оновити пробіг') {
    await dispatchMultiGarageAction(chatId, 'mileage');
    return;
  }
  if (text === '🔔 Нагадування про ТО') {
    await dispatchMultiGarageAction(chatId, 'to_reminder');
    return;
  }
  if (text === '📖 Історія обслуговування') {
    await dispatchMultiGarageAction(chatId, 'history');
    return;
  }
  if (text === '🚗 Статус мого авто') {
    const myBookings = db.bookings.filter((b) => String(b.telegramChatId) === String(chatId));
    if (myBookings.length === 0) {
      await sendMessage(chatId, 'ℹ️ У вас поки немає активних заявок на СТО.', getMainMenuInlineKeyboard(chatId));
    } else {
      await sendMessage(chatId, formatBookingCard(myBookings[0]), getMainMenuInlineKeyboard(chatId));
    }
    return;
  }
  if (text === '📍 Карта та контакти') {
    await tgCall('sendLocation', {
      chat_id: chatId,
      latitude: STO_CONFIG.coordinates.lat,
      longitude: STO_CONFIG.coordinates.lng,
    });
    await sendMessage(
      chatId,
      `📍 <b>СТО «${STO_CONFIG.stationName}»</b>\n` +
        `Адреса: <b>${STO_CONFIG.city}, ${STO_CONFIG.address}</b>\n` +
        `📞 Телефон: <code>${STO_CONFIG.phone}</code>\n` +
        `🕒 Графік: ${STO_CONFIG.workingHours}`,
      {
        inline_keyboard: [[{ text: '🗺 Прокласти маршрут у Google Maps', url: STO_CONFIG.googleMapsUrl }]],
      }
    );
    return;
  }
  if (text === '👨‍🔧 Зв’язатися з Ростиславом' || text === "👨‍🔧 Зв'язатися з Ростиславом") {
    await sendMessage(
      chatId,
      `👨‍🔧 <b>Прямий зв’язок з майстром Ростиславом</b>\n` +
        `💬 Telegram: <a href="${STO_CONFIG.masterTelegram}">${STO_CONFIG.masterUsername}</a>\n` +
        `📞 Телефон: <code>${STO_CONFIG.phone}</code>`,
      {
        inline_keyboard: [
          [{ text: '✈️ Написати в Telegram (@V8_Service)', url: STO_CONFIG.masterTelegram }],
          [{ text: '📲 Зателефонувати (+380934712010)', callback_data: 'client_call_rostislav' }],
        ],
      }
    );
    return;
  }
  if (text === '👑 Пульт майстра' && isMaster(chatId)) {
    await showMasterDashboard(chatId);
    return;
  }
  if (text === '👥 База клієнтів' && isMaster(chatId)) {
    await showMasterClientsPage(chatId, 1);
    return;
  }

  // Fallback
  await sendMessage(
    chatId,
    'Оберіть потрібну дію в меню нижче або надішліть /start:',
    getMainMenuInlineKeyboard(chatId)
  );
}

// ----------------------------------------------------------------------------
// 17. Polling Engine & Boot
// ----------------------------------------------------------------------------
let botUserInfo = null;
let pollingStarted = false;
let pollingOffset = 0;

export function getV8BotInfo() {
  return botUserInfo;
}

export async function startV8Bot() {
  if (pollingStarted) return;

  const activeToken = process.env.BOT_TOKEN || process.env.CLIENT_BOT_TOKEN || BOT_TOKEN;
  if (!activeToken) {
    console.error('❌ Не задана переменная окружения BOT_TOKEN! Установите BOT_TOKEN в настройках окружения (.env / Secrets) и перезапустите сервер.');
    return;
  }

  pollingStarted = true;
  attachGlobalErrorHandlers();
  startDailyKyivBackupScheduler();

  console.log(`🚀 [V8 service Bot] Запуск (Low-RAM Mode). Клієнтів: ${db.clients.length}, Заявок: ${db.bookings.length}`);

  const me = await tgCall('getMe');
  if (me?.ok && me.result) {
    botUserInfo = me.result;
    console.log(`✅ [V8 service Bot] Підключено як @${botUserInfo.username}`);
  }
  await tgCall('deleteWebhook', { drop_pending_updates: false });

  // Register bot commands in Telegram UI
  await tgCall('setMyCommands', {
    commands: [
      { command: 'start', description: 'Головне меню СТО V8 service' },
      { command: 'cancel', description: 'Скасувати поточну дію' },
    ],
  });

  while (true) {
    try {
      const res = await tgCall(
        'getUpdates',
        {
          offset: pollingOffset,
          timeout: 25,
          allowed_updates: ['message', 'callback_query'],
        },
        { retries: 2 }
      );

      if (res?.ok && Array.isArray(res.result)) {
        for (const upd of res.result) {
          pollingOffset = upd.update_id + 1;
          try {
            if (upd.callback_query) {
              await handleCallbackQuery(upd.callback_query);
            } else if (upd.message) {
              await handleMessage(upd.message);
            }
          } catch (updErr) {
            console.error(`[Update Handler Error] ${updErr?.message || updErr}`);
          }
        }
      } else if (res?.error_code === 409) {
        const isHosted = process.cwd().includes('/home/container') || Boolean(process.env.P_SERVER_UUID);
        await sleep(isHosted ? 3000 : 45000);
      } else {
        await sleep(2000);
      }
    } catch (loopErr) {
      console.error(`[Poll Loop Error] ${loopErr?.message || loopErr}`);
      await sleep(3000);
    }
  }
}

// Start directly when executed via `node index.js` (e.g. bot-hosting.net)
const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const healthPort = Number(process.env.SERVER_PORT || process.env.PORT || 0);
  if (healthPort > 0) {
    http
      .createServer((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('V8 service Telegram Bot is active 24/7 (Low-RAM Mode)');
      })
      .listen(healthPort, '0.0.0.0', () => {
        console.log(`🌐 Health-check server active on port ${healthPort}`);
      });
  }
  startV8Bot().catch((err) => console.error('[Bot Boot Error]', err));
}
