// ============================================================================
// СТО «V8 service» (м. Київ, вул. Волинська, 65) — Standalone Low-RAM Bot
// Specifially optimized for bot-hosting.net (~25 MB RAM, 0 external packages)
// Run with: node bot.js
// ============================================================================

import fs from 'fs';
import http from 'http';

const BOT_TOKEN = process.env.CLIENT_BOT_TOKEN || '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const DATA_FILE = './v8_sto_database.json';

const STO_CONFIG = {
  stationName: 'V8 service',
  city: 'м. Київ',
  address: 'вул. Волинська, 65',
  phone: '+380934712010',
  masterTelegram: 'https://t.me/V8_Service',
  masterUsername: '@V8_Service',
  coordinates: { lat: 50.417157, lng: 30.443033 },
  googleMapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=50.417157,30.443033',
  workingHours: 'Пн-Сб: 09:00 - 19:00, Нд: Вихідний',
  masterChatIds: (process.env.MASTER_CHAT_IDS
    ? process.env.MASTER_CHAT_IDS.split(',').map((s) => s.trim())
    : ['6719507893', '966701112']
  ).filter(Boolean),
};

// Persistent JSON DB on disk
function loadDatabase() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      return {
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
        clients: Array.isArray(parsed.clients) ? parsed.clients : [],
        masterChatIds: Array.isArray(parsed.masterChatIds) && parsed.masterChatIds.length > 0
          ? parsed.masterChatIds
          : STO_CONFIG.masterChatIds,
      };
    }
  } catch (e) {
    console.error('[DB Load Error]', e.message);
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
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify(
        {
          bookings: db.bookings,
          clients: db.clients,
          masterChatIds: db.masterChatIds,
        },
        null,
        2
      ),
      'utf8'
    );
  } catch (e) {
    console.error('[DB Save Error]', e.message);
  }
}

function isMaster(chatId) {
  return db.masterChatIds.includes(String(chatId).trim());
}

function addMasterId(newId) {
  const clean = String(newId).trim();
  if (!/^-?\d{5,15}$/.test(clean)) return false;
  if (!db.masterChatIds.includes(clean)) {
    db.masterChatIds.push(clean);
    saveDatabase();
  }
  return true;
}

async function tgCall(method, payload) {
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return await res.json();
  } catch (e) {
    console.error(`[TG ${method} Error]`, e.message);
    return { ok: false };
  }
}

async function sendMessage(chatId, text, replyMarkup) {
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  return tgCall('sendMessage', payload);
}

async function notifyAllMasters(text, replyMarkup) {
  for (const mId of db.masterChatIds) {
    await sendMessage(mId, text, replyMarkup);
  }
}

// VIN normalization & OCR helper
function normalizeVinCandidate(raw) {
  const cyrToLat = {
    А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M',
    О: '0', Р: 'P', Т: 'T', Х: 'X', У: 'Y', І: '1', З: '3',
  };
  const cleaned = String(raw || '')
    .toUpperCase()
    .split('')
    .map((ch) => cyrToLat[ch] || ch)
    .join('')
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, '0')
    .replace(/I/g, '1')
    .replace(/Q/g, '0');
  if (cleaned.length !== 17) return null;
  const digitCount = (cleaned.match(/\d/g) || []).length;
  return digitCount >= 3 ? cleaned : null;
}

