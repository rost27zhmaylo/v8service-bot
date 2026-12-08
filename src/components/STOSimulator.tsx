import React, { useState, useEffect, useRef } from 'react';
import { STOBooking, BookingStatus, ClientProfile } from '../types/sto';
import { DEFAULT_STO_SERVICES } from '../data/stoServices';
import { STOMapModal } from './STOMapModal';
import { ClientProfileModal } from './ClientProfileModal';
import {
  Send,
  Sparkles,
  Wrench,
  CheckCheck,
  Clock,
  Car,
  Key,
  Camera,
  MapPin,
  Navigation,
  Phone,
  User,
  History,
  ShieldCheck,
  FileText,
  ExternalLink,
} from 'lucide-react';

interface STOSimulatorProps {
  onBookingCreated?: (booking: STOBooking) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  inlineKeyboard?: Array<Array<{ text: string; action: string; payload?: any }>>;
  isAi?: boolean;
}

export const STOSimulator: React.FC<STOSimulatorProps> = ({ onBookingCreated }) => {
  const [activeScreen, setActiveScreen] = useState<'client' | 'master' | 'split'>('split');
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Active client session
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>({
    id: 'client-active',
    name: 'Тарас Коваленко',
    phone: '+380934712010',
    registeredAt: Date.now() - 3600000 * 24 * 30,
    visitsCount: 2,
    totalSpent: '4 400 ₴',
    cars: [
      {
        brand: 'BMW',
        model: 'X5',
        year: '2014',
        plate: 'AA 7788 BC',
        vin: 'WBAFE81090L123456',
      },
    ],
  });

  const [clientHistory, setClientHistory] = useState<STOBooking[]>([]);

  // Load client history
  const loadHistory = async (phone: string) => {
    try {
      const res = await fetch(`/api/sto/client/${encodeURIComponent(phone)}`);
      const data = await res.json();
      if (data.client) {
        setClientProfile(data.client);
        setClientHistory(data.history || []);
      }
    } catch {}
  };

  useEffect(() => {
    loadHistory('+380934712010');
  }, []);

  // -------------------------------------------------------------
  // CLIENT BOT STATE (Ukrainian)
  // -------------------------------------------------------------
  const [clientMessages, setClientMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'c-welcome',
      sender: 'bot',
      text: `👋 <b>Вітаємо в автосервісі «V8 service»!</b>\n📍 м. Київ, вул. Волинська, 65\n📞 Телефон: <b>+380934712010</b>\n\nПрофесійне обслуговування, комп'ютерна діагностика та ремонт авто будь-якої складності.\nОберіть потрібну дію:`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inlineKeyboard: [
        [
          { text: '📅 Записатися на СТО', action: 'start_booking' },
        ],
        [
          { text: '📍 Як доїхати (Карта та маршрут)', action: 'open_map' },
          { text: '🔍 AI-Діагностика несправності', action: 'ai_diagnose_prompt' },
        ],
        [
          { text: '👤 Мій кабінет та історія авто', action: 'open_profile' },
          { text: '💰 Послуги та ціни', action: 'view_services' },
        ],
        [
          { text: '🚗 Статус ремонту авто', action: 'check_status' },
          { text: '🆘 Евакуатор та контакти', action: 'sos_contacts' },
        ],
      ],
    },
  ]);

  const [clientInput, setClientInput] = useState('');
  const [isClientTyping, setIsClientTyping] = useState(false);
  const vinFileInputRef = useRef<HTMLInputElement | null>(null);

  // Booking Wizard Step Machine
  const [bookingStep, setBookingStep] = useState<
    'idle' | 'car_brand' | 'car_model' | 'vin_choice' | 'vin_manual' | 'service_select' | 'preferred_time' | 'client_contact'
  >('idle');

  const [wizardData, setWizardData] = useState<{
    carBrand?: string;
    carModel?: string;
    vinCode?: string;
    vinPhoto?: string;
    services: string[];
    date?: string;
    timeSlot?: string;
    name?: string;
    phone?: string;
  }>({ services: [] });

  // -------------------------------------------------------------
  // MASTER BOT STATE
  // -------------------------------------------------------------
  const [masterMessages, setMasterMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'm-welcome',
      sender: 'bot',
      text: `🛠️ <b>Пульт управління Майстра «V8 service»</b>\nм. Київ, вул. Волинська, 65 | +380934712010\n\nСюди надходять усі онлайн-записи клієнтів з VIN-кодами для підтвердження та розподілу по боксах.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inlineKeyboard: [
        [
          { text: '📋 Завантаження боксів на сьогодні (/today)', action: 'master_today' },
        ],
      ],
    },
  ]);

  const [masterInput, setMasterInput] = useState('');
  const [isMasterTyping, setIsMasterTyping] = useState(false);

  const clientEndRef = useRef<HTMLDivElement>(null);
  const masterEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    clientEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [clientMessages, isClientTyping]);

  useEffect(() => {
    masterEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [masterMessages, isMasterTyping]);

  const addClientBotMessage = (
    text: string,
    inlineKeyboard?: Array<Array<{ text: string; action: string; payload?: any }>>,
    isAi?: boolean
  ) => {
    const newMsg: ChatMessage = {
      id: `c_${Date.now()}_${Math.random()}`,
      sender: 'bot',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inlineKeyboard,
      isAi,
    };
    setClientMessages((prev) => [...prev, newMsg]);
  };

  const addMasterBotMessage = (
    text: string,
    inlineKeyboard?: Array<Array<{ text: string; action: string; payload?: any }>>
  ) => {
    const newMsg: ChatMessage = {
      id: `m_${Date.now()}_${Math.random()}`,
      sender: 'bot',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inlineKeyboard,
    };
    setMasterMessages((prev) => [...prev, newMsg]);
  };

  // Push lead to master bot with VIN details
  const pushLeadToMasterBot = (b: STOBooking) => {
    setIsMasterTyping(true);
    setTimeout(() => {
      setIsMasterTyping(false);
      addMasterBotMessage(
        `🚨 <b>НОВА ЗАЯВКА НА СТО! [${b.bookingNumber}]</b>\n\n` +
        `👤 <b>Клієнт:</b> ${b.clientName} (<code>${b.clientPhone}</code>)\n` +
        `🚗 <b>Авто:</b> ${b.carBrand} ${b.carModel}\n` +
        `🔑 <b>VIN:</b> <code>${b.vinCode || 'Фото техпаспорта (прикріплено)'}</code>\n` +
        `🔧 <b>Послуги:</b> ${b.selectedServices.join(', ')}\n` +
        `📅 <b>Бажаний час:</b> ${b.preferredDate}, ${b.preferredTimeSlot}\n\n` +
        `Оберіть дію:`,
        [
          [
            { text: '✅ Підтвердити запис', action: 'master_confirm', payload: b.id },
            { text: '🕒 Змінити час', action: 'master_reschedule', payload: b.id },
          ],
          [
            { text: '🔧 В роботу (Бокс 1)', action: 'master_progress', payload: b.id },
            { text: '❌ Відхилити', action: 'master_cancel', payload: b.id },
          ],
        ]
      );
    }, 600);
  };

  const handleClientSend = async (textToSend?: string) => {
    const text = (textToSend || clientInput).trim();
    if (!text) return;

    setClientMessages((prev) => [
      ...prev,
      {
        id: `u_${Date.now()}`,
        sender: 'user',
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setClientInput('');
    setIsClientTyping(true);

    // Check command shortcuts
    if (text === '/' || text.toLowerCase() === '/map' || text.toLowerCase() === '/карта' || text.toLowerCase() === '/маршрут') {
      setIsClientTyping(false);
      setIsMapOpen(true);
      addClientBotMessage(
        `📍 <b>Маршрут до V8 service (Київ, вул. Волинська, 65):</b>\n\n` +
        `Натисніть кнопку нижче, щоб відкрити покрокову навігацію в Google Maps від вашого поточного місця:`,
        [
          [{ text: '🗺️ Відкрити навігатор Google Maps', action: 'open_map' }],
          [{ text: '📞 Зателефонувати: +380934712010', action: 'sos_contacts' }],
        ]
      );
      return;
    }

    if (text.toLowerCase() === '/start') {
      setIsClientTyping(false);
      setBookingStep('idle');
      addClientBotMessage(`👋 <b>Головне меню V8 service (вул. Волинська, 65):</b>`, [
        [{ text: '📅 Записатися на СТО', action: 'start_booking' }],
        [
          { text: '📍 Як доїхати (Карта та маршрут)', action: 'open_map' },
          { text: '🔍 AI-Діагностика несправності', action: 'ai_diagnose_prompt' },
        ],
        [
          { text: '👤 Мій кабінет та історія авто', action: 'open_profile' },
          { text: '💰 Послуги та ціни', action: 'view_services' },
        ],
        [
          { text: '🚗 Статус ремонту авто', action: 'check_status' },
          { text: '🆘 Евакуатор та контакти', action: 'sos_contacts' },
        ],
      ]);
      return;
    }

    // Step machine handlers
    if (bookingStep === 'car_brand') {
      setWizardData((prev) => ({ ...prev, carBrand: text }));
      setBookingStep('car_model');
      setTimeout(() => {
        setIsClientTyping(false);
        addClientBotMessage(`Марка <b>${text}</b>. Вкажіть модель авто (наприклад, <i>X5, A6, Camry, Passat</i>):`);
      }, 500);
      return;
    }

    if (bookingStep === 'car_model') {
      setWizardData((prev) => ({ ...prev, carModel: text }));
      setBookingStep('vin_choice');
      setTimeout(() => {
        setIsClientTyping(false);
        addClientBotMessage(
          `Прийнято: <b>${wizardData.carBrand} ${text}</b>.\n\n` +
          `🔑 <b>Вкажіть VIN-код автомобіля</b> (для точного підбору запчастин та збереження в історію):`,
          [
            [
              { text: '✍️ Ввести VIN вручну (17 знаків)', action: 'choose_vin_manual' },
              { text: '📷 Надіслати фото техпаспорта', action: 'choose_vin_photo' },
            ],
            [
              { text: '⏩ Пропустити (вказати на СТО)', action: 'skip_vin' },
            ],
          ]
        );
      }, 500);
      return;
    }

    if (bookingStep === 'vin_manual') {
      const vin = text.toUpperCase().replace(/\s+/g, '');
      setWizardData((prev) => ({ ...prev, vinCode: vin }));
      setBookingStep('service_select');
      setTimeout(() => {
        setIsClientTyping(false);
        addClientBotMessage(
          `✅ VIN-код збережено: <code>${vin}</code>\n\nОберіть потрібні послуги на СТО V8 service:`,
          [
            [
              { text: '🛢️ ТО та заміна мастила', action: 'wizard_pick_service', payload: 'Заміна мастила та фільтрів (ТО)' },
              { text: '⚡ Ремонт двигуна V6 / V8', action: 'wizard_pick_service', payload: 'Діагностика двигуна V6/V8' },
            ],
            [
              { text: '🛑 Гальмівна система', action: 'wizard_pick_service', payload: 'Заміна гальмівних колодок' },
              { text: '🔧 Діагностика ходової', action: 'wizard_pick_service', payload: 'Діагностика ходової частини' },
            ],
            [
              { text: '💻 Комп\'ютерна діагностика', action: 'wizard_pick_service', payload: 'Комп\'ютерна діагностика OBD2' },
              { text: '❄️ Заправка кондиціонера', action: 'wizard_pick_service', payload: 'Заправка автокондиціонера' },
            ],
          ]
        );
      }, 500);
      return;
    }

    if (bookingStep === 'client_contact') {
      const parts = text.split(' ');
      const name = parts[0] || clientProfile?.name || 'Клієнт';
      const phone = parts.slice(1).join(' ') || text || clientProfile?.phone || '+380934712010';

      const finalBookingData = {
        clientName: name,
        clientPhone: phone,
        carBrand: wizardData.carBrand || 'Автомобіль',
        carModel: wizardData.carModel || '',
        vinCode: wizardData.vinCode || '',
        vinPhoto: wizardData.vinPhoto || '',
        selectedServices: wizardData.services.length ? wizardData.services : ['Комплексна діагностика'],
        preferredDate: wizardData.date || 'Сьогодні',
        preferredTimeSlot: wizardData.timeSlot || '11:00 - 13:00',
      };

      setBookingStep('idle');

      try {
        const res = await fetch('/api/sto/book', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalBookingData),
        });
        const data = await res.json();

        setIsClientTyping(false);
        if (data.ok && data.booking) {
          const b: STOBooking = data.booking;
          if (onBookingCreated) onBookingCreated(b);

          // Sync client profile (including newly added car) & history
          if (data.client) {
            setClientProfile(data.client);
          }
          setClientHistory((prev) => [b, ...prev]);

          addClientBotMessage(
            `🎉 <b>Заявку [${b.bookingNumber}] успішно надіслано майстру V8 service!</b>\n\n` +
            `🚗 <b>Авто:</b> ${b.carBrand} ${b.carModel}\n` +
            (b.vinCode ? `🔑 <b>VIN:</b> <code>${b.vinCode}</code>\n` : '') +
            `🔧 <b>Послуги:</b> ${b.selectedServices.join(', ')}\n` +
            `📅 <b>Час:</b> ${b.preferredDate}, ${b.preferredTimeSlot}\n` +
            `📍 <b>Адреса СТО:</b> м. Київ, вул. Волинська, 65\n\n` +
            `Майстер підтвердить запис протягом 5 хвилин. Сповіщення надійде сюди!`,
            [
              [{ text: '📍 Маршрут на карті до СТО', action: 'open_map' }],
              [{ text: '👤 Моя історія обслуговування', action: 'open_profile' }],
              [{ text: '🔍 Статус замовлення', action: 'check_status' }],
            ]
          );

          // PUSH TO MASTER BOT
          pushLeadToMasterBot(b);
        } else {
          addClientBotMessage('Сталася помилка при створенні заявки. Спробуйте ще раз.');
        }
      } catch {
        setIsClientTyping(false);
        addClientBotMessage('Помилка з\'єднання з сервером СТО.');
      }
      return;
    }

    // AI Mechanic Conversation (Ukrainian context)
    try {
      const res = await fetch('/api/sto/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms: text,
          carBrand: wizardData.carBrand,
          carModel: wizardData.carModel,
        }),
      });
      const data = await res.json();
      setIsClientTyping(false);
      addClientBotMessage(data.diagnosis || 'Рекомендуємо заїхати на огляд ходової у V8 service.', [
        [{ text: '📅 Записатися на діагностику', action: 'start_booking' }],
        [{ text: '📍 Як доїхати (Карта)', action: 'open_map' }],
      ], true);
    } catch {
      setIsClientTyping(false);
      addClientBotMessage('Для запису на діагностику або ремонт натисніть кнопку нижче:', [
        [{ text: '📅 Записатися на СТО', action: 'start_booking' }],
      ]);
    }
  };

  // Client button clicks
  const handleClientAction = async (action: string, payload?: any) => {
    if (action === 'open_map') {
      setIsMapOpen(true);
      return;
    }

    if (action === 'open_profile') {
      setIsProfileOpen(true);
      return;
    }

    if (action === 'start_booking') {
      if (clientProfile && clientProfile.cars && clientProfile.cars.length > 0) {
        const savedCarButtons: { text: string; action: string; payload?: any }[][] = clientProfile.cars.map((car) => {
          const label = [car.brand, car.model].filter(Boolean).join(' ');
          const plate = car.plate && car.plate !== '—' ? ` (${car.plate})` : '';
          return [{ text: `🚗 Залишити: ${label}${plate}`, action: 'pick_saved_car', payload: car }];
        });
        savedCarButtons.push([{ text: '➕ Додати інше авто', action: 'start_booking_new_car' }]);

        addClientBotMessage(
          `📅 <b>Запис на СТО «V8 service»</b>\n\n` +
          `У вашому гаражі вже збережено авто (${clientProfile.cars.length}). Залишити попереднє авто для цього запису чи додати інше?`,
          savedCarButtons
        );
        return;
      }

      setBookingStep('car_brand');
      setWizardData({ services: [] });
      addClientBotMessage(
        `🚗 <b>Крок 1 із 5: Марка автомобіля</b>\n\nОберіть марку або введіть повідомленням:`,
        [
          [
            { text: 'BMW', action: 'pick_brand', payload: 'BMW' },
            { text: 'Mercedes-Benz', action: 'pick_brand', payload: 'Mercedes-Benz' },
            { text: 'Audi', action: 'pick_brand', payload: 'Audi' },
          ],
          [
            { text: 'Volkswagen', action: 'pick_brand', payload: 'Volkswagen' },
            { text: 'Toyota', action: 'pick_brand', payload: 'Toyota' },
            { text: 'Porsche', action: 'pick_brand', payload: 'Porsche' },
          ],
        ]
      );
      return;
    }

    if (action === 'start_booking_new_car') {
      setBookingStep('car_brand');
      setWizardData({ services: [] });
      addClientBotMessage(
        `➕ <b>Додавання нового авто</b>\n\n🚗 <b>Крок 1 із 5: Марка автомобіля</b>\nОберіть марку або введіть повідомленням:`,
        [
          [
            { text: 'BMW', action: 'pick_brand', payload: 'BMW' },
            { text: 'Mercedes-Benz', action: 'pick_brand', payload: 'Mercedes-Benz' },
            { text: 'Audi', action: 'pick_brand', payload: 'Audi' },
          ],
          [
            { text: 'Volkswagen', action: 'pick_brand', payload: 'Volkswagen' },
            { text: 'Toyota', action: 'pick_brand', payload: 'Toyota' },
            { text: 'Porsche', action: 'pick_brand', payload: 'Porsche' },
          ],
        ]
      );
      return;
    }

    if (action === 'pick_saved_car' && payload) {
      const chosen = payload;
      setWizardData({
        carBrand: chosen.brand,
        carModel: chosen.model || '',
        vinCode: chosen.vin || '',
        services: [],
      });
      setBookingStep('service_select');
      addClientBotMessage(
        `✅ Обрано збережене авто: <b>${chosen.brand} ${chosen.model || ''}</b>` +
        (chosen.vin ? `\n🔑 VIN: <code>${chosen.vin}</code>` : '') +
        `\n\nОберіть необхідні роботи на СТО V8 service:`,
        [
          [
            { text: '🛢️ ТО та заміна мастила', action: 'wizard_pick_service', payload: 'Заміна мастила та фільтрів (ТО)' },
            { text: '⚡ Ремонт двигуна V6 / V8', action: 'wizard_pick_service', payload: 'Діагностика двигуна V6/V8' },
          ],
          [
            { text: '🛑 Гальмівна система', action: 'wizard_pick_service', payload: 'Заміна гальмівних колодок' },
            { text: '🔧 Діагностика ходової', action: 'wizard_pick_service', payload: 'Діагностика ходової частини' },
          ],
        ]
      );
      return;
    }

    if (action === 'pick_brand') {
      const brand = payload as string;
      setWizardData((prev) => ({ ...prev, carBrand: brand }));
      setBookingStep('car_model');
      addClientBotMessage(`Обрана марка: <b>${brand}</b>.\nТепер вкажіть модель авто (наприклад: <i>X5, E-Class, A6, Camry, Touareg</i>):`);
      return;
    }

    if (action === 'choose_vin_manual') {
      setBookingStep('vin_manual');
      addClientBotMessage(
        `✍️ <b>Введіть 17-значний VIN-код авто</b> (вказаний у техпаспорті):\nНаприклад: <code>WBAFE81090L123456</code>`
      );
      return;
    }

    if (action === 'choose_vin_photo') {
      if (vinFileInputRef.current) {
        vinFileInputRef.current.value = '';
        vinFileInputRef.current.click();
      }
      return;
    }

    if (action === 'skip_vin') {
      setBookingStep('service_select');
      addClientBotMessage(
        `Оберіть необхідні роботи на СТО V8 service:`,
        [
          [
            { text: '🛢️ ТО та заміна мастила', action: 'wizard_pick_service', payload: 'Заміна мастила та фільтрів (ТО)' },
            { text: '⚡ Ремонт двигуна V6 / V8', action: 'wizard_pick_service', payload: 'Діагностика двигуна V6/V8' },
          ],
          [
            { text: '🛑 Гальмівна система', action: 'wizard_pick_service', payload: 'Заміна гальмівних колодок' },
            { text: '🔧 Діагностика ходової', action: 'wizard_pick_service', payload: 'Діагностика ходової частини' },
          ],
        ]
      );
      return;
    }

    if (action === 'wizard_pick_service') {
      const svc = payload as string;
      setWizardData((prev) => ({
        ...prev,
        services: [...prev.services, svc],
      }));
      setBookingStep('preferred_time');
      addClientBotMessage(
        `✅ Додано послугу: <b>${svc}</b>\n\n📅 <b>Крок 4 із 5: Оберіть зручний час візиту:</b>`,
        [
          [
            { text: 'Сьогодні (14:00 - 16:00)', action: 'pick_time', payload: { date: 'Сьогодні', time: '14:00 - 16:00' } },
            { text: 'Завтра ранок (09:30 - 11:30)', action: 'pick_time', payload: { date: 'Завтра', time: '09:30 - 11:30' } },
          ],
          [
            { text: 'Завтра день (13:00 - 15:00)', action: 'pick_time', payload: { date: 'Завтра', time: '13:00 - 15:00' } },
            { text: 'Субота (11:00 - 13:00)', action: 'pick_time', payload: { date: 'Субота', time: '11:00 - 13:00' } },
          ],
        ]
      );
      return;
    }

    if (action === 'pick_time') {
      const { date, time } = payload;
      setWizardData((prev) => ({ ...prev, date, timeSlot: time }));
      setBookingStep('client_contact');
      addClientBotMessage(
        `📅 Час: <b>${date}, ${time}</b>.\n\n` +
        `👤 <b>Крок 5 із 5: Контактні дані</b>\n` +
        `Напишіть ваше <b>Ім'я та телефон</b> (або просто натисніть відправити):`,
        [
          [
            { text: `Підтвердити: ${clientProfile?.name || 'Тарас'} (${clientProfile?.phone || '+380934712010'})`, action: 'confirm_profile_contact' },
          ],
        ]
      );
      return;
    }

    if (action === 'confirm_profile_contact') {
      handleClientSend(`${clientProfile?.name || 'Тарас Коваленко'} ${clientProfile?.phone || '+380934712010'}`);
      return;
    }

    if (action === 'ai_diagnose_prompt') {
      addClientBotMessage(
        `🧠 <b>AI-Діагност СТО V8 service:</b>\n\nОпишіть несправність своїми словами українською мовою. Наприклад:\n• <i>«При розгоні від 80 км/год вібрує кермо»</i>\n• <i>«Горить Check Engine і свистить ремінь на холодну»</i>\n• <i>«Стук у передній підвісці на бруківці»</i>\n\nМайстер-інтелект V8 зорієнтує у причині та безпеці руху!`
      );
      return;
    }

    if (action === 'view_services') {
      const list = DEFAULT_STO_SERVICES.map(
        (s, i) => `${i + 1}. ${s.icon} <b>${s.name}</b> — <i>${s.priceEstimate}</i>`
      ).join('\n');
      addClientBotMessage(
        `💰 <b>Прайс-лист на основні послуги V8 service:</b>\n\n${list}\n\n📍 Київ, вул. Волинська, 65 | тел: +380934712010`,
        [
          [{ text: '📅 Записатися онлайн', action: 'start_booking' }],
          [{ text: '📍 Карта та маршрут', action: 'open_map' }],
        ]
      );
      return;
    }

    if (action === 'check_status') {
      try {
        const res = await fetch('/api/sto/bookings');
        const data = await res.json();
        if (data.bookings && data.bookings.length > 0) {
          const latest: STOBooking = data.bookings[0];
          const statusLabels: Record<BookingStatus, string> = {
            new: '🟡 Очікує підтвердження майстром',
            confirmed: '🟢 Запис підтверджено',
            in_progress: '🔧 Авто на підйомнику в боксі (в роботі)',
            waiting_parts: '📦 Очікування доставки запчастин',
            ready: '🎉 Автомобіль готовий до видачі!',
            completed: '✅ Замовлення завершено та видано',
            cancelled: '❌ Запис скасовано',
          };
          addClientBotMessage(
            `🔍 <b>Поточний статус вашого авто: [${latest.bookingNumber}]</b>\n\n` +
            `🚗 <b>Авто:</b> ${latest.carBrand} ${latest.carModel}\n` +
            `📍 <b>Статус:</b> ${statusLabels[latest.status]}\n` +
            `🏢 <b>Бокс:</b> ${latest.assignedBox || 'Приймальна зона'}\n` +
            (latest.masterNotes ? `📝 <b>Коментар майстра:</b> ${latest.masterNotes}\n` : ''),
            [
              [{ text: '🔄 Оновити статус', action: 'check_status' }],
              [{ text: '📍 Карта та адреса СТО', action: 'open_map' }],
            ]
          );
        } else {
          addClientBotMessage('У вас поки немає активних замовлень на ремонт. Запишіться нижче:', [
            [{ text: '📅 Записатися на СТО', action: 'start_booking' }],
          ]);
        }
      } catch {
        addClientBotMessage('Не вдалося завантажити статус.');
      }
      return;
    }

    if (action === 'sos_contacts') {
      addClientBotMessage(
        `🆘 <b>Екстрена допомога та контакти V8 service:</b>\n\n` +
        `📍 <b>Адреса:</b> м. Київ, вул. Волинська, 65\n` +
        `📞 <b>Телефон майстра:</b> <a href="tel:+380934712010">+380934712010</a>\n` +
        `💬 <b>Telegram майстра:</b> <a href="https://t.me/V8_Service" target="_blank" rel="noreferrer">@V8_Service</a>\n` +
        `🚨 <b>Евакуатор V8:</b> подача по Києву до 30 хв (знижка 20% при ремонті у нас)\n` +
        `🕒 <b>Графік роботи:</b> Пн-Сб з 09:00 до 20:00`,
        [
          [{ text: '📍 Відкрити маршрут на карті', action: 'open_map' }],
          [{ text: '📅 Записатися планово', action: 'start_booking' }],
        ]
      );
      return;
    }
  };

  // Master Actions
  const handleMasterAction = async (action: string, bookingId?: string) => {
    if (action === 'master_today') {
      try {
        const res = await fetch('/api/sto/bookings');
        const data = await res.json();
        const active = (data.bookings as STOBooking[]).filter((b) => b.status !== 'completed' && b.status !== 'cancelled');
        const list = active.map(
          (b, i) => `${i + 1}. [${b.bookingNumber}] <b>${b.carBrand} ${b.carModel}</b> — ${b.preferredTimeSlot} (${b.status})`
        ).join('\n');

        addMasterBotMessage(
          `📅 <b>Завантаження боксів V8 service на сьогодні (${active.length} авто):</b>\n\n${list || 'Вільних місць багато, активних машин немає.'}`,
          [[{ text: '🔄 Оновити список', action: 'master_today' }]]
        );
      } catch {
        addMasterBotMessage('Помилка завантаження.');
      }
      return;
    }

    if (!bookingId) return;

    let apiAction = '';
    let notes = '';

    if (action === 'master_confirm') {
      apiAction = 'confirm';
      notes = 'Запис підтверджено майстром-приймальником.';
    } else if (action === 'master_progress') {
      apiAction = 'progress';
      notes = 'Авто заїхало на підйомник у Бокс #1.';
    } else if (action === 'master_ready') {
      apiAction = 'ready';
      notes = 'Всі роботи завершено. Авто готове до видачі.';
    } else if (action === 'master_cancel') {
      apiAction = 'cancel';
      notes = 'Скасовано майстром (немає вільного підйомника).';
    } else if (action === 'master_reschedule') {
      apiAction = 'reschedule';
      notes = 'Запропоновано перенести на 1 годину пізніше.';
    }

    try {
      const res = await fetch('/api/sto/master/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId,
          action: apiAction,
          notes,
          assignedBox: 'Бокс #1 (Підйомник V8)',
        }),
      });
      const data = await res.json();

      if (data.ok && data.booking) {
        const b: STOBooking = data.booking;
        addMasterBotMessage(
          `✅ <b>Дію виконано для [${b.bookingNumber}]!</b>\n` +
          `Статус: <b>${b.status}</b>\n` +
          `Клієнту ${b.clientName} (${b.clientPhone}) надіслано автоматичне сповіщення в Telegram.`,
          b.status === 'in_progress' ? [
            [{ text: '🎉 Завершити та сповістити про готовність', action: 'master_ready', payload: b.id }]
          ] : undefined
        );

        // SYNC TO CLIENT BOT!
        if (data.clientNotification) {
          setIsClientTyping(true);
          setTimeout(() => {
            setIsClientTyping(false);
            addClientBotMessage(data.clientNotification);
          }, 800);
        }
      }
    } catch (e: any) {
      addMasterBotMessage(`Помилка: ${e.message}`);
    }
  };

  const handleMasterSend = (textToSend?: string) => {
    const text = (textToSend || masterInput).trim();
    if (!text) return;

    setMasterMessages((prev) => [
      ...prev,
      {
        id: `mu_${Date.now()}`,
        sender: 'user',
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setMasterInput('');

    if (text === '/today' || text.toLowerCase().includes('сьогодні')) {
      handleMasterAction('master_today');
    } else {
      setTimeout(() => {
        addMasterBotMessage(`Команда прийнята. Для перегляду завантаження боксів напишіть <code>/today</code>.`);
      }, 400);
    }
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Top Bar with Mode, Map, and Profile Shortcuts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-900 border border-slate-800 rounded-2xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-300">Режим:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setActiveScreen('split')}
              className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
                activeScreen === 'split' ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Два боти (Split)
            </button>
            <button
              onClick={() => setActiveScreen('client')}
              className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
                activeScreen === 'client' ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Клієнтський бот V8
            </button>
            <button
              onClick={() => setActiveScreen('master')}
              className={`px-3 py-1.5 rounded-lg transition-colors font-medium ${
                activeScreen === 'master' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Майстер-бот (Пульт СТО)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Direct Map Button */}
          <button
            onClick={() => setIsMapOpen(true)}
            className="px-3 py-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Карта та Маршрут (Волинська 65)</span>
          </button>

          {/* Client Profile / Garage Button */}
          <button
            onClick={() => setIsProfileOpen(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <User className="w-3.5 h-3.5 text-sky-400" />
            <span>Мій кабінет & VIN</span>
          </button>
        </div>
      </div>

      {/* Dual Simulator Frame */}
      <div className={`grid gap-6 ${activeScreen === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 max-w-[480px] mx-auto'}`}>
        {/* CLIENT BOT */}
        {(activeScreen === 'split' || activeScreen === 'client') && (
          <div className="flex flex-col h-[740px] rounded-[32px] overflow-hidden border border-slate-800 bg-[#0e1621] text-white shadow-2xl relative">
            {/* Header */}
            <div className="px-4 py-3 bg-[#17212b] border-b border-[#0e1621] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-sky-500 to-blue-600 flex items-center justify-center font-bold text-white shadow-sm">
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm">СТО «V8 service»</span>
                    <span className="w-3.5 h-3.5 bg-sky-400 text-white rounded-full flex items-center justify-center text-[9px] font-bold">✓</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {isClientTyping ? 'друкує...' : 'вул. Волинська, 65 | Київ'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setIsMapOpen(true)}
                className="p-1.5 text-sky-400 hover:bg-sky-500/10 rounded-lg flex items-center gap-1 text-[11px] font-semibold"
                title="Відкрити карту"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Карта</span>
              </button>
            </div>

            {/* Messages Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 tg-pattern-bg">
              {clientMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm text-sm break-words relative ${
                      msg.sender === 'user'
                        ? 'bg-[#2b5278] text-white rounded-br-xs'
                        : 'bg-[#182533] text-white rounded-bl-xs'
                    }`}
                  >
                    {msg.isAi && (
                      <div className="flex items-center gap-1 text-[11px] text-amber-300 font-medium mb-1">
                        <Sparkles className="w-3 h-3" />
                        <span>AI-Діагност (Gemini)</span>
                      </div>
                    )}

                    <div
                      className="leading-relaxed whitespace-pre-wrap select-text text-[13px]"
                      dangerouslySetInnerHTML={{ __html: msg.text }}
                    />

                    <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-400 tabular-nums">
                      <span>{msg.timestamp}</span>
                      {msg.sender === 'user' && <CheckCheck className="w-3 h-3 text-sky-300" />}
                    </div>
                  </div>

                  {/* Inline Buttons */}
                  {msg.inlineKeyboard && msg.inlineKeyboard.length > 0 && (
                    <div className="w-[88%] mt-1.5 flex flex-col gap-1">
                      {msg.inlineKeyboard.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-flow-col gap-1 auto-cols-fr">
                          {row.map((btn, bIdx) => (
                            <button
                              key={bIdx}
                              onClick={() => handleClientAction(btn.action, btn.payload)}
                              className="py-2 px-2.5 rounded-lg text-xs font-medium text-center truncate bg-[#243447]/90 text-sky-300 hover:bg-[#2e4259] active:scale-[0.98] transition-all border border-slate-700/50"
                            >
                              {btn.text}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {isClientTyping && (
                <div className="flex items-start">
                  <div className="px-3 py-2 rounded-2xl bg-[#182533] flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-2 h-2 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-2 h-2 rounded-full bg-sky-400 animate-bounce" />
                  </div>
                </div>
              )}
              <div ref={clientEndRef} />
            </div>

            {/* Hidden VIN Photo Upload Input */}
            <input
              ref={vinFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = async () => {
                  const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                  if (!dataUrl) return;
                  setClientMessages((prev) => [
                    ...prev,
                    {
                      id: `u_photo_${Date.now()}`,
                      sender: 'user',
                      text: `📸 [Фото: ${file.name}]`,
                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                  ]);
                  setIsClientTyping(true);
                  try {
                    const res = await fetch('/api/sto/vin-scan', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        imageBase64: dataUrl,
                        mimeType: file.type || 'image/jpeg',
                        carBrand: wizardData.carBrand,
                      }),
                    });
                    const data = await res.json();
                    setIsClientTyping(false);
                    if (data.ok && data.vin) {
                      setWizardData((prev) => ({
                        ...prev,
                        carBrand: prev.carBrand || data.brand || 'Автомобіль',
                        carModel: prev.carModel || data.model || '',
                        vinCode: data.vin,
                        vinPhoto: file.name,
                      }));
                      setBookingStep('service_select');
                      addClientBotMessage(
                        `📷 <b>Фото техпаспорта розпізнано!</b>\n` +
                        `✨ VIN-код: <code>${data.vin}</code>` +
                        (data.brand ? `\n🚘 Авто: ${data.brand} ${data.model || ''}` : '') +
                        `\n\nОберіть необхідні роботи на V8 service:`,
                        [
                          [
                            { text: '🛢️ ТО та заміна мастила', action: 'wizard_pick_service', payload: 'Заміна мастила та фільтрів (ТО)' },
                            { text: '⚡ Ремонт двигуна V6 / V8', action: 'wizard_pick_service', payload: 'Діагностика двигуна V6/V8' },
                          ],
                          [
                            { text: '🛑 Гальмівна система', action: 'wizard_pick_service', payload: 'Заміна гальмівних колодок' },
                            { text: '🔧 Діагностика ходової', action: 'wizard_pick_service', payload: 'Діагностика ходової частини' },
                          ],
                        ]
                      );
                    } else {
                      addClientBotMessage(
                        `⚠️ <b>Не вдалося зчитати VIN-код із фото.</b>\n` +
                        `${data.message || 'Спробуйте чіткіше фото техпаспорта (рядок E) або введіть VIN вручну.'}`,
                        [
                          [{ text: '📸 Спробувати інше фото', action: 'choose_vin_photo' }],
                          [{ text: '✍️ Ввести VIN вручну', action: 'choose_vin_manual' }],
                        ]
                      );
                    }
                  } catch {
                    setIsClientTyping(false);
                    addClientBotMessage('Помилка розпізнавання фото. Спробуйте ввести VIN вручну або повторіть спробу.');
                  }
                };
                reader.readAsDataURL(file);
              }}
            />

            {/* Input Bar */}
            <div className="p-2.5 bg-[#17212b] border-t border-[#0e1621] flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (vinFileInputRef.current) {
                    vinFileInputRef.current.value = '';
                    vinFileInputRef.current.click();
                  }
                }}
                title="Завантажити фото техпаспорта / VIN"
                className="p-2 rounded-xl bg-slate-800 text-sky-400 hover:bg-slate-700 transition-colors shrink-0"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={clientInput}
                onChange={(e) => setClientInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleClientSend();
                }}
                placeholder={
                  bookingStep === 'car_brand'
                    ? 'Введіть марку авто...'
                    : bookingStep === 'car_model'
                    ? 'Введіть модель авто...'
                    : bookingStep === 'vin_manual'
                    ? 'Введіть 17 знаків VIN-коду...'
                    : bookingStep === 'client_contact'
                    ? 'Ім\'я та телефон через пробіл...'
                    : 'Опишіть проблему або введіть /map...'
                }
                className="flex-1 bg-slate-900 text-white text-xs px-3 py-2 rounded-xl border border-slate-800 focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={() => handleClientSend()}
                disabled={!clientInput.trim()}
                className="p-2 rounded-xl bg-sky-500 text-white hover:bg-sky-400 disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* MASTER BOT */}
        {(activeScreen === 'split' || activeScreen === 'master') && (
          <div className="flex flex-col h-[740px] rounded-[32px] overflow-hidden border border-slate-800 bg-[#0e1621] text-white shadow-2xl relative">
            {/* Header */}
            <div className="px-4 py-3 bg-[#1d1f2b] border-b border-[#0e1621] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center font-bold text-white shadow-sm">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm">Майстер-Пульт V8</span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded font-mono font-semibold">ADMIN</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {isMasterTyping ? 'оновлення...' : 'прийом замовлень із VIN'}
                  </span>
                </div>
              </div>

              <div className="text-[11px] bg-indigo-500/10 text-indigo-400 px-2 py-1 rounded-md border border-indigo-500/20">
                Пульт Майстра
              </div>
            </div>

            {/* Messages Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 tg-pattern-bg">
              {masterMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 shadow-sm text-sm break-words relative ${
                      msg.sender === 'user'
                        ? 'bg-[#3b3a60] text-white rounded-br-xs'
                        : 'bg-[#1e2030] text-white rounded-bl-xs border border-indigo-900/40'
                    }`}
                  >
                    <div
                      className="leading-relaxed whitespace-pre-wrap select-text text-[13px]"
                      dangerouslySetInnerHTML={{ __html: msg.text }}
                    />

                    <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-400 tabular-nums">
                      <span>{msg.timestamp}</span>
                      {msg.sender === 'user' && <CheckCheck className="w-3 h-3 text-indigo-300" />}
                    </div>
                  </div>

                  {/* Master Action Buttons */}
                  {msg.inlineKeyboard && msg.inlineKeyboard.length > 0 && (
                    <div className="w-[90%] mt-1.5 flex flex-col gap-1">
                      {msg.inlineKeyboard.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-flow-col gap-1 auto-cols-fr">
                          {row.map((btn, bIdx) => (
                            <button
                              key={bIdx}
                              onClick={() => handleMasterAction(btn.action, btn.payload)}
                              className="py-2 px-2 rounded-lg text-[11px] font-semibold text-center truncate bg-[#2a2c42] text-amber-200 hover:bg-[#343752] active:scale-[0.98] transition-all border border-indigo-800/40"
                            >
                              {btn.text}
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {isMasterTyping && (
                <div className="flex items-start">
                  <div className="px-3 py-2 rounded-2xl bg-[#1e2030] flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" />
                  </div>
                </div>
              )}
              <div ref={masterEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-2.5 bg-[#1d1f2b] border-t border-[#0e1621] flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={masterInput}
                onChange={(e) => setMasterInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleMasterSend();
                }}
                placeholder="Команда майстра (/today)..."
                className="flex-1 bg-slate-900 text-white text-xs px-3 py-2 rounded-xl border border-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={() => handleMasterSend()}
                disabled={!masterInput.trim()}
                className="p-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* STO Address & Hot Contact Banner */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-white text-sm">
              СТО «V8 service» — м. Київ, вул. Волинська, 65
            </div>
            <div className="text-slate-400 mt-0.5">
              Бокси 1-6 | Пн-Сб: 09:00 - 20:00 | Тел:{' '}
              <a href="tel:+380934712010" className="text-emerald-400 font-bold hover:underline">
                +380934712010
              </a>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsMapOpen(true)}
            className="px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-white rounded-xl font-bold transition-colors shadow-sm shadow-sky-500/20 flex items-center gap-1.5"
          >
            <Navigation className="w-4 h-4" />
            <span>Побудувати маршрут до нас</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <STOMapModal isOpen={isMapOpen} onClose={() => setIsMapOpen(false)} />
      <ClientProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        client={clientProfile}
        history={clientHistory}
        onLoginPhone={loadHistory}
      />
    </div>
  );
};
