import { jsPDF } from 'jspdf';
import { Registration, ShuffleEvent } from '../types';

export interface AttendancePdfOptions {
  event: ShuffleEvent;
  registrations: Registration[];
}

const sanitizeFilenamePart = (value: string): string =>
  value
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'Event';

const safeText = (value?: string | number | null): string => {
  if (value === null || value === undefined) return '';
  // Normalize non-ASCII punctuation that built-in Helvetica font cannot render cleanly
  return String(value)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '|')
    .replace(/\u20B9/g, 'Rs.')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const isWalkInRegistration = (reg: Registration): boolean =>
  (reg.notes || '').toLowerCase().includes('walk-in') ||
  (reg.id || '').toLowerCase().includes('walkin');

/**
 * Generates and downloads a clean, ink-saving Black & White A4 printable
 * check-in list with basic event details on top and registered participants
 * + walk-ins (Name, Pax Count, Contact Number).
 */
export const exportAttendanceCheckInPdf = ({
  event,
  registrations
}: AttendancePdfOptions): void => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 10;
  const contentWidth = pageWidth - marginX * 2; // 190mm
  const bottomLimit = pageHeight - 16;

  // Include only registered participants + walk-ins (exclude cancelled), sorted alphabetically
  const printableRows = registrations
    .filter(r => r.attendanceStatus !== 'Cancelled')
    .sort((a, b) => {
      const aWalkIn = isWalkInRegistration(a) ? 1 : 0;
      const bWalkIn = isWalkInRegistration(b) ? 1 : 0;
      if (aWalkIn !== bWalkIn) return aWalkIn - bWalkIn;
      return (a.participantName || '').localeCompare(b.participantName || '', undefined, {
        sensitivity: 'base'
      });
    });

  const walkInCount = printableRows.filter(isWalkInRegistration).length;
  const registeredCount = printableRows.length - walkInCount;
  const totalPax = printableRows.reduce((sum, r) => sum + Math.max(1, r.paxCount || 1), 0);

  const generatedStamp = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  // Clean 5-column layout (total width = 190mm)
  const cols = [
    { key: 'check', label: 'In', x: marginX, w: 14, align: 'center' as const },
    { key: 'idx', label: '#', x: marginX + 14, w: 12, align: 'center' as const },
    { key: 'name', label: 'Participant Name', x: marginX + 26, w: 96, align: 'left' as const },
    { key: 'pax', label: 'Pax', x: marginX + 122, w: 20, align: 'center' as const },
    { key: 'phone', label: 'Contact Number', x: marginX + 142, w: 48, align: 'left' as const }
  ];

  const drawTableHeader = (startY: number): number => {
    const headerH = 8.5;
    doc.setFillColor(242, 242, 242);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(marginX, startY, contentWidth, headerH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);

    cols.forEach((col, index) => {
      if (index > 0) {
        doc.setLineWidth(0.2);
        doc.setDrawColor(160, 160, 160);
        doc.line(col.x, startY, col.x, startY + headerH);
      }
      const textX = col.align === 'center' ? col.x + col.w / 2 : col.x + 2.5;
      doc.text(col.label, textX, startY + 5.7, { align: col.align });
    });

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.45);
    doc.line(marginX, startY + headerH, marginX + contentWidth, startY + headerH);
    return startY + headerH;
  };

  const drawPageHeader = (isFirstPage: boolean): number => {
    let y = 12;

    // Minimal brand eyebrow & print timestamp
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(70, 70, 70);
    doc.text('SOCIAL SHUFFLE PUNE  |  CHECK-IN LIST', marginX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Printed: ${safeText(generatedStamp)}`, marginX + contentWidth, y, { align: 'right' });

    // Event title
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 15 : 11.5);
    doc.setTextColor(0, 0, 0);
    const titlePrefix = event.number ? `#${event.number} ` : '';
    const wrappedTitle = doc.splitTextToSize(
      safeText(`${titlePrefix}${event.title || 'Board Game Meetup'}`),
      contentWidth
    );
    doc.text(wrappedTitle, marginX, y);
    y += wrappedTitle.length * (isFirstPage ? 6 : 4.8);

    // Basic event details (Date/Time & Venue)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(35, 35, 35);
    const datePart = event.time || event.date || 'TBA';
    const venuePart = `${event.venue || 'TBA'}${event.area ? `, ${event.area}` : ''}`;
    const wrappedDetails = doc.splitTextToSize(
      safeText(`Date & Time: ${datePart}   |   Venue: ${venuePart}`),
      contentWidth
    );
    doc.text(wrappedDetails, marginX, y);
    y += wrappedDetails.length * 4.4;

    if (isFirstPage) {
      // Compact monochrome summary strip
      y += 1.5;
      const summaryH = 8.5;
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.3);
      doc.rect(marginX, y, contentWidth, summaryH, 'D');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      const summaryParts = [
        `Registered: ${registeredCount}`,
        `Walk-Ins: ${walkInCount}`,
        `Total Entries: ${printableRows.length}`,
        `Total Pax: ${totalPax}`
      ];
      const cellW = contentWidth / summaryParts.length;
      summaryParts.forEach((item, i) => {
        const cx = marginX + i * cellW;
        if (i > 0) {
          doc.setDrawColor(185, 185, 185);
          doc.setLineWidth(0.2);
          doc.line(cx, y + 1.5, cx, y + summaryH - 1.5);
        }
        doc.text(item, cx + cellW / 2, y + 5.6, { align: 'center' });
      });

      y += summaryH + 4;
    } else {
      y += 2.5;
    }

    return drawTableHeader(y);
  };

  let cursorY = drawPageHeader(true);

  if (printableRows.length === 0) {
    doc.setDrawColor(160, 160, 160);
    doc.setLineWidth(0.25);
    doc.rect(marginX, cursorY, contentWidth, 14, 'D');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(70, 70, 70);
    doc.text('No registered participants yet for this event.', marginX + contentWidth / 2, cursorY + 8.5, {
      align: 'center'
    });
    cursorY += 14;
  } else {
    printableRows.forEach((reg, idx) => {
      const walkIn = isWalkInRegistration(reg);
      const primaryName = safeText(reg.participantName || 'Participant');
      const displayName = walkIn ? `${primaryName} (Walk-In)` : primaryName;
      const guestNames = (reg.guests || [])
        .map(g => safeText(g.name))
        .filter(Boolean);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const nameLines = doc.splitTextToSize(displayName, cols[2].w - 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const guestLines =
        guestNames.length > 0
          ? doc.splitTextToSize(`Guests: ${guestNames.join(', ')}`, cols[2].w - 5)
          : [];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const phoneLines = doc.splitTextToSize(safeText(reg.participantPhone || '-'), cols[4].w - 5);

      const nameBlockH =
        nameLines.length * 4.4 + (guestLines.length > 0 ? guestLines.length * 3.5 + 1 : 0);
      const phoneBlockH = phoneLines.length * 4.2;
      const rowH = Math.max(10.5, Math.max(nameBlockH, phoneBlockH) + 4.4);

      if (cursorY + rowH > bottomLimit) {
        doc.addPage();
        cursorY = drawPageHeader(false);
      }

      // Crisp monochrome row border & vertical dividers
      doc.setDrawColor(160, 160, 160);
      doc.setLineWidth(0.22);
      doc.rect(marginX, cursorY, contentWidth, rowH, 'D');

      cols.forEach((col, cIdx) => {
        if (cIdx > 0) {
          doc.setDrawColor(195, 195, 195);
          doc.line(col.x, cursorY, col.x, cursorY + rowH);
        }
      });

      // 1. Check-in checkbox (ticked if already Checked In)
      const boxSize = 4.4;
      const boxX = cols[0].x + (cols[0].w - boxSize) / 2;
      const boxY = cursorY + (rowH - boxSize) / 2;
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.35);
      doc.rect(boxX, boxY, boxSize, boxSize, 'D');
      if (reg.attendanceStatus === 'Checked In') {
        doc.setLineWidth(0.6);
        doc.line(boxX + 0.9, boxY + 2.3, boxX + 1.9, boxY + 3.4);
        doc.line(boxX + 1.9, boxY + 3.4, boxX + 3.6, boxY + 1.0);
      }

      // 2. Row number
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(65, 65, 65);
      doc.text(String(idx + 1), cols[1].x + cols[1].w / 2, cursorY + 6.2, { align: 'center' });

      // 3. Participant Name (+ guest names if group booking)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(nameLines, cols[2].x + 2.5, cursorY + 5.8);
      if (guestLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(75, 75, 75);
        doc.text(guestLines, cols[2].x + 2.5, cursorY + 5.8 + nameLines.length * 4.2 + 0.6);
      }

      // 4. Pax count
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(0, 0, 0);
      doc.text(String(Math.max(1, reg.paxCount || 1)), cols[3].x + cols[3].w / 2, cursorY + 6.3, {
        align: 'center'
      });

      // 5. Contact Number
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text(phoneLines, cols[4].x + 2.5, cursorY + 6.2);

      cursorY += rowH;
    });
  }

  // Blank handwritten Walk-In rows at the bottom for on-spot arrivals
  const walkInHeaderH = 7;
  const walkInRowH = 10.5;
  const walkInRowsCount = 4;
  const neededWalkInH = walkInHeaderH + walkInRowH * walkInRowsCount + 3.5;

  if (cursorY + neededWalkInH > bottomLimit) {
    doc.addPage();
    cursorY = drawPageHeader(false);
  } else {
    cursorY += 3.5;
  }

  doc.setFillColor(245, 245, 245);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.rect(marginX, cursorY, contentWidth, walkInHeaderH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('WALK-INS (ON-SPOT CHECK-IN)', marginX + 2.5, cursorY + 4.8);
  cursorY += walkInHeaderH;

  for (let i = 0; i < walkInRowsCount; i++) {
    doc.setDrawColor(160, 160, 160);
    doc.setLineWidth(0.22);
    doc.rect(marginX, cursorY, contentWidth, walkInRowH, 'D');

    cols.forEach((col, cIdx) => {
      if (cIdx > 0) {
        doc.setDrawColor(195, 195, 195);
        doc.line(col.x, cursorY, col.x, cursorY + walkInRowH);
      }
    });

    const boxSize = 4.4;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.rect(
      cols[0].x + (cols[0].w - boxSize) / 2,
      cursorY + (walkInRowH - boxSize) / 2,
      boxSize,
      boxSize,
      'D'
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 120, 120);
    doc.text(`W${i + 1}`, cols[1].x + cols[1].w / 2, cursorY + 6.4, { align: 'center' });

    cursorY += walkInRowH;
  }

  // Minimal monochrome footer with page numbering
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 12, marginX + contentWidth, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text('Social Shuffle Pune  |  Check-In List', marginX, pageHeight - 7.5);
    doc.text(`Page ${p} of ${totalPages}`, marginX + contentWidth, pageHeight - 7.5, { align: 'right' });
  }

  const eventSlug = event.number
    ? `Event-${event.number}-${sanitizeFilenamePart(event.title || '')}`
    : sanitizeFilenamePart(event.title || event.id || 'Meetup');
  doc.save(`Social-Shuffle-${eventSlug}-CheckIn-List.pdf`);
};