async function extractVinFromTelegramPhoto(fileId) {
  try {
    const fileRes = await tgCall('getFile', { file_id: fileId });
    const filePath = fileRes?.result?.file_path;
    if (!filePath) return null;

    const imgResp = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`);
    if (!imgResp.ok) return null;
    const arrayBuf = await imgResp.arrayBuffer();
    const base64Data = Buffer.from(arrayBuf).toString('base64');

    if (!GEMINI_API_KEY) return null;

    const models = ['gemini-3.1-flash-lite', 'gemini-2.5-flash'];
    for (const model of models) {
      try {
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Data } },
                    {
                      text:
                        'Analyze this image (car registration certificate / техпаспорт or windshield VIN plate). ' +
                        'Find the 17-character vehicle VIN code. Reply ONLY with the 17-character VIN code or NONE.',
                    },
                  ],
                },
              ],
            }),
          }
        );
        const gJson = await gRes.json();
        const text = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const tokens = text.toUpperCase().match(/\b[A-ZА-ЯІЇЄ0-9]{17}\b/g) || [];
        for (const tok of tokens) {
          const v = normalizeVinCandidate(tok);
          if (v) return v;
        }
      } catch (_err) {
        // try next model
      }
    }
  } catch (e) {
    console.error('[VIN OCR Error]', e.message);
  }
  return null;
}

function getMainMenuKeyboard(chatId) {
  const rows = [
    [{ text: '📅 Записатися на СТО', callback_data: 'menu_book' }],
    [
      { text: '👤 Мій кабінет & Історія', callback_data: 'menu_cabinet' },
      { text: '🚗 Статус мого авто', callback_data: 'menu_status' },
    ],
    [
      { text: '🧮 Калькулятор ТО', callback_data: 'menu_calc' },
      { text: '📍 Карта (Волинська, 65)', callback_data: 'menu_map' },
    ],
    [{ text: '👨‍🔧 Зв’язатися з Ростиславом', callback_data: 'menu_contact_rostislav' }],
  ];
  if (isMaster(chatId)) {
    rows.push([
      { text: '👑 Пульт майстра', callback_data: 'master_dashboard' },
      { text: '📋 Всі заявки СТО', callback_data: 'master_all_bookings' },
    ]);
    rows.push([
      { text: '👥 База клієнтів', callback_data: 'master_clients_list' },
      { text: '👤 Майстри СТО (Додати ID)', callback_data: 'master_manage_admins' },
    ]);
  }
  return { inline_keyboard: rows };
}

function getClientCars(client) {
  if (!client) return [];
  if (Array.isArray(client.cars) && client.cars.length > 0) return client.cars;
  if (client.carBrand) {
    return [
      {
        id: 'CAR-1',
        carBrand: client.carBrand,
        carModel: client.carModel || '',
        carYear: client.carYear || 2019,
        vin: client.vin || 'Не вказано',
        mileage: client.lastMileage || 100000,
      },
    ];
  }
  return [];
}

function formatBookingCardForMaster(b) {
  const statusMap = {
    pending: '⏳ Очікує підтвердження',
    confirmed: '✅ Підтверджено',
    in_progress: `🔧 В роботі (${b.assignedBox || 'Бокс 1'})`,
    waiting_parts: '📦 Очікує запчастини',
    ready: '🎉 Готово до видачі',
    completed: '🏁 Видано клієнту',
    cancelled: '❌ Скасовано',
  };
  return (
    `📋 <b>Заявка #${b.id}</b>\n` +
    `━━━━━━━━━━━━━━━\n` +
    `📌 <b>Статус:</b> ${statusMap[b.status] || b.status}\n` +
    `👤 <b>Клієнт:</b> ${b.clientName} (${b.phone})\n` +
    `🚗 <b>Авто:</b> ${b.carBrand} ${b.carModel}\n` +
    `🔢 <b>VIN:</b> <code>${b.vin}</code>\n` +
    `🛣 <b>Пробіг:</b> ${(b.mileage || 0).toLocaleString('uk-UA')} км\n` +
    `🔧 <b>Послуга:</b> ${b.serviceType}\n` +
    `📅 <b>Бажаний час:</b> ${b.preferredDate} о ${b.preferredTime}\n` +
    `💰 <b>Орієнтовно:</b> ${(b.estimatedCost || 1800).toLocaleString('uk-UA')} ₴`
  );
}

function getMasterBookingKeyboard(b) {
  return {
    inline_keyboard: [
      [
        { text: '✅ Підтвердити', callback_data: `mst_st:${b.id}:confirmed` },
        { text: '🔧 Бокс 1 (В роботу)', callback_data: `mst_box:${b.id}:1` },
      ],
      [
        { text: '🔧 Бокс 2 (В роботу)', callback_data: `mst_box:${b.id}:2` },
        { text: '📦 Чекає запчастини', callback_data: `mst_st:${b.id}:waiting_parts` },
      ],
      [
        { text: '🎉 Авто готове!', callback_data: `mst_st:${b.id}:ready` },
        { text: '🏁 Видано (Завершити)', callback_data: `mst_st:${b.id}:completed` },
      ],
      [
        { text: '❌ Скасувати', callback_data: `mst_st:${b.id}:cancelled` },
        { text: '⬅️ Всі заявки', callback_data: 'master_all_bookings' },
      ],
    ],
  };
}

async function promptForBookingService(chatId) {
  await sendMessage(
    chatId,
    `🔧 <b>Оберіть потрібну послугу на СТО «V8 service»:</b>`,
    {
      inline_keyboard: [
        [{ text: '🛢 Планове ТО (Масло + фільтри)', callback_data: 'book_svc:to' }],
        [{ text: '⚙️ Діагностика та ремонт ходової', callback_data: 'book_svc:chassis' }],
        [{ text: '🛑 Гальмівна система (колодки/диски)', callback_data: 'book_svc:brakes' }],
        [{ text: '💻 Комп’ютерна діагностика (OBD2)', callback_data: 'book_svc:obd' }],
        [{ text: '✍️ Написати свою проблему вручну', callback_data: 'book_svc_custom' }],
      ],
    }
  );
}

