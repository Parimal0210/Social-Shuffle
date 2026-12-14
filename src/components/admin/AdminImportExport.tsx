import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Users,
  Dices,
  Check,
  X,
  FileCheck,
  Info,
  Mail,
  Database
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { parseExcelOrCsv, ParseResult } from '../../utils/excelImport';
import { downloadDatabaseDirectoryExcel } from '../../utils/databaseDirectoryExport';
import { motion } from 'motion/react';
import {
  SPRING_PLAYFUL,
  AnimatedNumber,
  PopBanner,
  SmoothAccordion,
  StaggerContainer,
  StaggerItem
} from '../common/MotionPrimitives';

interface AdminImportExportProps {
  initialEventId?: string;
}

export const AdminImportExport: React.FC<AdminImportExportProps> = ({ initialEventId }) => {
  const {
    events,
    registrations,
    participants,
    games,
    bulkImportRegistrations
  } = useApp();

  const [targetEventId, setTargetEventId] = useState<string>(
    initialEventId && events.some(e => e.id === initialEventId)
      ? initialEventId
      : events[0]?.id || ''
  );
  const [csvText, setCsvText] = useState<string>('');
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    errors: string[];
    totalRows?: number;
    capturedCount?: number;
    skippedCount?: number;
  } | null>(null);

  // Parse spreadsheet whenever fileBuffer or csvText changes
  const previewData: ParseResult | null = useMemo(() => {
    if (fileBuffer) {
      return parseExcelOrCsv(fileBuffer);
    }
    if (csvText.trim()) {
      return parseExcelOrCsv(csvText);
    }
    return null;
  }, [fileBuffer, csvText]);

  // Sample CSV template generator with required columns
  const downloadSampleTemplate = () => {
    const csvContent =
      'payment status,full_name,item quantity,email,phone,notes\n' +
      'captured,Aditi Sharma,2,aditi.sharma@gmail.com,9890123456,Excited for Catan table\n' +
      'captured,Kunal Patil,1,kunal.patil@outlook.com,9823456789,First time playing modern games\n' +
      'failed,Vikram Singh,1,vikram.s@example.com,9811122334,Payment failed (will be skipped)\n' +
      'refunded,Pooja Hegde,2,pooja.h@example.com,9765432199,Cancelled ticket (will be skipped)\n' +
      'captured,Sneha Kulkarni,3,sneha.k@yahoo.com,9876543210,Coming with college friends\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'social_shuffle_captured_registration_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handle file upload (.xlsx, .xls, .csv, .txt)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportResult(null);

    const isExcelBinary = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    const reader = new FileReader();
    reader.onload = event => {
      const buffer = event.target?.result as ArrayBuffer;
      setFileBuffer(buffer);
      if (!isExcelBinary) {
        // Also keep text representation for CSV/TXT
        const decoder = new TextDecoder('utf-8');
        setCsvText(decoder.decode(buffer));
      } else {
        setCsvText('');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Handle Drag & Drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportResult(null);

    const isExcelBinary = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    const reader = new FileReader();
    reader.onload = event => {
      const buffer = event.target?.result as ArrayBuffer;
      setFileBuffer(buffer);
      if (!isExcelBinary) {
        const decoder = new TextDecoder('utf-8');
        setCsvText(decoder.decode(buffer));
      } else {
        setCsvText('');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleProcessImport = () => {
    if (!targetEventId || (!fileBuffer && !csvText.trim())) return;

    const payload = fileBuffer || csvText;
    const res = bulkImportRegistrations(targetEventId, payload);
    setImportResult(res);

    if (res.importedCount > 0) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 }
        });
      } catch {
        // confetti fallback
      }
    }
  };

  // 1-Click Exporters
  const exportAttendanceSheet = () => {
    const currentEvent = events.find(e => e.id === targetEventId) || events[0];
    const eventRegs = registrations.filter(r => r.eventId === currentEvent.id);

    let csv = 'RegistrationID,ParticipantName,Phone,Email,PaxCount,AttendanceStatus,PaymentStatus,CheckInTime,GamesPlayed,Notes\n';
    eventRegs.forEach(r => {
      csv += `"${r.id}","${r.participantName}","${r.participantPhone}","${r.participantEmail}",${r.paxCount},"${r.attendanceStatus}","${r.paymentStatus}","${r.checkInTime || ''}","${r.gamesPlayed.join('; ')}","${(r.notes || '').replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${currentEvent.title.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportParticipantsCRM = () => {
    let csv = 'ParticipantID,Name,Phone,Email,Area,TotalEventsAttended,TotalRegistrations,TotalPaxBrought,GamesPlayedCount,JoinedDate\n';
    participants.forEach(p => {
      csv += `"${p.id}","${p.name}","${p.phone}","${p.email}","${p.area}",${p.totalEventsAttended},${p.totalRegistrations},${p.totalPaxBrought},${p.gamesPlayedIds.length},"${p.joinedDate}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `social_shuffle_participants_crm.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportGamesCatalog = () => {
    let csv = 'GameID,Name,Category,Difficulty,Players,Duration,ActiveStatus,Description\n';
    games.forEach(g => {
      csv += `"${g.id}","${g.name}","${g.category}","${g.difficulty}","${g.players}","${g.duration}",${g.active ? 'Active' : 'Inactive'},"${g.description.replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `social_shuffle_games_catalog.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-[#1B1D2A]/10">
        <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">Import &amp; Export</h2>
        <p className="text-xs text-[#6B6E80] mt-1">
          Import registrations from Razorpay, BookMyShow, or CSV files and send ticket passes
        </p>
      </div>

      {/* Bulk Importer Section */}
      <div className="p-6 card-cushion space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1B1D2A]/10">
          <div>
            <h3 className="text-base font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#226F53]" />
              <span>Import Excel / CSV to Event</span>
            </h3>
            <p className="text-xs text-[#6B6E80] mt-0.5">
              Supports .xlsx, .xls, and .csv files. Only captured bookings are imported.
            </p>
          </div>

          <motion.button
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_PLAYFUL}
            onClick={downloadSampleTemplate}
            className="btn-tactile-cream px-4 py-2 text-xs flex items-center gap-1.5 self-start sm:self-center cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#226F53]" />
            <span>Download Template</span>
          </motion.button>
        </div>

        {/* Target event selection */}
        <div>
          <label className="block text-[#4A4C5C] font-bold text-xs mb-1.5">
            Target Meetup Event
          </label>
          <select
            value={targetEventId}
            onChange={e => setTargetEventId(e.target.value)}
            className="w-full sm:max-w-md bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
          >
            {events.map(ev => (
              <option key={ev.id} value={ev.id}>
                #{ev.number} — {ev.title} ({ev.venue})
              </option>
            ))}
          </select>
        </div>

        {/* Drag and drop zone */}
        <motion.div
          animate={{ scale: isDragging ? 1.015 : 1 }}
          transition={SPRING_PLAYFUL}
          onDragEnter={e => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={e => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`group border-2 border-dashed rounded-2xl p-6 text-center space-y-3 transition-colors ${
            isDragging
              ? 'border-[#226F53] bg-[#E6F4EE]/60'
              : 'border-[#1B1D2A]/16 hover:border-[#226F53]/60 bg-[#F7F1E3]/70'
          }`}
        >
          <motion.div
            animate={isDragging ? { y: -4, scale: 1.15 } : { y: 0, scale: 1 }}
            transition={SPRING_PLAYFUL}
          >
            <Upload className="w-7 h-7 text-[#226F53] mx-auto transition-transform duration-200 group-hover:-translate-y-0.5" />
          </motion.div>
          <div>
            <label className="text-xs font-bold text-[#182A5C] hover:underline cursor-pointer">
              <span>Choose an Excel (.xlsx, .xls) or CSV file</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <span className="text-xs text-[#6B6E80]"> or drag and drop it here</span>
          </div>

          <PopBanner show={Boolean(fileName)}>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4EE] border border-[#226F53]/25 text-xs text-[#1B5E44] font-bold">
              <FileCheck className="w-3.5 h-3.5" />
              <span>Loaded: {fileName}</span>
            </div>
          </PopBanner>
        </motion.div>

        {/* Or direct Paste text */}
        <div>
          <label className="block text-[#4A4C5C] font-bold text-xs mb-1.5">
            Or Paste CSV / Tab-Separated Rows
          </label>
          <textarea
            rows={3}
            value={csvText}
            onChange={e => {
              setCsvText(e.target.value);
              setFileBuffer(null);
              setFileName('');
              setImportResult(null);
            }}
            placeholder="payment status,full_name,item quantity,email,phone&#10;captured,Rohan Mehra,2,rohan@gmail.com,9890011223&#10;failed,Vikram Singh,1,vikram@gmail.com,9811122334"
            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] text-xs font-mono focus:outline-none focus:border-[#182A5C] placeholder:text-[#8C8F9E]"
          />
        </div>

        {/* Live Detected Columns & Preview */}
        <SmoothAccordion isOpen={Boolean(previewData)}>
          {previewData && (
            <div className="space-y-4 pt-3 border-t border-[#1B1D2A]/10">
              <p className="text-xs text-[#4A4C5C] flex items-center gap-2 flex-wrap">
                <Info className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                <span className="font-bold text-[#1B1D2A]">Detected:</span>
                <span>
                  payment ({previewData.columns.paymentStatusKey || 'all captured'}), name ({previewData.columns.fullNameKey || 'missing'}), qty ({previewData.columns.itemQuantityKey || '1'}), email ({previewData.columns.emailKey || 'auto'}), phone ({previewData.columns.phoneKey || 'N/A'})
                </span>
              </p>

              {/* Hairline Preview Metrics */}
              <div className="grid grid-cols-3 divide-x divide-[#1B1D2A]/10 py-3 border-y border-[#1B1D2A]/10 text-center tabular-nums">
                <div>
                  <div className="text-[11px] text-[#6B6E80] font-semibold">Total Rows</div>
                  <div className="text-lg font-heading font-extrabold text-[#1B1D2A]">
                    <AnimatedNumber value={previewData.totalRows} />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#226F53] font-bold inline-flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Captured</span>
                  </div>
                  <div className="text-lg font-heading font-extrabold text-[#226F53]">
                    <AnimatedNumber value={previewData.capturedCount} />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#D61E26] font-bold inline-flex items-center gap-1">
                    <X className="w-3 h-3" />
                    <span>Skipped</span>
                  </div>
                  <div className="text-lg font-heading font-extrabold text-[#D61E26]">
                    <AnimatedNumber value={previewData.skippedCount} />
                  </div>
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-[#1B1D2A]/12 rounded-2xl overflow-hidden bg-white">
                <div className="px-4 py-2.5 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 flex items-center justify-between text-xs text-[#1B1D2A] font-bold">
                  <span>Rows Preview (First 8 Rows)</span>
                  <span className="text-[11px] text-[#6B6E80] font-semibold tabular-nums">
                    Showing {Math.min(previewData.rows.length, 8)} of {previewData.rows.length} rows
                  </span>
                </div>
                <div className="max-h-60 overflow-y-auto divide-y divide-[#1B1D2A]/8 font-sans text-xs tabular-nums">
                  {previewData.rows.slice(0, 8).map((r, i) => (
                    <div
                      key={i}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                        r.isValid && r.isCaptured
                          ? 'hover:bg-[#FDFCF4] text-[#4A4C5C]'
                          : 'bg-[#FDE8E8]/40 text-[#6B6E80] opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-[10px] font-mono text-[#8C8F9E]">#{r.originalRowIndex}</span>

                        {/* Payment Status Tag */}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                            r.isCaptured
                              ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                              : 'bg-[#FDE8E8] text-[#9B1C1C] border border-[#D61E26]/25 line-through'
                          }`}
                        >
                          {r.paymentStatus || 'unknown'}
                        </span>

                        {/* Name & Contact */}
                        <div className="min-w-0">
                          <div className="font-bold text-[#1B1D2A] truncate flex items-center gap-2">
                            <span>{r.fullName || <span className="text-[#D61E26] italic">Missing Name</span>}</span>
                            <span className="text-[10px] text-[#6B6E80] font-normal">
                              ({r.itemQuantity} PAX)
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6B6E80] truncate">
                            {r.email} · {r.phone || 'No phone'}
                          </div>
                        </div>
                      </div>

                      {/* Action Status */}
                      <div className="text-right shrink-0">
                        {r.isValid && r.isCaptured ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#226F53]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Will Import</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D61E26]">
                            <AlertCircle className="w-3 h-3" />
                            <span>{r.skipReason || 'Ignored'}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SmoothAccordion>

        {/* Import Feedback */}
        <PopBanner show={Boolean(importResult)}>
          {importResult && (
            <div
              className={`p-4 rounded-2xl text-xs space-y-2 tabular-nums ${
                importResult.importedCount > 0
                  ? 'bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B1D2A]'
                  : 'bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                {importResult.importedCount > 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-[#226F53] shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-[#D61E26] shrink-0" />
                )}
                <span>
                  {importResult.importedCount > 0
                    ? `Imported ${importResult.importedCount} bookings. Passes with QR codes emailed.`
                    : 'Import completed with 0 new bookings.'}
                </span>
              </div>
              {importResult.importedCount > 0 && (
                <div className="p-2.5 rounded-xl bg-white border border-[#226F53]/20 text-[#1B5E44] flex items-center gap-2 text-xs font-medium">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>
                    Confirmation emails with ticket passes and check-in QR codes have been sent to {importResult.importedCount} attendees.
                  </span>
                </div>
              )}
              {importResult.skippedCount !== undefined && importResult.skippedCount > 0 && (
                <p className="text-[#4A4C5C] text-[11px] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#6B6E80] shrink-0" />
                  <span>
                    Skipped {importResult.skippedCount} row(s) where payment status was not &apos;captured&apos; or required fields were missing.
                  </span>
                </p>
              )}
              {importResult.errors && importResult.errors.length > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-0.5 text-[11px] text-[#4A4C5C] border-t border-[#1B1D2A]/10 pt-1.5">
                  {importResult.errors.map((err, i) => (
                    <p key={i}>· {err}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </PopBanner>

        <motion.button
          id="btn-process-import"
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_PLAYFUL}
          onClick={handleProcessImport}
          disabled={!previewData || previewData.capturedCount === 0}
          className="btn-tactile-green w-full sm:w-auto px-6 py-3 text-xs disabled:opacity-40 flex items-center justify-center gap-2 tabular-nums cursor-pointer"
        >
          <FileCheck className="w-4 h-4" />
          <span>
            {previewData && previewData.capturedCount > 0
              ? `Import ${previewData.capturedCount} Captured Registrations to Event`
              : 'Import Captured Registrations'}
          </span>
        </motion.button>
      </div>

      {/* 1-Click Exporters Grid */}
      <div>
        <h3 className="text-base font-heading font-extrabold text-[#1B1D2A] mb-3">Export Data</h3>
        <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StaggerItem>
            <motion.button
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={exportAttendanceSheet}
              className="group w-full h-full p-5 card-cushion card-interactive hover:border-[#226F53]/40 text-left cursor-pointer"
            >
              <Calendar className="w-5 h-5 text-[#226F53] mb-2.5 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-8" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Event Attendance Sheet</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">Current event check-ins (.csv)</div>
            </motion.button>
          </StaggerItem>

          <StaggerItem>
            <motion.button
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={exportParticipantsCRM}
              className="group w-full h-full p-5 card-cushion card-interactive hover:border-[#E85D1A]/40 text-left cursor-pointer"
            >
              <Users className="w-5 h-5 text-[#E85D1A] mb-2.5 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-8" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Participants List</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">All Pune members (.csv)</div>
            </motion.button>
          </StaggerItem>

          <StaggerItem>
            <motion.button
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={exportGamesCatalog}
              className="group w-full h-full p-5 card-cushion card-interactive hover:border-[#945D06]/40 text-left cursor-pointer"
            >
              <Dices className="w-5 h-5 text-[#945D06] mb-2.5 transition-transform duration-200 group-hover:scale-115 group-hover:rotate-12" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Board Game Catalog</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">Library collection (.csv)</div>
            </motion.button>
          </StaggerItem>

          <StaggerItem>
            <motion.button
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={downloadDatabaseDirectoryExcel}
              className="group w-full h-full p-5 card-cushion card-interactive hover:border-[#182A5C]/40 text-left cursor-pointer"
            >
              <Database className="w-5 h-5 text-[#182A5C] mb-2.5 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-8" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Database Directory</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">All tables &amp; usage (.xlsx)</div>
            </motion.button>
          </StaggerItem>
        </StaggerContainer>
      </div>
    </div>
  );
};
