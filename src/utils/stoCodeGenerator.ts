export function generateSTOGrammyCode(): string {
  return `import { Bot, InlineKeyboard, session } from "grammy";
import dotenv from "dotenv";

dotenv.config();

const CLIENT_BOT_TOKEN = process.env.CLIENT_BOT_TOKEN || "";
const MASTER_BOT_TOKEN = process.env.MASTER_BOT_TOKEN || CLIENT_BOT_TOKEN;
const MASTER_CHAT_ID = process.env.MASTER_CHAT_ID || "";

// V8 Service Profile
const STO_NAME = "V8 service";
const STO_ADDRESS = "м. Київ, вул. Волинська, 65";
const STO_PHONE = "+380934712010";
const GOOGLE_MAPS_URL = "https://www.google.com/maps/dir/?api=1&destination=50.417157,30.443033";

// 1. Client Bot
const clientBot = new Bot(CLIENT_BOT_TOKEN);
// 2. Master Bot (or same bot routing to Master Chat ID)
const masterBot = new Bot(MASTER_BOT_TOKEN);

console.log(\`🚀 Запуск системи ботів \${STO_NAME} (Київ, вул. Волинська, 65)...\`);

interface SessionData {
  step?: "idle" | "car_brand" | "car_model" | "vin_choice" | "vin_manual" | "service" | "contact";
  carBrand?: string;
  carModel?: string;
  vinCode?: string;
  selectedService?: string;
  clientName?: string;
  clientPhone?: string;
}

clientBot.use(session({ initial: (): SessionData => ({ step: "idle" }) }));

// COMMAND: /start
clientBot.command("start", async (ctx) => {
  ctx.session.step = "idle";
  const kb = new InlineKeyboard()
    .text("📅 Записатися на СТО", "start_booking").row()
    .url("📍 Як доїхати (Google Maps)", GOOGLE_MAPS_URL)
    .text("🔍 AI-Діагностика", "ai_diag").row()
    .text("💰 Послуги та ціни", "prices")
    .text("🚗 Статус авто", "check_status").row()
    .text("🆘 Евакуатор", "sos");

  await ctx.reply(
    \`👋 <b>Вітаємо в автосервісі «\${STO_NAME}»!</b>\\n\` +
    \`📍 \${STO_ADDRESS}\\n\` +
    \`📞 Тел: \${STO_PHONE}\\n\\n\` +
    "Професійний ремонт, ТО та комп'ютерна діагностика з гарантією.\\n" +
    "Оберіть потрібну дію:",
    { reply_markup: kb, parse_mode: "HTML" }
  );
});

// COMMAND: /map
clientBot.command("map", async (ctx) => {
  const kb = new InlineKeyboard()
    .url("🗺️ Відкрити маршрут в Google Maps", GOOGLE_MAPS_URL).row()
    .text("📅 Записатися на СТО", "start_booking");

  await ctx.reply(
    \`📍 <b>СТО «\${STO_NAME}» на карті Києва:</b>\\n\\n\` +
    \`Адреса: <b>\${STO_ADDRESS}</b> (Солом'янський район)\\n\` +
    \`Телефон: <b>\${STO_PHONE}</b>\\n\` +
    \`Графік: Пн-Сб 09:00 - 20:00\\n\\n\` +
    "Натисніть кнопку нижче, щоб прокласти покроковий маршрут від вашого поточного місця:",
    { reply_markup: kb, parse_mode: "HTML" }
  );
});

// Start booking wizard
clientBot.callbackQuery("start_booking", async (ctx) => {
  ctx.session.step = "car_brand";
  await ctx.answerCallbackQuery();

  const brands = new InlineKeyboard()
    .text("BMW", "brand_BMW").text("Mercedes", "brand_Mercedes").text("Audi", "brand_Audi").row()
    .text("Volkswagen", "brand_Volkswagen").text("Toyota", "brand_Toyota").text("Porsche", "brand_Porsche");

  await ctx.reply("🚗 <b>Крок 1 із 4:</b> Оберіть марку авто або напишіть назву повідомленням:", {
    reply_markup: brands,
    parse_mode: "HTML",
  });
});

clientBot.callbackQuery(/^brand_(.+)$/, async (ctx) => {
  const brand = ctx.match[1];
  ctx.session.carBrand = brand;
  ctx.session.step = "car_model";
  await ctx.answerCallbackQuery();
  await ctx.reply(\`Марка: <b>\${brand}</b>. Напишіть модель авто (наприклад, X5, E-Class, A6, Camry):\`, {
    parse_mode: "HTML",
  });
});

clientBot.on("message:text", async (ctx) => {
  const text = ctx.message.text;

  if (text.startsWith("/")) {
    if (text === "/map") return;
  }

  if (ctx.session.step === "car_brand") {
    ctx.session.carBrand = text;
    ctx.session.step = "car_model";
    await ctx.reply(\`Марка: <b>\${text}</b>. Тепер вкажіть модель авто:\`, { parse_mode: "HTML" });
    return;
  }

  if (ctx.session.step === "car_model") {
    ctx.session.carModel = text;
    ctx.session.step = "vin_choice";

    const vinKb = new InlineKeyboard()
      .text("✍️ Ввести VIN вручну (17 знаків)", "vin_manual").row()
      .text("📷 Надіслати фото техпаспорта", "vin_photo").row()
      .text("⏩ Пропустити (вказати на СТО)", "vin_skip");

    await ctx.reply(
      \`Авто: <b>\${ctx.session.carBrand} \${text}</b>.\\n\\n\` +
      "🔑 <b>Вкажіть VIN-код авто</b> для точного підбору запчастин за каталогами виробника:",
      { reply_markup: vinKb, parse_mode: "HTML" }
    );
    return;
  }

  if (ctx.session.step === "vin_manual") {
    ctx.session.vinCode = text.toUpperCase().replace(/\\s+/g, "");
    ctx.session.step = "service";

    const services = new InlineKeyboard()
      .text("🛢️ Заміна мастила та ТО (1 200 ₴)", "svc_oil").row()
      .text("⚡ Ремонт двигуна V6 / V8", "svc_engine").row()
      .text("🛑 Гальмівна система (1 400 ₴)", "svc_brakes").row()
      .text("🔧 Діагностика ходової (600 ₴)", "svc_suspension").row()
      .text("💻 Комп'ютерна діагностика (800 ₴)", "svc_diag");

    await ctx.reply(
      \`✅ VIN збережено: <code>\${ctx.session.vinCode}</code>\\n\\nОберіть потрібні послуги на СТО V8 service:\`,
      { reply_markup: services, parse_mode: "HTML" }
    );
    return;
  }

  if (ctx.session.step === "contact") {
    ctx.session.clientPhone = text;
    ctx.session.step = "idle";
    const bookingId = \`V8-\${Math.floor(100 + Math.random() * 900)}\`;

    // 1. Client confirmation
    await ctx.reply(
      \`🎉 <b>Заявку [\${bookingId}] успішно надіслано майстру V8 service!</b>\\n\\n\` +
      \`🚗 Авто: \${ctx.session.carBrand} \${ctx.session.carModel}\\n\` +
      \`🔑 VIN: <code>\${ctx.session.vinCode || "Фото техпаспорта"}</code>\\n\` +
      \`🔧 Послуга: \${ctx.session.selectedService}\\n\` +
      \`📍 Адреса: \${STO_ADDRESS}\\n\\n\` +
      "Майстер зателефонує вам для підтвердження часу. Очікуйте!",
      { parse_mode: "HTML" }
    );

    // 2. Alert Master in Telegram
    if (MASTER_CHAT_ID) {
      const masterKb = new InlineKeyboard()
        .text("✅ Підтвердити", \`confirm_\${bookingId}_\${ctx.chat.id}\`)
        .text("🔧 В роботу (Бокс 1)", \`progress_\${bookingId}_\${ctx.chat.id}\`).row()
        .text("🎉 Готово до видачі", \`ready_\${bookingId}_\${ctx.chat.id}\`)
        .text("❌ Відхилити", \`cancel_\${bookingId}_\${ctx.chat.id}\`);

      await masterBot.api.sendMessage(
        MASTER_CHAT_ID,
        \`🚨 <b>НОВА ЗАЯВКА НА СТО \${STO_NAME}! [\${bookingId}]</b>\\n\\n\` +
        \`👤 Клієнт: \${ctx.from.first_name || ""} (\${text})\\n\` +
        \`🚗 Авто: \${ctx.session.carBrand} \${ctx.session.carModel}\\n\` +
        \`🔑 VIN-код: <code>\${ctx.session.vinCode || "Фото у додатку"}</code>\\n\` +
        \`🔧 Послуги: \${ctx.session.selectedService}\\n\\n\` +
        "Оберіть дію:",
        { reply_markup: masterKb, parse_mode: "HTML" }
      );
    }
    return;
  }

  await ctx.reply("Для запису на ремонт натисніть /start або скористайтесь /map для маршруту");
});

// Handle photo upload for VIN
clientBot.on("message:photo", async (ctx) => {
  if (ctx.session.step === "vin_manual" || ctx.session.step === "vin_choice") {
    ctx.session.vinCode = "ФОТО_ТЕХПАСПОРТА_ОТРИМАНО";
    ctx.session.step = "service";

    const services = new InlineKeyboard()
      .text("🛢️ Заміна мастила та ТО", "svc_oil").row()
      .text("⚡ Ремонт двигуна V6 / V8", "svc_engine").row()
      .text("🛑 Гальмівна система", "svc_brakes").row()
      .text("🔧 Діагностика ходової", "svc_suspension");

    await ctx.reply(
      "📷 <b>Фото техпаспорта отримано та прикріплено до заявки!</b>\\n\\nОберіть потрібну послугу:",
      { reply_markup: services, parse_mode: "HTML" }
    );
  }
});

// Callback queries for VIN & Services
clientBot.callbackQuery("vin_manual", async (ctx) => {
  ctx.session.step = "vin_manual";
  await ctx.answerCallbackQuery();
  await ctx.reply("✍️ Напишіть 17 знаків VIN-коду у відповідь:");
});

clientBot.callbackQuery("vin_photo", async (ctx) => {
  ctx.session.step = "vin_manual";
  await ctx.answerCallbackQuery();
  await ctx.reply("📷 Надішліть фото техпаспорта або шильдика з кузова:");
});

clientBot.callbackQuery("vin_skip", async (ctx) => {
  ctx.session.vinCode = "Вказати на СТО";
  ctx.session.step = "service";
  await ctx.answerCallbackQuery();

  const services = new InlineKeyboard()
    .text("🛢️ Заміна мастила та ТО", "svc_oil").row()
    .text("🛑 Гальмівна система", "svc_brakes").row()
    .text("🔧 Діагностика ходової", "svc_suspension");

  await ctx.reply("Оберіть необхідну послугу:", { reply_markup: services });
});

clientBot.callbackQuery(/^svc_(.+)$/, async (ctx) => {
  const map: Record<string, string> = {
    oil: "Заміна мастила та ТО",
    engine: "Ремонт двигуна V6/V8",
    brakes: "Гальмівна система",
    suspension: "Діагностика ходової",
    diag: "Комп'ютерна діагностика",
  };
  ctx.session.selectedService = map[ctx.match[1]] || "Ремонт авто";
  ctx.session.step = "contact";
  await ctx.answerCallbackQuery();
  await ctx.reply("👤 Напишіть ваше ім'я та контактний номер телефону для зв'язку (+380...):");
});

// MASTER ACTIONS
masterBot.callbackQuery(/^confirm_(.+)_(.+)$/, async (ctx) => {
  const [bookingId, clientChatId] = [ctx.match[1], ctx.match[2]];
  await ctx.answerCallbackQuery({ text: "Запис підтверджено" });
  await ctx.editMessageText(ctx.callbackQuery.message?.text + "\\n\\n✅ <b>ПІДТВЕРДЖЕНО МАЙСТРОМ V8</b>", { parse_mode: "HTML" });

  await clientBot.api.sendMessage(
    clientChatId,
    \`✅ <b>Ваш запис [\${bookingId}] підтверджено майстром!</b>\\nЧекаємо вас: \${STO_ADDRESS}.\\nТел: \${STO_PHONE}\`,
    { parse_mode: "HTML" }
  );
});

masterBot.callbackQuery(/^ready_(.+)_(.+)$/, async (ctx) => {
  const [bookingId, clientChatId] = [ctx.match[1], ctx.match[2]];
  await ctx.answerCallbackQuery({ text: "Клієнта сповіщено!" });

  await clientBot.api.sendMessage(
    clientChatId,
    \`🎉 <b>Ваш автомобіль готовий до видачі! [\${bookingId}]</b>\\nВсі роботи на \${STO_NAME} завершено. Чекаємо на вас: \${STO_ADDRESS}!\`,
    { parse_mode: "HTML" }
  );
});

// Run bots
clientBot.start();
if (MASTER_BOT_TOKEN !== CLIENT_BOT_TOKEN) {
  masterBot.start();
}
`;
}