async function handleCallbackQuery(cb) {
  const chatId = cb.message?.chat?.id;
  const data = cb.data || '';
  if (!chatId) return;

  await tgCall('answerCallbackQuery', { callback_query_id: cb.id });

  const session = sessions.get(chatId) || { step: 'IDLE', draft: {} };
  sessions.set(chatId, session);

  if (data === 'back_main') {
    session.step = 'IDLE';
    await sendMessage(
      chatId,
      `🏎 <b>СТО «${STO_CONFIG.stationName}» (${STO_CONFIG.city}, ${STO_CONFIG.address})</b>\nОберіть потрібний розділ:`,
      getMainMenuKeyboard(chatId)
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
        `📞 Телефон: <b>${STO_CONFIG.phone}</b>\n` +
        `🕒 Графік: ${STO_CONFIG.workingHours}`,
      {
        inline_keyboard: [
          [{ text: '🗺 Прокласти маршрут (Google Maps)', url: STO_CONFIG.googleMapsUrl }],
          [{ text: '⬅️ На головну', callback_data: 'back_main' }],
        ],
      }
    );
    return;
  }

  if (data === 'menu_contact_rostislav') {
    await sendMessage(
      chatId,
      `👨‍🔧 <b>Прямий зв'язок з майстром Ростиславом (СТО «V8 service»)</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `💬 <b>Telegram:</b> <a href="${STO_CONFIG.masterTelegram}">${STO_CONFIG.masterUsername}</a>\n` +
        `📞 <b>Телефон:</b> <a href="tel:${STO_CONFIG.phone}">${STO_CONFIG.phone}</a>\n` +
        `📍 <b>Адреса:</b> ${STO_CONFIG.city}, ${STO_CONFIG.address}`,
      {
        inline_keyboard: [
          [{ text: '✈️ Написати в Telegram (@V8_Service)', url: STO_CONFIG.masterTelegram }],
          [{ text: '📲 Отримати контакт для дзвінка (+380934712010)', callback_data: 'client_call_rostislav' }],
          [{ text: '⬅️ На головну', callback_data: 'back_main' }],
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

  if (data === 'menu_book') {
    const existingClient = db.clients.find((c) => String(c.telegramChatId) === String(chatId));
    const savedCars = getClientCars(existingClient);

    if (existingClient && savedCars.length > 0) {
      session.step = 'AWAITING_CAR_CHOICE';
      session.draft = {
        name: existingClient.name,
        phone: existingClient.phone,
      };
      const carButtons = savedCars.slice(0, 5).map((car, idx) => [
        {
          text: `🚗 Залишити: ${car.carBrand} ${car.carModel}${car.vin && car.vin !== 'Не вказано' ? ` (${car.vin.slice(-6)})` : ''}`,
          callback_data: `book_use_car:${idx}`,
        },
      ]);
      carButtons.push([{ text: '➕ Додати інше авто', callback_data: 'book_add_new_car' }]);
      carButtons.push([{ text: '⬅️ На головну', callback_data: 'back_main' }]);

      await sendMessage(
        chatId,
        `👋 <b>Раді бачити вас знову, ${existingClient.name}!</b>\n\n` +
          `Ви вже записувались до нас раніше. Бажаєте записати ваше збережене авто чи додати іншу машину?`,
        { inline_keyboard: carButtons }
      );
      return;
    }

    session.step = 'AWAITING_CAR';
    session.draft = {};
    await sendMessage(
      chatId,
      `🚗 <b>Запис на СТО «V8 service» (Крок 1/5)</b>\n\n` +
        `Оберіть марку авто зі списку або <b>напишіть марку та модель у чат</b> (наприклад: <i>BMW X5 2019</i>):`,
      {
        inline_keyboard: [
          [
            { text: 'BMW', callback_data: 'brand:BMW' },
            { text: 'Audi', callback_data: 'brand:Audi' },
            { text: 'Mercedes', callback_data: 'brand:Mercedes' },
          ],
          [
            { text: 'Volkswagen', callback_data: 'brand:Volkswagen' },
            { text: 'Toyota', callback_data: 'brand:Toyota' },
            { text: 'Ford', callback_data: 'brand:Ford' },
          ],
        ],
      }
    );
    return;
  }

  if (data === 'book_add_new_car') {
    session.step = 'AWAITING_CAR';
    session.draft = { ...session.draft, isAddingNewCar: true };
    await sendMessage(
      chatId,
      `🚗 <b>Додавання нового авто (Крок 1/5)</b>\n\n` +
        `Напишіть <b>марку та модель авто</b> у чат (наприклад: <i>Audi Q7 2021</i>):`
    );
    return;
  }

  if (data.startsWith('book_use_car:')) {
    const idx = parseInt(data.replace('book_use_car:', ''), 10);
    const existingClient = db.clients.find((c) => String(c.telegramChatId) === String(chatId));
    const savedCars = getClientCars(existingClient);
    const car = savedCars[idx] || savedCars[0];
    if (car && existingClient) {
      session.draft = {
        carBrand: car.carBrand,
        carModel: car.carModel,
        vin: car.vin || 'Не вказано',
        mileage: car.mileage || 100000,
        name: existingClient.name,
        phone: existingClient.phone,
      };
      session.step = 'AWAITING_MILEAGE';
      await sendMessage(
        chatId,
        `✅ <b>Обрано авто:</b> ${car.carBrand} ${car.carModel}\n` +
          `🔢 <b>VIN:</b> <code>${car.vin || 'Не вказано'}</code>\n` +
          `🛣 <b>Попередній пробіг:</b> ${(car.mileage || 0).toLocaleString('uk-UA')} км\n\n` +
          `Введіть <b>актуальний пробіг авто (в км)</b> або натисніть кнопку нижче:`,
        {
          inline_keyboard: [
            [{ text: `⏭ Залишити ${(car.mileage || 100000).toLocaleString('uk-UA')} км`, callback_data: 'book_keep_mileage' }],
          ],
        }
      );
    }
    return;
  }

  if (data === 'book_keep_mileage') {
    session.step = 'AWAITING_SERVICE';
    await promptForBookingService(chatId);
    return;
  }

  if (data.startsWith('brand:')) {
    const brand = data.replace('brand:', '');
    session.draft.carBrand = brand;
    session.step = 'AWAITING_CAR_MODEL';
    await sendMessage(chatId, `👍 Марка: <b>${brand}</b>.\nТепер напишіть модель та рік авто (наприклад: <i>X5 2019</i>):`);
    return;
  }

  if (data === 'skip_vin') {
    session.draft.vin = 'Не вказано';
    session.step = 'AWAITING_MILEAGE';
    await sendMessage(chatId, `🛣 <b>Крок 3/5:</b> Введіть поточний пробіг авто в км (наприклад: <i>145000</i>):`);
    return;
  }

  if (data.startsWith('book_svc:')) {
    const code = data.replace('book_svc:', '');
    const map = {
      to: { name: 'Планове ТО (Масло + фільтри)', cost: 3400 },
      chassis: { name: 'Діагностика та ремонт ходової', cost: 1200 },
      brakes: { name: 'Гальмівна система (колодки/диски)', cost: 2200 },
      obd: { name: 'Комп’ютерна діагностика (OBD2)', cost: 800 },
    };
    const chosen = map[code] || { name: 'Діагностика та сервіс', cost: 1500 };
    session.draft.serviceType = chosen.name;
    session.draft.estimatedCost = chosen.cost;
    session.step = 'AWAITING_DATE';
    await sendMessage(
      chatId,
      `📅 <b>Крок 4/5:</b> Оберіть зручний день та час візиту:`,
      {
        inline_keyboard: [
          [
            { text: 'Сьогодні на 14:00', callback_data: 'book_dt:Сьогодні:14:00' },
            { text: 'Сьогодні на 16:30', callback_data: 'book_dt:Сьогодні:16:30' },
          ],
          [
            { text: 'Завтра на 10:00', callback_data: 'book_dt:Завтра:10:00' },
            { text: 'Завтра на 13:00', callback_data: 'book_dt:Завтра:13:00' },
          ],
        ],
      }
    );
    return;
  }

  if (data === 'book_svc_custom') {
    session.step = 'AWAITING_SERVICE_TEXT';
    await sendMessage(chatId, `✍️ Опишіть своїми словами, що потрібно зробити або що турбує в авто:`);
    return;
  }

  if (data.startsWith('book_dt:')) {
    const parts = data.split(':');
    session.draft.preferredDate = parts[1] || 'Завтра';
    session.draft.preferredTime = `${parts[2] || '10'}:${parts[3] || '00'}`;

    if (session.draft.name && session.draft.phone) {
      await finalizeBooking(chatId, session);
    } else {
      session.step = 'AWAITING_CONTACT';
      await sendMessage(
        chatId,
        `📞 <b>Крок 5/5:</b> Напишіть ваше <b>Ім'я та номер телефону</b> (наприклад: <i>Олександр +380671234567</i>):`
      );
    }
    return;
  }

  if (data === 'menu_status') {
    const myBookings = db.bookings.filter((b) => String(b.telegramChatId) === String(chatId));
    if (myBookings.length === 0) {
      await sendMessage(chatId, `ℹ️ У вас поки немає активних заявок.`, getMainMenuKeyboard(chatId));
      return;
    }
    const latest = myBookings[0];
    await sendMessage(chatId, formatBookingCardForMaster(latest), getMainMenuKeyboard(chatId));
    return;
  }

  if (data === 'menu_cabinet') {
    const client = db.clients.find((c) => String(c.telegramChatId) === String(chatId));
    if (!client) {
      await sendMessage(
        chatId,
        `👤 <b>Особистий кабінет СТО «V8 service»</b>\n\nВи ще не зареєстровані в базі. Створіть перший запис на СТО!`,
        getMainMenuKeyboard(chatId)
      );
      return;
    }
    const cars = getClientCars(client);
    const carsList = cars
      .map((c, i) => `   ${i + 1}. <b>${c.carBrand} ${c.carModel}</b> | VIN: <code>${c.vin}</code> | ${(c.mileage || 0).toLocaleString('uk-UA')} км`)
      .join('\n');
    await sendMessage(
      chatId,
      `👤 <b>Мій кабінет клієнта СТО «V8 service»</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `🙍‍♂️ <b>Ім'я:</b> ${client.name}\n` +
        `📞 <b>Телефон:</b> ${client.phone}\n` +
        `🚗 <b>Мої авто (${cars.length}):</b>\n${carsList || 'Не вказано'}\n` +
        `🔧 <b>Кількість візитів:</b> ${client.totalVisits || 1}`,
      {
        inline_keyboard: [
          [{ text: '➕ Додати ще одне авто в гараж', callback_data: 'book_add_new_car' }],
          [{ text: '👨‍🔧 Зв’язатися з Ростиславом', callback_data: 'menu_contact_rostislav' }],
          [{ text: '⬅️ На головну', callback_data: 'back_main' }],
        ],
      }
    );
    return;
  }

  if (data === 'menu_calc') {
    await sendMessage(
      chatId,
      `🧮 <b>Орієнтовний прайс-лист СТО «V8 service» (Волинська, 65):</b>\n\n` +
        `• Заміна оливи ДВЗ + фільтри: <b>від 800 ₴</b> (робота)\n` +
        `• Діагностика ходової частини: <b>600 ₴</b>\n` +
        `• Комп'ютерна діагностика (OBD2): <b>800 ₴</b>\n` +
        `• Заміна гальмівних колодок: <b>від 900 ₴</b>\n` +
        `• Обслуговування двигунів V6/V8 та ГРМ: <b>індивідуальний прорахунок за VIN</b>`,
      getMainMenuKeyboard(chatId)
    );
    return;
  }

  // MASTER PANEL HANDLERS
  if (data === 'master_dashboard' && isMaster(chatId)) {
    const pending = db.bookings.filter((b) => b.status === 'pending').length;
    const inWork = db.bookings.filter((b) => b.status === 'in_progress').length;
    const ready = db.bookings.filter((b) => b.status === 'ready').length;
    await sendMessage(
      chatId,
      `👑 <b>ПУЛЬТ МАЙСТРА СТО «V8 service»</b>\n` +
        `━━━━━━━━━━━━━━━\n` +
        `⏳ Нові заявки: <b>${pending}</b>\n` +
        `🔧 Машин у боксах: <b>${inWork}</b>\n` +
        `🎉 Готові до видачі: <b>${ready}</b>\n` +
        `👥 Клієнтів у базі: <b>${db.clients.length}</b>`,
      {
        inline_keyboard: [
          [{ text: `📋 Всі заявки (${db.bookings.length})`, callback_data: 'master_all_bookings' }],
          [{ text: `👥 База клієнтів (${db.clients.length})`, callback_data: 'master_clients_list' }],
          [{ text: `👤 Майстри СТО (${db.masterChatIds.length})`, callback_data: 'master_manage_admins' }],
          [{ text: '⬅️ Головне меню', callback_data: 'back_main' }],
        ],
      }
    );
    return;
  }

  if (data === 'master_all_bookings' && isMaster(chatId)) {
    if (db.bookings.length === 0) {
      await sendMessage(chatId, `📋 Заявок поки немає.`, getMainMenuKeyboard(chatId));
      return;
    }
    const buttons = db.bookings.slice(0, 10).map((b) => [
      {
        text: `#${b.id} • ${b.carBrand} ${b.carModel} (${b.clientName})`,
        callback_data: `mst_open:${b.id}`,
      },
    ]);
    buttons.push([{ text: '⬅️ Назад у пульт', callback_data: 'master_dashboard' }]);
    await sendMessage(chatId, `📋 <b>Оберіть заявку для керування статусом або боксом:</b>`, {
      inline_keyboard: buttons,
    });
    return;
  }

  if (data.startsWith('mst_open:') && isMaster(chatId)) {
    const id = data.replace('mst_open:', '');
    const booking = db.bookings.find((b) => b.id === id);
    if (booking) {
      await sendMessage(chatId, formatBookingCardForMaster(booking), getMasterBookingKeyboard(booking));
    }
    return;
  }

  if (data.startsWith('mst_st:') && isMaster(chatId)) {
    const [, id, newStatus] = data.split(':');
    const booking = db.bookings.find((b) => b.id === id);
    if (booking) {
      booking.status = newStatus;
      saveDatabase();
      await sendMessage(chatId, `✅ Статус заявки #${booking.id} оновлено!\n\n` + formatBookingCardForMaster(booking), getMasterBookingKeyboard(booking));
      if (booking.telegramChatId) {
        const msgMap = {
          confirmed: `✅ <b>Вашу заявку #${booking.id} підтверджено майстром СТО «V8 service»!</b>\nЧекаємо на вас: ${STO_CONFIG.city}, ${STO_CONFIG.address} (${booking.preferredDate} о ${booking.preferredTime}).`,
          waiting_parts: `📦 <b>Заявка #${booking.id}:</b> Очікуємо доставку запчастин для вашого ${booking.carBrand} ${booking.carModel}.`,
          ready: `🎉 <b>Ваш автомобіль ${booking.carBrand} ${booking.carModel} готовий до видачі!</b>\nЧекаємо на вас на СТО «V8 service» (вул. Волинська, 65). Тел: ${STO_CONFIG.phone}`,
          completed: `🏁 <b>Дякуємо, що обрали СТО «V8 service»!</b> Заявку #${booking.id} успішно закрито. Гарної дороги!`,
          cancelled: `❌ Заявку #${booking.id} скасовано. Якщо виникли питання — телефонуйте ${STO_CONFIG.phone}.`,
        };
        if (msgMap[newStatus]) {
          await sendMessage(booking.telegramChatId, msgMap[newStatus]);
        }
      }
    }
    return;
  }

  if (data.startsWith('mst_box:') && isMaster(chatId)) {
    const [, id, boxNum] = data.split(':');
    const booking = db.bookings.find((b) => b.id === id);
    if (booking) {
      booking.status = 'in_progress';
      booking.assignedBox = `Бокс ${boxNum}`;
      saveDatabase();
      await sendMessage(chatId, `🔧 Авто #${booking.id} взято в роботу (Бокс ${boxNum})!\n\n` + formatBookingCardForMaster(booking), getMasterBookingKeyboard(booking));
      if (booking.telegramChatId) {
        await sendMessage(
          booking.telegramChatId,
          `🔧 <b>Ваше авто ${booking.carBrand} ${booking.carModel} заїхало в Бокс ${boxNum}!</b>\nМайстри СТО «V8 service» розпочали роботу.`
        );
      }
    }
    return;
  }

  if (data === 'master_clients_list' && isMaster(chatId)) {
    if (db.clients.length === 0) {
      await sendMessage(chatId, `👥 База клієнтів порожня.`, getMainMenuKeyboard(chatId));
      return;
    }
    const text = db.clients
      .slice(0, 15)
      .map((c, idx) => `${idx + 1}. <b>${c.name}</b> (${c.phone}) — ${c.carBrand} ${c.carModel} | VIN: <code>${c.vin}</code>`)
      .join('\n');
    await sendMessage(chatId, `👥 <b>База клієнтів СТО «V8 service» (${db.clients.length}):</b>\n\n${text}`, {
      inline_keyboard: [[{ text: '⬅️ Назад у пульт', callback_data: 'master_dashboard' }]],
    });
    return;
  }

  if (data === 'master_manage_admins' && isMaster(chatId)) {
    session.step = 'MASTER_ADDING_ADMIN_ID';
    await sendMessage(
      chatId,
      `👤 <b>Майстер-акаунти СТО «V8 service»:</b>\n` +
        db.masterChatIds.map((id, i) => `${i + 1}. <code>${id}</code>`).join('\n') +
        `\n\nНадішліть числовий Telegram ID нового майстра у чат, щоб надати йому доступ до пульта:`
    );
    return;
  }
}

