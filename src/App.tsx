import React, { useState } from 'react';
import { Header } from './components/Header';
import { STOSimulator } from './components/STOSimulator';
import { STODashboard } from './components/STODashboard';
import { STOClientsCRM } from './components/STOClientsCRM';
import { STOMaintenanceReminders } from './components/STOMaintenanceReminders';
import { STOServicesManager } from './components/STOServicesManager';
import { RealBotIntegration } from './components/RealBotIntegration';
import { CodeExportModal } from './components/CodeExportModal';
import { HostingGuide } from './components/HostingGuide';
import { STOMapModal } from './components/STOMapModal';
import { BotConfig } from './types/bot';
import {
  Car,
  ShieldCheck,
  MapPin,
  Navigation,
  Phone,
  Server,
  Clock,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<
    'simulator' | 'dashboard' | 'clients' | 'maintenance' | 'services' | 'connect' | 'export' | 'hosting'
  >('simulator');

  const [isMapOpen, setIsMapOpen] = useState(false);

  const [bot, setBot] = useState<BotConfig>({
    id: 'v8-service-bot',
    name: 'V8 Service Bot',
    username: 'V8ServiceReminderBot',
    description: 'Офіційний Telegram-бот автосервісу V8 service (Київ, вул. Волинська, 65). Запис на СТО, VIN-код, розрахунок ТО, маршрут на карті та пульт майстра.',
    about: 'Автосервіс повного циклу у Києві. Тел: +380934712010.',
    token: '7973274582:AAEdpS7tjNeQEMXoymVBp2I0rp3ggsgG7jM',
    isVerified: true,
    aiEnabled: true,
    aiPersona: 'Ти майстер-приймальник київського СТО V8 service. Спілкуйся виключно українською мовою. Допомагай клієнтам записатися на ремонт, дізнатися ціни та маршрут до нашого автосервісу на вул. Волинська, 65.',
    commands: [],
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header with Top Bar Contract */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        botName={bot.name}
        isVerified={bot.isVerified}
        onOpenMap={() => setIsMapOpen(true)}
      />

      {/* Subheader Banner */}
      <section className="border-b border-slate-800/80 bg-slate-950/60 px-6 py-3">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-500/20 border border-sky-500/30 flex items-center justify-center text-sky-400 font-bold shrink-0 font-mono text-sm">
              V8
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-white tracking-tight">
                  СТО «V8 service»
                </h1>
                <span className="text-xs font-mono text-sky-400">
                  @{bot.username}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Київ · Волинська 65</span>
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-sky-400" />
                  <span>вул. Волинська, 65</span>
                </span>
                <span aria-hidden="true">·</span>
                <a
                  href="tel:+380934712010"
                  className="flex items-center gap-1 text-emerald-400 hover:underline font-mono font-bold"
                >
                  <Phone className="w-3 h-3" />
                  <span>+380934712010</span>
                </a>
                <span aria-hidden="true">·</span>
                <span>Пн-Сб: 09:00 - 20:00</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('hosting')}
              className="px-3 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Server className="w-3.5 h-3.5" />
              <span>Інструкція хостингу 24/7</span>
            </button>

            <button
              onClick={() => setIsMapOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5 text-sky-400" />
              <span>Маршрут</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Viewport */}
      <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
        {activeTab === 'simulator' && <STOSimulator />}

        {activeTab === 'dashboard' && <STODashboard />}

        {activeTab === 'maintenance' && <STOMaintenanceReminders />}

        {activeTab === 'clients' && <STOClientsCRM />}

        {activeTab === 'services' && <STOServicesManager />}

        {activeTab === 'connect' && (
          <RealBotIntegration bot={bot} setBot={setBot} />
        )}

        {activeTab === 'export' && <CodeExportModal bot={bot} />}

        {activeTab === 'hosting' && <HostingGuide />}
      </main>

      {/* Map and Route Modal */}
      <STOMapModal isOpen={isMapOpen} onClose={() => setIsMapOpen(false)} />
    </div>
  );
}
