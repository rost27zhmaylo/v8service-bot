import { jsPDF } from 'jspdf';
import { ClientProfile } from '../types/sto';

export function exportClientsToPDF(clients: ClientProfile[]) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Header
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 297, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('СТО «V8 service» — Звіт бази клієнтів та автомобілів', 14, 13);

  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text('м. Київ, вул. Волинська, 65 · Тел: +380934712010 · Пн-Сб: 09:00 - 20:00', 14, 21);

  const dateStr = new Date().toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Сформовано: ${dateStr} · Всього записів: ${clients.length}`, 14, 28);

  // Table Columns
  let y = 42;
  const colWidths = [10, 42, 34, 50, 48, 25, 45, 18];
  const headers = ['#', 'Клієнт', 'Телефон', 'Автомобіль', 'VIN-код', 'Пробіг', 'Стан ТО', 'Візити'];

  // Table Header Background
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(14, y - 6, 269, 9, 'F');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8);

  let startX = 14;
  headers.forEach((h, i) => {
    doc.text(h, startX + 1, y);
    startX += colWidths[i];
  });

  y += 7;

  // Rows
  doc.setFontSize(8);

  clients.forEach((c, idx) => {
    if (y > 185) {
      doc.addPage();
      y = 20;
    }

    const car = c.cars[0];
    const carStr = car ? `${car.brand} ${car.model || ''} (${car.plate || ''})` : '—';
    const vinStr = car?.vin || 'Не вказано';
    const mileageStr = car?.currentMileageKm ? `${car.currentMileageKm.toLocaleString()} км` : '—';

    let maintStr = 'В нормі';
    if (car) {
      const cur = car.currentMileageKm || 120000;
      const last = car.lastServiceMileageKm || cur - 8500;
      const rem = last + 10000 - cur;
      if (rem <= 0) {
        maintStr = `ПРОСТРОЧЕНО (${Math.abs(rem)} км)`;
      } else if (rem <= 1500) {
        maintStr = `Терміново (~${rem} км)`;
      } else {
        maintStr = `Норма (~${rem} км)`;
      }
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y - 5, 269, 7.5, 'F');
    }

    doc.setTextColor(15, 23, 42);

    let rowX = 14;
    doc.text(String(idx + 1), rowX + 1, y);
    rowX += colWidths[0];

    doc.text(c.name.substring(0, 22), rowX + 1, y);
    rowX += colWidths[1];

    doc.text(c.phone, rowX + 1, y);
    rowX += colWidths[2];

    doc.text(carStr.substring(0, 28), rowX + 1, y);
    rowX += colWidths[3];

    doc.text(vinStr.substring(0, 22), rowX + 1, y);
    rowX += colWidths[4];

    doc.text(mileageStr, rowX + 1, y);
    rowX += colWidths[5];

    if (maintStr.includes('ПРОСТРОЧЕНО')) {
      doc.setTextColor(220, 38, 38);
    } else if (maintStr.includes('Терміново')) {
      doc.setTextColor(217, 119, 6);
    } else {
      doc.setTextColor(22, 163, 74);
    }
    doc.text(maintStr, rowX + 1, y);
    doc.setTextColor(15, 23, 42);
    rowX += colWidths[6];

    doc.text(String(c.visitsCount || 0), rowX + 1, y);

    y += 7.5;
  });

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `СТО «V8 service» · м. Київ, вул. Волинська, 65 · Тел: +380934712010 · Сторінка ${i} з ${totalPages}`,
      14,
      202
    );
  }

  // Save the PDF
  doc.save(`V8_service_clients_${new Date().toISOString().split('T')[0]}.pdf`);
}