async function finalizeBooking(chatId, session) {
  const d = session.draft;
  const bookingId = `V8-${Math.floor(1000 + Math.random() * 9000)}`;
  const newBooking = {
    id: bookingId,
    clientName: d.name || 'Клієнт Telegram',
    phone: d.phone || 'Не вказано',
    telegramChatId: String(chatId),
    carBrand: d.carBrand || 'Авто',
    carModel: d.carModel || '',
    vin: d.vin || 'Не вказано',
    mileage: Number(d.mileage) || 100000,
    serviceType: d.serviceType || 'Діагностика та сервіс',
    preferredDate: d.preferredDate || 'Завтра',
    preferredTime: d.preferredTime || '10:00',
    status: 'pending',
    estimatedCost: d.estimatedCost || 1500,
    createdAt: new Date().toISOString(),
  };

  db.bookings.unshift(newBooking);

  // Upsert client & multi-car garage
  let client = db.clients.find((c) => String(c.telegramChatId) === String(chatId));
  const carEntry = {
    id: `CAR-${Date.now().toString().slice(-4)}`,
    carBrand: newBooking.carBrand,
    carModel: newBooking.carModel,
    carYear: 2020,
    vin: newBooking.vin,
    mileage: newBooking.mileage,
  };

  if (!client) {
    client = {
      id: `CL-${Date.now().toString().slice(-4)}`,
      name: newBooking.clientName,
      phone: newBooking.phone,
      telegramChatId: String(chatId),
      carBrand: newBooking.carBrand,
      carModel: newBooking.carModel,
      vin: newBooking.vin,
      lastMileage: newBooking.mileage,
      totalVisits: 1,
      cars: [carEntry],
    };
    db.clients.unshift(client);
  } else {
    client.name = newBooking.clientName;
    client.phone = newBooking.phone;
    client.carBrand = newBooking.carBrand;
    client.carModel = newBooking.carModel;
    client.vin = newBooking.vin;
    client.lastMileage = newBooking.mileage;
    client.totalVisits = (client.totalVisits || 1) + 1;
    if (!Array.isArray(client.cars)) client.cars = [];
    const exists = client.cars.find(
      (c) =>
        c.carBrand.toLowerCase() === carEntry.carBrand.toLowerCase() &&
        c.carModel.toLowerCase() === carEntry.carModel.toLowerCase()
    );
    if (exists) {
      exists.mileage = carEntry.mileage;
      if (carEntry.vin && carEntry.vin !== 'Не вказано') exists.vin = carEntry.vin;
    } else {
      client.cars.push(carEntry);
    }
  }

  saveDatabase();
  session.step = 'IDLE';
  session.draft = {};

  await sendMessage(
    chatId,
    `🎉 <b>Заявку #${bookingId} успішно створено!</b>\n` +
      `━━━━━━━━━━━━━━━\n` +
      `🚗 <b>Авто:</b> ${newBooking.carBrand} ${newBooking.carModel}\n` +
      `🔢 <b>VIN:</b> <code>${newBooking.vin}</code>\n` +
      `🛣 <b>Пробіг:</b> ${newBooking.mileage.toLocaleString('uk-UA')} км\n` +
      `🔧 <b>Послуга:</b> ${newBooking.serviceType}\n` +
      `📅 <b>Час:</b> ${newBooking.preferredDate} о ${newBooking.preferredTime}\n` +
      `📍 <b>Адреса:</b> ${STO_CONFIG.city}, ${STO_CONFIG.address}\n\n` +
      `Майстер Ростислав отримав вашу заявку і найближчим часом підтвердить запис!`,
    getMainMenuKeyboard(chatId)
  );

  await notifyAllMasters(
    `🔔 <b>НОВА ЗАЯВКА З TELEGRAM!</b>\n\n` + formatBookingCardForMaster(newBooking),
    getMasterBookingKeyboard(newBooking)
  );
}

