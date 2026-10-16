import React from 'react';
import {
  Car,
  Smartphone,
  LayoutDashboard,
  Users,
  Clock,
  Radio,
  FileCode,
  Server,
  MapPin,
} from 'lucide-react';

interface HeaderProps {
  activeTab: 'simulator' | 'dashboard' | 'clients' | 'maintenance' | 'services' | 'connect' | 'export' | 'hosting';
  setActiveTab: (tab: 'simulator' | 'dashboard' | 'clients' | 'maintenance' | 'services' | 'connect' | 'export' | 'hosting') => void;
  botName: string;
  isVerified: boolean;
  onOpenMap: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  botName,
  isVerified,
  onOpenMap,
}) => {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-6 px-6 py-3 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
      {/* Zone 1: Brand Wordmark */}
      <div className="flex items-center gap-3 shrink-0">
        <a href="/" className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-sky-500 text-white shadow-sm shadow-sky-500/20 font-mono font-bold text-sm">
            V8
          </span>
          <span>V8 service</span>
        </a>
        <div className="hidden xl:flex items-center gap-2 text-xs text-slate-400 pl-2 border-l border-slate-800">
          <span className="text-slate-300 font-medium">Київ, вул. Волинська, 65</span>
          <span aria-hidden="true">·</span>
          <span>{isVerified ? 'Підключено' : 'Песочниця'}</span>
        </div>
      </div>

      {/* Zone 2: Navigation Links */}
      <nav className="hidden lg:flex items-center gap-1 text-xs font-medium overflow-x-auto py-1">
        <button
          onClick={() => setActiveTab('simulator')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'simulator'
              ? 'bg-slate-800 text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Симулятор</span>
        </button>

        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'dashboard'
              ? 'bg-slate-800 text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          <span>Замовлення</span>
        </button>

        <button
          onClick={() => setActiveTab('maintenance')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'maintenance'
              ? 'bg-slate-800 text-amber-300 font-semibold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>Нагадування ТО</span>
        </button>

        <button
          onClick={() => setActiveTab('clients')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'clients'
              ? 'bg-slate-800 text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Клієнти & VIN</span>
        </button>

        <button
          onClick={() => setActiveTab('connect')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'connect'
              ? 'bg-slate-800 text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>BotFather</span>
        </button>

        <button
          onClick={() => setActiveTab('export')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'export'
              ? 'bg-slate-800 text-white font-semibold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <FileCode className="w-3.5 h-3.5" />
          <span>Код</span>
        </button>

        <button
          onClick={() => setActiveTab('hosting')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'hosting'
              ? 'bg-sky-500 text-white font-semibold'
              : 'text-sky-400 hover:text-white hover:bg-sky-500/10'
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          <span>Як захостити 24/7</span>
        </button>
      </nav>

      {/* Zone 3: Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenMap}
          className="px-3 py-1.5 text-xs font-semibold text-sky-400 bg-sky-500/10 border border-sky-500/30 rounded-lg hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Карта</span>
        </button>

        <button
          onClick={() => setActiveTab(activeTab === 'hosting' ? 'simulator' : 'hosting')}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-500 hover:bg-sky-400 rounded-lg transition-colors shadow-sm shadow-sky-500/20 whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <Server className="w-3.5 h-3.5" />
          <span>Деплой</span>
        </button>
      </div>
    </header>
  );
};
