import React, { useState } from 'react';
import {
  MapPin,
  Navigation,
  Phone,
  Clock,
  Compass,
  ExternalLink,
  X,
  Car,
  Check,
} from 'lucide-react';

interface STOMapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const STOMapModal: React.FC<STOMapModalProps> = ({ isOpen, onClose }) => {
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [travelMinutes, setTravelMinutes] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const [geoError, setGeoError] = useState<string | null>(null);

  if (!isOpen) return null;

  const V8_LAT = 50.417157;
  const V8_LNG = 30.443033;
  const googleMapsRouteUrl = `https://www.google.com/maps/dir/?api=1&destination=${V8_LAT},${V8_LNG}`;
  const wazeRouteUrl = `https://waze.com/ul?ll=${V8_LAT},${V8_LNG}&navigate=yes`;

  // Calculate distance from user's location
  const handleCalculateRoute = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Геолокація не підтримується. Натисніть «Побудувати маршрут в Google Maps» нижче.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude } = pos.coords;

        // Haversine formula
        const R = 6371; // km
        const dLat = ((V8_LAT - latitude) * Math.PI) / 180;
        const dLon = ((V8_LNG - longitude) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((latitude * Math.PI) / 180) *
            Math.cos((V8_LAT * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const d = Math.round(R * c * 10) / 10;
        setDistanceKm(d);
        // Approx city driving speed 30km/h
        setTravelMinutes(Math.round((d / 30) * 60) + 5);
      },
      () => {
        setIsLocating(false);
        setGeoError('Не вдалося визначити вашу геолокацію — скористайтеся кнопкою Google Maps або Waze нижче.');
      },
      { timeout: 7000 }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative space-y-5 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center font-bold">
              <MapPin className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>V8 service — Маршрут та карта</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                м. Київ, Солом'янський район, вул. Волинська, 65
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Map Representation */}
        <div className="relative h-48 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col justify-between p-4">
          {/* Subtle map grid styling */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(#38bdf8 1px, transparent 1px), radial-gradient(#64748b 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              backgroundPosition: '0 0, 12px 12px',
            }}
          />

          <div className="relative z-10 flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-md bg-slate-900/90 text-[11px] font-mono text-sky-300 border border-slate-800">
              Координати: 50.417157° N, 30.443033° E
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 text-[11px] border border-emerald-500/20 font-medium">
              Відчинено сьогодні до 20:00
            </span>
          </div>

          {/* Center Pin Marker */}
          <div className="relative z-10 flex items-center justify-center py-2">
            <div className="flex flex-col items-center">
              <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-xs border border-sky-500/40 shadow-lg flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-sky-400" />
                <span>СТО «V8 service»</span>
              </div>
              <div className="w-2.5 h-2.5 bg-sky-400 rotate-45 -mt-1.5" />
              <div className="w-8 h-2 bg-sky-500/30 rounded-full blur-[2px] mt-1" />
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-400 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-800/80">
            <span>Орієнтири: Чоколівка, Севастопольська площа, аеропорт Київ</span>
            <span className="text-slate-300 font-medium">Бокси 1-6</span>
          </div>
        </div>

        {/* Distance Calculator Result if GPS activated */}
        {distanceKm !== null && (
          <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between text-xs text-sky-300">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-sky-400" />
              <span>
                Відстань від вас до СТО: <b>{distanceKm} км</b> (~{travelMinutes} хв на авто)
              </span>
            </div>
            <span className="text-[11px] text-sky-400 font-semibold">Київський трафік</span>
          </div>
        )}
        {geoError && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
            {geoError}
          </div>
        )}

        {/* Address and Contacts details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400 font-medium">
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              <span>Точна адреса СТО:</span>
            </div>
            <p className="font-semibold text-white">м. Київ, вул. Волинська, 65</p>
            <p className="text-[11px] text-slate-500">Зручний заїзд для будь-яких авто</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400 font-medium">
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Телефон диспетчера / майстра:</span>
            </div>
            <a
              href="tel:+380934712010"
              className="font-bold text-emerald-400 hover:underline block text-sm font-mono"
            >
              +380934712010
            </a>
            <p className="text-[11px] text-slate-500">Дзвінки та Telegram</p>
          </div>
        </div>

        {/* Action Buttons: Google Maps & Waze */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          <a
            href={googleMapsRouteUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:flex-1 py-3 px-4 bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs rounded-xl transition-all shadow-sm shadow-sky-500/20 flex items-center justify-center gap-2"
          >
            <Navigation className="w-4 h-4" />
            <span>Побудувати маршрут в Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <a
            href={wazeRouteUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <Compass className="w-4 h-4 text-sky-300" />
            <span>Waze</span>
          </a>

          <button
            onClick={handleCalculateRoute}
            disabled={isLocating}
            className="w-full sm:w-auto py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
          >
            <Compass className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? 'Визначаю...' : 'Моя відстань'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