async function handleMessage(msg) {
  const chatId = msg.chat?.id;
  if (!chatId) return;

  const text = (msg.text || '').trim();
  const session = sessions.get(chatId) || { step: 'IDLE', draft: {} };
  sessions.set(chatId, session);

  // Handle photo upload (VIN OCR)
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largestPhoto = msg.photo[msg.photo.length - 1];
    await sendMessage(chatId, `🔍 <b>Аналізую фото техпаспорта / VIN-коду...</b>`);
    const detectedVin = await extractVinFromTelegramPhoto(largestPhoto.file_id);

    if (session.step === 'AWAITING_VIN') {
      session.draft.vin = detectedVin || 'ФОТО_ТЕХПАСПОРТА';
      session.step = 'AWAITING_MILEAGE';
      await sendMessage(
        chatId,
        (detectedVin
          ? `✅ <b>Розпізнано VIN-код з фото:</b> <code>${detectedVin}</code>`
          : `📸 <b>Фото техпаспорта прикріплено до заявки!</b>`) +
          `\n\n🛣 <b>Крок 3/5:</b> Введіть поточний пробіг авто в км (наприклад: <i>145000</i>):`
      );
      return;
    }

    await sendMessage(
      chatId,
      detectedVin
        ? `✅ <b>Розпізнано VIN-код:</b> <code>${detectedVin}</code>`
        : `📸 Фото отримано! Щоб записатися на СТО, натисніть «📅 Записатися на СТО».`,
      getMainMenuKeyboard(chatId)
    );
    return;
  }

  if (text === '/start' || text === '/menu') {
    session.step = 'IDLE';
    const masterBadge = isMaster(chatId) ? `\n👑 <i>Режим Майстра СТО активовано</i>` : '';
    await sendMessage(
      chatId,
      `🏎 <b>Вітаємо в автосервісі СТО «${STO_CONFIG.stationName}»!</b>${masterBadge}\n` +
        `📍 ${STO_CONFIG.city}, ${STO_CONFIG.address}\n` +
        `📞 Тел: ${STO_CONFIG.phone} | Telegram: ${STO_CONFIG.masterUsername}\n\n` +
        `Оберіть потрібну дію в меню нижче:`,
      getMainMenuKeyboard(chatId)
    );
    return;
  }

  if (text.startsWith('/addmaster ') && isMaster(chatId)) {
    const newId = text.replace('/addmaster ', '').trim();
    if (addMasterId(newId)) {
      await sendMessage(chatId, `✅ Telegram ID <code>${newId}</code> додано до списку майстрів СТО!`);
    } else {
      await sendMessage(chatId, `⚠️ Невірний формат ID.`);
    }
    return;
  }

  if (session.step === 'MASTER_ADDING_ADMIN_ID' && isMaster(chatId)) {
    session.step = 'IDLE';
    if (addMasterId(text)) {
      await sendMessage(chatId, `✅ Майстра <code>${text}</code> успішно додано!`, getMainMenuKeyboard(chatId));
    } else {
      await sendMessage(chatId, `⚠️ Невірний числовий Telegram ID.`, getMainMenuKeyboard(chatId));
    }
    return;
  }

  if (session.step === 'AWAITING_CAR') {
    const parts = text.split(' ');
    session.draft.carBrand = parts[0] || text;
    session.draft.carModel = parts.slice(1).join(' ') || 'Модель не вказана';
    session.step = 'AWAITING_VIN';
    await sendMessage(
      chatId,
      `🔢 <b>Крок 2/5:</b> Введіть <b>VIN-код авто (17 символів)</b> або <b>надішліть фото техпаспорта</b>:`,
      {
        inline_keyboard: [[{ text: '⏭ Пропустити VIN-код', callback_data: 'skip_vin' }]],
      }
    );
    return;
  }

  if (session.step === 'AWAITING_CAR_MODEL') {
    session.draft.carModel = text;
    session.step = 'AWAITING_VIN';
    await sendMessage(
      chatId,
      `🔢 <b>Крок 2/5:</b> Введіть <b>VIN-код авто (17 символів)</b> або <b>надішліть фото техпаспорта</b>:`,
      {
        inline_keyboard: [[{ text: '⏭ Пропустити VIN-код', callback_data: 'skip_vin' }]],
      }
    );
    return;
  }

  if (session.step === 'AWAITING_VIN') {
    session.draft.vin = normalizeVinCandidate(text) || text.toUpperCase();
    session.step = 'AWAITING_MILEAGE';
    await sendMessage(chatId, `🛣 <b>Крок 3/5:</b> Введіть поточний пробіг авто в км (наприклад: <i>148000</i>):`);
    return;
  }

  if (session.step === 'AWAITING_MILEAGE') {
    const parsedMileage = parseInt(text.replace(/\D/g, ''), 10);
    session.draft.mileage = Number.isNaN(parsedMileage) ? 100000 : parsedMileage;
    session.step = 'AWAITING_SERVICE';
    await promptForBookingService(chatId);
    return;
  }

  if (session.step === 'AWAITING_SERVICE_TEXT') {
    session.draft.serviceType = text;
    session.draft.estimatedCost = 1500;
    session.step = 'AWAITING_DATE';
    await sendMessage(
      chatId,
      `📅 <b>Крок 4/5:</b> Оберіть зручний день та час візиту:`,
      {
        inline_keyboard: [
          [
            { text: 'Сьогодні на 14:00', callback_data: 'book_dt:Сьогодні:14:00' },
            { text: 'Сьогодні на 16:30', callback_data: 'book_dt:Сьогодні:16:30' },
          ],
          [
            { text: 'Завтра на 10:00', callback_data: 'book_dt:Завтра:10:00' },
            { text: 'Завтра на 13:00', callback_data: 'book_dt:Завтра:13:00' },
          ],
        ],
      }
    );
    return;
  }

  if (session.step === 'AWAITING_CONTACT') {
    const phoneMatch = text.match(/(\+?\d[\d\s()-]{7,16}\d)/);
    session.draft.phone = phoneMatch ? phoneMatch[1].replace(/\s+/g, '') : text;
    session.draft.name = text.replace(phoneMatch ? phoneMatch[0] : '', '').trim() || msg.from?.first_name || 'Клієнт';
    await finalizeBooking(chatId, session);
    return;
  }

  await sendMessage(
    chatId,
    `Натисніть кнопку в меню нижче або надішліть /start:`,
    getMainMenuKeyboard(chatId)
  );
}

