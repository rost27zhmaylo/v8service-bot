export type BookingStatus =
  | 'new'            // Нова заявка, очікує підтвердження майстром
  | 'confirmed'      // Підтверджена майстром на конкретний час
  | 'in_progress'    // Автомобіль на підйомнику / в роботі
  | 'waiting_parts'  // Очікування запчастин
  | 'ready'          // Готовий до видачі (клієнту надіслано сповіщення)
  | 'completed'      // Виданий клієнту та оплачений
  | 'cancelled';     // Скасований

export interface STOServiceItem {
  id: string;
  name: string;
  category: 'maintenance' | 'brakes' | 'suspension' | 'diagnostics' | 'climate' | 'tires' | 'engine';
  categoryLabel: string;
  priceEstimate: string; // e.g. "1 400 ₴"
  durationMinutes: number;
  description: string;
  icon: string;
}

export interface ClientCar {
  brand: string;
  model: string;
  year?: string;
  plate?: string;
  vin?: string;
  vinPhotoUrl?: string;
  currentMileageKm?: number;      // e.g. 142000
  lastServiceMileageKm?: number;  // e.g. 132000
  lastServiceDate?: string;       // e.g. "2026-04-10"
  serviceIntervalKm?: number;     // e.g. 8000 або 10000 км
  serviceIntervalMonths?: number; // e.g. 6 або 12 місяців
  estimatedNextServiceDate?: string;
  remainingKmToService?: number;
  maintenanceStatus?: 'ok' | 'soon' | 'overdue';
}

export interface ClientProfile {
  id: string;
  name: string;
  phone: string;
  telegramId?: string | number;
  registeredAt: number;
  cars: ClientCar[];
  visitsCount: number;
  totalSpent: string;
  notes?: string;
}

export interface STOBooking {
  id: string;
  bookingNumber: string; // e.g. "V8-104"
  createdAt: number;
  clientId?: string;
  clientName: string;
  clientPhone: string;
  clientTelegramId?: string | number;
  carBrand: string;
  carModel: string;
  carYear?: string;
  carPlate?: string;
  carMileage?: number; // Пробіг на момент візиту
  vinCode?: string;
  vinPhoto?: string;
  selectedServices: string[];
  symptomsDescription?: string;
  preferredDate: string;
  preferredTimeSlot: string;
  status: BookingStatus;
  masterNotes?: string;
  assignedBox?: string;
  totalEstimatedCost?: string;
}

export interface AIDiagnosisResult {
  possibleCauses: string[];
  recommendedServices: string[];
  urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
  expertAdvice: string;
}

export interface MaintenanceAlert {
  clientId: string;
  clientName: string;
  clientPhone: string;
  carBrand: string;
  carModel: string;
  carPlate?: string;
  vinCode?: string;
  currentMileage: number;
  lastServiceMileage: number;
  lastServiceDate: string;
  remainingKm: number;
  daysRemaining: number;
  estimatedNextDate: string;
  status: 'ok' | 'soon' | 'overdue';
  recommendedActions: string[];
}