export function generateSTOPythonCode(): string {
  return `import asyncio
import logging
import os
from aiogram import Bot, Dispatcher, types, F
from aiogram.filters import Command
from aiogram.enums import ParseMode
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton
from dotenv import load_dotenv

load_dotenv()
logging.basicConfig(level=logging.INFO)

CLIENT_BOT_TOKEN = os.getenv("CLIENT_BOT_TOKEN", "")
MASTER_BOT_TOKEN = os.getenv("MASTER_BOT_TOKEN", CLIENT_BOT_TOKEN)
MASTER_CHAT_ID = os.getenv("MASTER_CHAT_ID", "")

STO_NAME = "V8 service"
STO_ADDRESS = "м. Київ, вул. Волинська, 65"
STO_PHONE = "+380934712010"
GOOGLE_MAPS_URL = "https://www.google.com/maps/dir/?api=1&destination=50.417157,30.443033"

client_bot = Bot(token=CLIENT_BOT_TOKEN)
dp = Dispatcher()

class BookingStates(StatesGroup):
    car_brand = State()
    car_model = State()
    vin_code = State()
    service_select = State()
    contact_phone = State()

@dp.message(Command("start"))
async def cmd_start(message: types.Message, state: FSMContext):
    await state.clear()
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="📅 Записатися на СТО", callback_data="start_booking")],
        [InlineKeyboardButton(text="📍 Як доїхати (Google Maps)", url=GOOGLE_MAPS_URL)],
        [
            InlineKeyboardButton(text="🔍 AI-Діагностика", callback_data="ai_diag"),
            InlineKeyboardButton(text="💰 Прайс-лист", callback_data="prices")
        ],
        [
            InlineKeyboardButton(text="🚗 Статус авто", callback_data="check_status"),
            InlineKeyboardButton(text="🆘 Евакуатор", callback_data="sos")
        ]
    ])
    await message.answer(
        f"👋 <b>Вітаємо в автосервісі «{STO_NAME}»!</b>\\n"
        f"📍 {STO_ADDRESS}\\n"
        f"📞 Тел: {STO_PHONE}\\n\\n"
        "Оберіть потрібну дію:",
        reply_markup=kb,
        parse_mode=ParseMode.HTML
    )

@dp.message(Command("map"))
async def cmd_map(message: types.Message):
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="🗺️ Прокласти маршрут у Google Maps", url=GOOGLE_MAPS_URL)],
        [InlineKeyboardButton(text="📅 Записатися на СТО", callback_data="start_booking")]
    ])
    await message.answer(
        f"📍 <b>{STO_NAME} — Маршрут та адреса:</b>\\n\\n"
        f"Адреса: <b>{STO_ADDRESS}</b> (Солом'янський район, Київ)\\n"
        f"Телефон: <b>{STO_PHONE}</b>\\n\\n"
        "Натисніть кнопку, щоб відкрити навігатор від вашого поточного місця:",
        reply_markup=kb,
        parse_mode=ParseMode.HTML
    )

@dp.callback_query(F.data == "start_booking")
async def start_booking(callback: types.CallbackQuery, state: FSMContext):
    await state.set_state(BookingStates.car_brand)
    brands = InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(text="BMW", callback_data="brand_BMW"),
            InlineKeyboardButton(text="Mercedes", callback_data="brand_Mercedes"),
            InlineKeyboardButton(text="Audi", callback_data="brand_Audi")
        ],
        [
            InlineKeyboardButton(text="VAG", callback_data="brand_Volkswagen"),
            InlineKeyboardButton(text="Toyota", callback_data="brand_Toyota"),
            InlineKeyboardButton(text="Porsche", callback_data="brand_Porsche")
        ]
    ])
    await callback.message.answer("🚗 <b>Крок 1 із 4:</b> Оберіть марку або введіть повідомленням:", reply_markup=brands, parse_mode=ParseMode.HTML)
    await callback.answer()

@dp.callback_query(F.data.startswith("brand_"))
async def pick_brand(callback: types.CallbackQuery, state: FSMContext):
    brand = callback.data.split("_")[1]
    await state.update_data(car_brand=brand)
    await state.set_state(BookingStates.car_model)
    await callback.message.answer(f"Марка: <b>{brand}</b>. Напишіть модель авто (наприклад, X5, A6, Camry):", parse_mode=ParseMode.HTML)
    await callback.answer()

@dp.message(BookingStates.car_model)
async def process_model(message: types.Message, state: FSMContext):
    await state.update_data(car_model=message.text)
    await state.set_state(BookingStates.vin_code)
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="⏩ Пропустити VIN-код", callback_data="skip_vin")]
    ])
    await message.answer(
        "🔑 <b>Вкажіть VIN-код авто</b> (17 символів у техпаспорті або надішліть фото):",
        reply_markup=kb,
        parse_mode=ParseMode.HTML
    )

@dp.message(BookingStates.vin_code, F.photo)
async def process_vin_photo(message: types.Message, state: FSMContext):
    await state.update_data(vin_code="Фото_техпаспорта_отримано")
    await proceed_to_services(message, state)

@dp.message(BookingStates.vin_code)
async def process_vin_text(message: types.Message, state: FSMContext):
    await state.update_data(vin_code=message.text.upper())
    await proceed_to_services(message, state)

@dp.callback_query(F.data == "skip_vin")
async def skip_vin_handler(callback: types.CallbackQuery, state: FSMContext):
    await state.update_data(vin_code="Вказати на СТО")
    await proceed_to_services(callback.message, state)
    await callback.answer()

async def proceed_to_services(message: types.Message, state: FSMContext):
    await state.set_state(BookingStates.service_select)
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="🛢️ ТО та заміна мастила (1 200 ₴)", callback_data="svc_Заміна мастила")],
        [InlineKeyboardButton(text="⚡ Ремонт двигуна V6/V8", callback_data="svc_Двигун V6/V8")],
        [InlineKeyboardButton(text="🛑 Гальмівна система (1 400 ₴)", callback_data="svc_Гальма")],
        [InlineKeyboardButton(text="🔧 Діагностика ходової (600 ₴)", callback_data="svc_Ходова")]
    ])
    await message.answer("Оберіть необхідні роботи на V8 service:", reply_markup=kb)

@dp.callback_query(F.data.startswith("svc_"))
async def pick_service(callback: types.CallbackQuery, state: FSMContext):
    svc = callback.data.split("_")[1]
    await state.update_data(service=svc)
    await state.set_state(BookingStates.contact_phone)
    await callback.message.answer(f"Послуга: <b>{svc}</b>.\\n\\nНапишіть ваше ім'я та телефон для зв'язку (+380...):", parse_mode=ParseMode.HTML)
    await callback.answer()

@dp.message(BookingStates.contact_phone)
async def finish_booking(message: types.Message, state: FSMContext):
    data = await state.get_data()
    phone = message.text
    booking_id = f"V8-{message.message_id}"

    await message.answer(
        f"🎉 <b>Заявку [{booking_id}] успішно надіслано майстру V8 service!</b>\\n\\n"
        f"🚗 Авто: {data.get('car_brand')} {data.get('car_model')}\\n"
        f"🔑 VIN: <code>{data.get('vin_code')}</code>\\n"
        f"🔧 Послуга: {data.get('service')}\\n"
        f"📍 Адреса: {STO_ADDRESS}\\n\\n"
        "Майстер підтвердить запис протягом 5 хвилин.",
        parse_mode=ParseMode.HTML
    )
    await state.clear()

    if MASTER_CHAT_ID:
        master_kb = InlineKeyboardMarkup(inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Підтвердити", callback_data=f"accept_{booking_id}_{message.chat.id}"),
                InlineKeyboardButton(text="🔧 В роботу", callback_data=f"work_{booking_id}_{message.chat.id}")
            ],
            [
                InlineKeyboardButton(text="🎉 Готово до видачі", callback_data=f"ready_{booking_id}_{message.chat.id}")
            ]
        ])
        await client_bot.send_message(
            chat_id=MASTER_CHAT_ID,
            text=f"🚨 <b>НОВА ЗАЯВКА НА СТО {STO_NAME}! [{booking_id}]</b>\\n\\n"
                 f"👤 Клієнт: {message.from_user.full_name} ({phone})\\n"
                 f"🚗 Авто: {data.get('car_brand')} {data.get('car_model')}\\n"
                 f"🔑 VIN: <code>{data.get('vin_code')}</code>\\n"
                 f"🔧 Послуга: {data.get('service')}",
            reply_markup=master_kb,
            parse_mode=ParseMode.HTML
        )

# Master Handlers
@dp.callback_query(F.data.startswith("accept_"))
async def master_accept(callback: types.CallbackQuery):
    _, booking_id, client_id = callback.data.split("_")
    await callback.answer("Заявку підтверджено!")
    await client_bot.send_message(
        chat_id=client_id,
        text=f"✅ <b>Ваш запис [{booking_id}] підтверджено майстром V8 service!</b>\\nЧекаємо вас: {STO_ADDRESS}. Тел: {STO_PHONE}",
        parse_mode=ParseMode.HTML
    )

@dp.callback_query(F.data.startswith("ready_"))
async def master_ready(callback: types.CallbackQuery):
    _, booking_id, client_id = callback.data.split("_")
    await callback.answer("Клієнта сповіщено!")
    await client_bot.send_message(
        chat_id=client_id,
        text=f"🎉 <b>Ваш автомобіль готовий до видачі! [{booking_id}]</b>\\nВсі роботи на {STO_NAME} виконано. Чекаємо вас!",
        parse_mode=ParseMode.HTML
    )

async def main():
    print(f"🚀 СТО бот {STO_NAME} запущено!")
    await dp.start_polling(client_bot)

if __name__ == "__main__":
    asyncio.run(main())
`;
}