// Long polling loop
let offset = 0;
async function pollLoop() {
  console.log(`🚀 [V8 service Bot] Запущено в режимі Low-RAM (~25 MB)! Майстри: ${db.masterChatIds.join(', ')}`);
  await tgCall('deleteWebhook', { drop_pending_updates: false });

  while (true) {
    try {
      const res = await tgCall('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message', 'callback_query'],
      });
      if (res?.ok && Array.isArray(res.result)) {
        for (const upd of res.result) {
          offset = upd.update_id + 1;
          if (upd.callback_query) {
            await handleCallbackQuery(upd.callback_query);
          } else if (upd.message) {
            await handleMessage(upd.message);
          }
        }
      } else if (res?.error_code === 409) {
        console.warn('[409 Conflict] Інший екземпляр бота опитує цей токен. Очікування 5 сек...');
        await new Promise((r) => setTimeout(r, 5000));
      }
    } catch (e) {
      console.error('[Poll Error]', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

// Optional lightweight health-check port if hosting panel checks SERVER_PORT / PORT
const healthPort = Number(process.env.SERVER_PORT || process.env.PORT || 0);
if (healthPort > 0) {
  http
    .createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('V8 service Telegram Bot is running 24/7 (Low-RAM Mode)');
    })
    .listen(healthPort, '0.0.0.0', () => {
      console.log(`🌐 Health-check listening on port ${healthPort}`);
    });
}

pollLoop();
