import { BotTemplate } from '../types/bot';

export const BOT_TEMPLATES: BotTemplate[] = [
  {
    id: 'ai-assistant',
    title: 'Умный AI-Ассистент (Gemini)',
    category: 'Нейросети & Консультации',
    tagline: 'Автоматические умные ответы на любые вопросы пользователей с памятью диалога',
    description: 'Бот на базе Google Gemini 3.8 Flash. Умеет общаться свободным языком, генерировать идеи, писать код и отвечать по базе знаний.',
    iconName: 'Bot',
    config: {
      id: 'ai-assistant',
      name: 'Gemini Assistant',
      username: 'my_gemini_helper_bot',
      description: 'Интеллектуальный помощник для мгновенных ответов на вопросы, программирования и перевода.',
      about: 'Создан с помощью TeleForge Studio и Gemini 3.8 Flash.',
      token: '',
      isVerified: false,
      aiEnabled: true,
      aiPersona: 'Ты дружелюбный, экспертный Telegram-бот ассистент по имени Gemini Helper. Отвечай емко, вежливо, форматируй ответы с помощью списков и жирного шрифта. Если пользователь присылает код, давай понятные комментарии.',
      commands: [
        {
          id: 'cmd-1',
          command: '/start',
          description: 'Запуск бота и приветствие',
          replyText: '👋 <b>Приветствую!</b> Я ваш персональный AI-ассистент на базе <b>Gemini</b>.\n\nЗадайте мне любой вопрос или выберите нужный раздел:',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: '💡 Задать вопрос нейросети', callback_data: 'ask_gemini' },
              { text: '💻 Помощь с кодом', callback_data: 'code_help' },
            ],
            [
              { text: '🌐 Перевод текста', callback_data: 'translate_mode' },
              { text: 'ℹ️ О возможностях', callback_data: 'about_bot' },
            ],
          ],
        },
        {
          id: 'cmd-2',
          command: '/help',
          description: 'Список доступных возможностей',
          replyText: '📋 <b>Справка по командам:</b>\n\n• Просто напишите любой вопрос обычным текстом — я сразу отвечу!\n• <code>/start</code> — главное меню\n• <code>/code</code> — консультация по программированию\n• <code>/summarize</code> — суммаризация длинных текстов\n• <code>/reset</code> — очистить историю диалога',
          keyboardType: 'none',
        },
        {
          id: 'cmd-3',
          command: '/code',
          description: 'Режим помощи программисту',
          replyText: '👨‍💻 <b>Режим анализа кода активирован.</b>\n\nОтправьте фрагмент кода на Python, JavaScript, TypeScript, Go или SQL — я помогу найти баги или улучшить архитектуру.',
          isAiHandler: true,
          aiPrompt: 'Пользователь просит помощь с кодом. Будь строгим и внимательным техлидом, дай пример исправленного кода и краткое пояснение.',
          keyboardType: 'none',
        },
        {
          id: 'cmd-4',
          command: '/summarize',
          description: 'Краткая выжимка длинного текста',
          replyText: '📝 <b>Суммаризатор:</b> пришлите любую статью или текст, и я выделю главные 3-5 тезисов.',
          isAiHandler: true,
          aiPrompt: 'Выдели ключевые тезисы текста в виде маркированного списка с главными фактами.',
          keyboardType: 'none',
        },
      ],
    },
  },
  {
    id: 'pizza-delivery',
    title: 'Доставка Пиццы и Еды',
    category: 'Рестораны & Доставка',
    tagline: 'Меню блюд, выбор начинок, корзина и прием адреса доставки',
    description: 'Интерактивный бот для ресторанов, кафе и доставки еды. Удобные инлайн-кнопки для каталога блюд, оформления заказа и контактных данных.',
    iconName: 'Utensils',
    config: {
      id: 'pizza-delivery',
      name: 'Mario Pizza Bot',
      username: 'mario_pizza_fast_bot',
      description: 'Быстрый заказ горячей пиццы за 30 минут с доставкой по городу.',
      about: 'Горячая пицца, напитки и десерты прямо в Telegram.',
      token: '',
      isVerified: false,
      aiEnabled: true,
      aiPersona: 'Ты заботливый менеджер пиццерии Mario Pizza. Твоя цель — помочь клиенту выбрать вкуснейшую пиццу, ответить на вопросы по ингредиентам, аллергенам и времени доставки (доставляем за 35 минут).',
      commands: [
        {
          id: 'cmd-pizza-1',
          command: '/start',
          description: 'Главное меню доставки пиццы',
          replyText: '🍕 <b>Добро пожаловать в Mario Pizza!</b>\n\nНастоящая неаполитанская пицца на дровах! Доставка от 35 минут.\nЧто хотите заказать сегодня?',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: '🍕 Меню пиццы', callback_data: 'view_menu' },
              { text: '🥤 Напитки и соусы', callback_data: 'view_drinks' },
            ],
            [
              { text: '🛒 Моя корзина (0)', callback_data: 'view_cart' },
              { text: '🔥 Акции и комбо', callback_data: 'view_promos' },
            ],
            [
              { text: '📍 Адреса и доставка', callback_data: 'view_delivery_info' },
            ],
          ],
        },
        {
          id: 'cmd-pizza-2',
          command: '/menu',
          description: 'Показать каталог пиццы',
          replyText: '🍕 <b>Популярные пиццы на тонком тесте:</b>\n\n1. <b>Пепперони Фреш</b> — 690 ₽\n<i>(Томатный соус, моцарелла, пепперони, сладкий перец)</i>\n\n2. <b>Четыре Сыра</b> — 750 ₽\n<i>(Сливочный соус, моцарелла, пармезан, горгонзола, чеддер)</i>\n\n3. <b>Мясная Делюкс</b> — 890 ₽\n<i>(Бекон, ветчина, сочная говядина, томаты)</i>',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: '➕ Заказать Пепперони', callback_data: 'add_pepperoni' },
              { text: '➕ Заказать 4 Сыра', callback_data: 'add_4cheese' },
            ],
            [
              { text: '➕ Заказать Мясную', callback_data: 'add_meat' },
              { text: '🛒 Оформить заказ', callback_data: 'checkout' },
            ],
          ],
        },
        {
          id: 'cmd-pizza-3',
          command: '/contacts',
          description: 'Контакты и время работы',
          replyText: '📞 <b>Служба заботы о клиентах:</b>\n\nТелефон: +7 (900) 123-45-67\nРежим: Ежедневно с 10:00 до 23:00\nБесплатная доставка от 900 ₽.',
          keyboardType: 'none',
        },
      ],
    },
  },
  {
    id: 'support-helpdesk',
    title: 'Поддержка Клиентов & Helpdesk',
    category: 'Клиентский сервис',
    tagline: 'Автоматические ответы на частые вопросы, создание тикетов и связь с менеджером',
    description: 'Бот автоматизирует первую линию клиентской поддержки, отвечает на типовые вопросы 24/7 и при необходимости переключает на живого специалиста.',
    iconName: 'Headphones',
    config: {
      id: 'support-helpdesk',
      name: 'CareDesk Bot',
      username: 'caredesk_support_bot',
      description: 'Служба заботы о клиентах. Мгновенные ответы и решение вопросов по заказам.',
      about: 'Техническая поддержка 24/7.',
      token: '',
      isVerified: false,
      aiEnabled: true,
      aiPersona: 'Ты вежливый, заботливый сотрудник службы клиентской поддержки компании CareDesk. Отвечай спокойно, предлагай четкие шаги решения проблем и уточни номер заказа, если вопрос касается возврата или доставки.',
      commands: [
        {
          id: 'cmd-sup-1',
          command: '/start',
          description: 'Приветствие и выбор темы обращения',
          replyText: '👋 <b>Здравствуйте! Вы обратились в службу поддержки.</b>\n\nЯ помогу быстро решить ваш вопрос. Выберите категорию или напишите проблему своими словами:',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: '📦 Статус моего заказа', callback_data: 'order_status' },
              { text: '💳 Оплата и возврат средств', callback_data: 'payment_refund' },
            ],
            [
              { text: '❓ Частые вопросы (FAQ)', callback_data: 'faq_list' },
              { text: '👨‍💼 Связаться с оператором', callback_data: 'call_operator' },
            ],
          ],
        },
        {
          id: 'cmd-sup-2',
          command: '/faq',
          description: 'Часто задаваемые вопросы',
          replyText: '❓ <b>Популярные вопросы и ответы:</b>\n\n<b>В: Сколько длится доставка?</b>\nО: В среднем 1–3 рабочих дня.\n\n<b>В: Как вернуть товар?</b>\nО: Возврат возможен в течение 14 дней с момента получения.\n\n<b>В: Какие способы оплаты принимаются?</b>\nО: Банковские карты (МИР, Visa, Mastercard) и СБП.',
          keyboardType: 'inline',
          inlineButtons: [
            [{ text: '✍️ Создать заявку в поддержку', callback_data: 'create_ticket' }],
          ],
        },
        {
          id: 'cmd-sup-3',
          command: '/status',
          description: 'Проверка статуса заявки',
          replyText: '🔍 Для проверки статуса введите номер вашей заявки в формате: <code>#12345</code>',
          keyboardType: 'none',
        },
      ],
    },
  },
  {
    id: 'store-catalog',
    title: 'Каталог Товаров & E-Commerce',
    category: 'Электронная коммерция',
    tagline: 'Витрина товаров с карточками, ценами, акциями и кнопкой Быстрая Покупка',
    description: 'Готовый интернет-магазин внутри Telegram. Удобно демонстрировать товары, фильтровать по категориям и принимать заявки.',
    iconName: 'ShoppingBag',
    config: {
      id: 'store-catalog',
      name: 'TechStore Shop',
      username: 'techstore_official_bot',
      description: 'Магазин гаджетов и аксессуаров с гарантией качества.',
      about: 'Официальный магазин электроники.',
      token: '',
      isVerified: false,
      aiEnabled: true,
      aiPersona: 'Ты консультант магазина гаджетов TechStore. Ты отлично разбираешься в смартфонах, наушниках и аксессуарах. Помогай сравнивать характеристики и советовать лучшие модели под бюджет.',
      commands: [
        {
          id: 'cmd-store-1',
          command: '/start',
          description: 'Главное меню магазина',
          replyText: '🛍️ <b>Добро пожаловать в TechStore!</b>\n\nЛучшие гаджеты и оригинальная техника с официальной гарантией 1 год.\nВыберите интересующий раздел:',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: '📱 Смартфоны', callback_data: 'cat_phones' },
              { text: '🎧 Наушники и звук', callback_data: 'cat_audio' },
            ],
            [
              { text: '⌚ Смарт-часы', callback_data: 'cat_watches' },
              { text: '⚡ Спецпредложения недели', callback_data: 'cat_deals' },
            ],
            [
              { text: '🔍 Поиск по названию', callback_data: 'search_product' },
              { text: '📦 Доставка и оплата', callback_data: 'delivery_info' },
            ],
          ],
        },
        {
          id: 'cmd-store-2',
          command: '/catalog',
          description: 'Показать все категории',
          replyText: '🏷️ <b>Каталог товаров:</b>\n\n1. Флагманские смартфоны\n2. Беспроводные наушники с шумоподавлением\n3. Спортивные смарт-часы\n4. Портативные зарядные устройства MagSafe',
          keyboardType: 'inline',
          inlineButtons: [
            [{ text: '🔥 Открыть хиты продаж', callback_data: 'cat_bestsellers' }],
          ],
        },
      ],
    },
  },
  {
    id: 'quiz-trivia',
    title: 'Квиз & Викторина (Trivia Game)',
    category: 'Игры & Вовлечение',
    tagline: 'Интерактивные тесты с инлайн-кнопками, подсчетом баллов и рейтингом игроков',
    description: 'Геймифицированный бот для проведения викторин, тестов знаний среди подписчиков канала или розыгрыша призов.',
    iconName: 'Sparkles',
    config: {
      id: 'quiz-trivia',
      name: 'QuizMaster Bot',
      username: 'quiz_master_daily_bot',
      description: 'Ежедневные захватывающие викторины на эрудицию, кино, науку и IT.',
      about: 'Проверь свою эрудицию и соревнуйся с друзьями!',
      token: '',
      isVerified: false,
      aiEnabled: true,
      aiPersona: 'Ты ведущий интеллектуального шоу QuizMaster. Общайся с юмором, подбадривай игрока, давай интересные исторические или научные факты при правильных и неправильных ответах.',
      commands: [
        {
          id: 'cmd-quiz-1',
          command: '/start',
          description: 'Старт викторины',
          replyText: '🎯 <b>Добро пожаловать в QuizMaster!</b>\n\nГотовы проверить свою эрудицию? 5 быстрых вопросов на самые интересные темы.\nЗа каждый правильный ответ — 10 баллов!',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: '🚀 Начать викторину!', callback_data: 'start_quiz_round' },
            ],
            [
              { text: '🏆 Таблица лидеров', callback_data: 'view_leaderboard' },
              { text: '📜 Правила игры', callback_data: 'view_rules' },
            ],
          ],
        },
        {
          id: 'cmd-quiz-2',
          command: '/quiz',
          description: 'Случайный вопрос',
          replyText: '❓ <b>Вопрос #1:</b>\n\nВ каком году появился мессенджер Telegram?',
          keyboardType: 'inline',
          inlineButtons: [
            [
              { text: 'A) 2011', callback_data: 'answer_wrong_2011' },
              { text: 'B) 2013 (Верно!)', callback_data: 'answer_correct_2013' },
            ],
            [
              { text: 'C) 2015', callback_data: 'answer_wrong_2015' },
              { text: 'D) 2017', callback_data: 'answer_wrong_2017' },
            ],
          ],
        },
      ],
    },
  },
];
