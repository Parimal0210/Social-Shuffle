import React, { useState, useMemo } from 'react';
import {
  X,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  Check,
  Mail,
  QrCode,
  Calendar,
  MapPin,
  Users,
  ChevronDown
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { ShuffleEvent } from '../../types';
import { parseExcelOrCsv, ParseResult } from '../../utils/excelImport';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { motion } from 'motion/react';
import {
  SPRING_PLAYFUL,
  SPRING_POP,
  AdminModal,
  AnimatedNumber,
  DirectionalTabPanel,
  PopBanner,
  SmoothAccordion
} from '../common/MotionPrimitives';

interface AdminImportRegistrationsModalProps {
  event: ShuffleEvent;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (importedCount: number) => void;
}

export const AdminImportRegistrationsModal: React.FC<AdminImportRegistrationsModalProps> = ({
  event,
  isOpen,
  onClose,
  onSuccess
}) => {
  const { bulkImportRegistrations, registrations } = useApp();

  const [csvText, setCsvText] = useState<string>('');
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isModalCollapsed, setIsModalCollapsed] = useState<boolean>(false);

  React.useEffect(() => {
    if (isOpen) setIsModalCollapsed(false);
  }, [isOpen]);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    errors: string[];
    totalRows?: number;
    capturedCount?: number;
    skippedCount?: number;
  } | null>(null);

  // Existing registrations count for this event
  const currentEventRegs = useMemo(() => {
    return registrations.filter(r => r.eventId === event.id && r.attendanceStatus !== 'Cancelled');
  }, [registrations, event.id]);

  const totalCurrentPax = useMemo(() => {
    return currentEventRegs.reduce((acc, curr) => acc + curr.paxCount, 0);
  }, [currentEventRegs]);

  // Parse spreadsheet whenever fileBuffer or csvText changes
  const previewData: ParseResult | null = useMemo(() => {
    if (inputMode === 'upload' && fileBuffer) {
      return parseExcelOrCsv(fileBuffer);
    }
    if (inputMode === 'paste' && csvText.trim()) {
      return parseExcelOrCsv(csvText);
    }
    return null;
  }, [inputMode, fileBuffer, csvText]);

  useEscapeKey(isOpen, () => {
    if (!isProcessing) onClose();
  });

  const downloadSampleTemplate = () => {
    const csvContent =
      'payment status,full_name,item quantity,email,phone,notes\n' +
      'captured,Aditi Sharma,2,aditi.sharma@gmail.com,9890123456,Excited for Catan table\n' +
      'captured,Kunal Patil,1,kunal.patil@outlook.com,9823456789,First time playing modern games\n' +
      'failed,Vikram Singh,1,vikram.s@example.com,9811122334,Payment failed (will be skipped)\n' +
      'captured,Tanvi Joshi,1,tanvi.j@example.com,9822334455,Enjoys bluffing & party games\n';

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `social_shuffle_${event.title.replace(/\s+/g, '_')}_import_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setImportResult(null);

    const isExcelBinary = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    const reader = new FileReader();
    reader.onload = evt => {
      const buffer = evt.target?.result as ArrayBuffer;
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
    const payload = inputMode === 'upload' ? fileBuffer : csvText;
    if (!payload) return;

    setIsProcessing(true);

    try {
      const res = bulkImportRegistrations(event.id, payload);
      setImportResult(res);
      setIsProcessing(false);

      if (res.importedCount > 0) {
        try {
          confetti({
            particleCount: 70,
            spread: 60,
            origin: { y: 0.6 }
          });
        } catch {
          // ignore
        }
        if (onSuccess) onSuccess(res.importedCount);
      }
    } catch {
      setIsProcessing(false);
      setImportResult({
        importedCount: 0,
        errors: ['Failed to process spreadsheet. Please verify file format.'],
        totalRows: 0,
        capturedCount: 0,
        skippedCount: 0
      });
    }
  };

  const handleReset = () => {
    setFileBuffer(null);
    setFileName('');
    setCsvText('');
    setImportResult(null);
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={() => {
        if (!isProcessing) onClose();
      }}
      panelClassName="max-w-3xl p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
    >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#1B1D2A]/10">
          <div>
            <h3 className="text-lg font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#226F53]" />
              <span>Import Registrations — {event.title}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6E80] mt-1">
              <span className="font-bold text-[#E85D1A] tabular-nums">Event #{event.number}</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                {event.time}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                {event.venue}
              </span>
              <span className="flex items-center gap-1 text-[#226F53] font-bold tabular-nums">
                <Users className="w-3.5 h-3.5 text-[#226F53]" />
                {totalCurrentPax}/{event.capacity} Pax Booked
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsModalCollapsed(prev => !prev)}
              className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors cursor-pointer"
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isModalCollapsed ? '' : 'rotate-180'}`} />
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              transition={SPRING_PLAYFUL}
              onClick={onClose}
              className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors cursor-pointer"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isModalCollapsed}>
          <div>
            {/* Success State Screen */}
            {importResult && importResult.importedCount > 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={SPRING_POP}
                className="p-6 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/30 text-center space-y-4"
              >
                <motion.div
                  initial={{ scale: 0.5, rotate: -12 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={SPRING_POP}
                >
                  <CheckCircle2 className="w-9 h-9 text-[#226F53] mx-auto" />
                </motion.div>
                <div>
                  <h4 className="text-xl font-heading font-extrabold text-[#1B1D2A]">Import Complete</h4>
                  <p className="text-sm font-bold text-[#1B5E44] mt-1 tabular-nums">
                    Successfully imported {importResult.importedCount} attendee bookings into {event.title}.
                  </p>
                </div>

                {/* Email Dispatch Confirmation Card */}
                <div className="p-4 rounded-2xl bg-white border border-[#1B1D2A]/10 text-left space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-[#226F53] font-bold">
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>Automated Email Passes with QR Code Dispatched</span>
                  </div>
                  <p className="text-[#4A4C5C] leading-relaxed text-[11px] tabular-nums">
                    Official Social Shuffle confirmation emails containing each attendee&apos;s digital ticket pass and unique door check-in QR code have been sent to all {importResult.importedCount} imported participants.
                  </p>
                  {importResult.skippedCount !== undefined && importResult.skippedCount > 0 && (
                    <div className="pt-2 border-t border-[#1B1D2A]/8 text-[11px] text-[#6B6E80] tabular-nums">
                      Skipped {importResult.skippedCount} non-captured / failed payment rows from the file.
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="btn-tactile-cream px-4 py-2.5 text-xs cursor-pointer"
                  >
                    Import Another File
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-tactile-green px-6 py-2.5 text-xs cursor-pointer"
                  >
                    Done &amp; Return to Events
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="space-y-4">
                {/* Automated Email Notice */}
                <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#226F53] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <h5 className="font-heading font-bold text-[#1B1D2A]">
                      Automatic QR Pass Email Delivery
                    </h5>
                    <p className="text-[#6B6E80] text-[11px] leading-relaxed">
                      Upon importing, a digital ticket pass with a check-in QR code is generated and emailed to every captured participant.
                    </p>
                  </div>
                </div>

                {/* Input Mode Selector */}
                <div className="flex items-center justify-between gap-2 pb-1">
                  <div className="flex items-center gap-1 p-1 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/10 text-xs">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setInputMode('upload')}
                      className={`relative px-3.5 py-1.5 rounded-full font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        inputMode === 'upload'
                          ? 'text-[#FDFCF4]'
                          : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      {inputMode === 'upload' && (
                        <motion.span
                          layoutId="admin-import-modal-mode-pill"
                          transition={SPRING_PLAYFUL}
                          className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                          aria-hidden="true"
                        />
                      )}
                      <Upload className="w-3.5 h-3.5 relative z-10" />
                      <span className="relative z-10">Upload .xlsx / .csv</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setInputMode('paste')}
                      className={`relative px-3.5 py-1.5 rounded-full font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        inputMode === 'paste'
                          ? 'text-[#FDFCF4]'
                          : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      {inputMode === 'paste' && (
                        <motion.span
                          layoutId="admin-import-modal-mode-pill"
                          transition={SPRING_PLAYFUL}
                          className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                          aria-hidden="true"
                        />
                      )}
                      <FileSpreadsheet className="w-3.5 h-3.5 relative z-10" />
                      <span className="relative z-10">Paste CSV / Text</span>
                    </motion.button>
                  </div>

                  <button
                    type="button"
                    onClick={downloadSampleTemplate}
                    className="text-xs text-[#182A5C] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    title="Download formatted sample CSV file"
                  >
                    <Download className="w-3.5 h-3.5 text-[#226F53]" />
                    <span>Sample Template</span>
                  </button>
                </div>

                {/* File Upload Dropzone / Paste Area */}
                <DirectionalTabPanel
                  tabKey={inputMode}
                  direction={inputMode === 'upload' ? -1 : 1}
                  axis="x"
                >
                {inputMode === 'upload' ? (
                  <div className="group border-2 border-dashed border-[#1B1D2A]/16 hover:border-[#226F53]/60 rounded-2xl p-6 text-center transition-colors bg-[#F7F1E3]/70">
                    <input
                      type="file"
                      id={`file-input-${event.id}`}
                      accept=".xlsx, .xls, .csv"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor={`file-input-${event.id}`}
                      className="cursor-pointer flex flex-col items-center justify-center space-y-2"
                    >
                      <Upload className="w-6 h-6 text-[#226F53] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-110" />
                      <div>
                        <span className="text-sm font-bold text-[#182A5C] hover:underline">
                          Click to choose spreadsheet
                        </span>
                        <span className="text-xs text-[#6B6E80] block mt-0.5">
                          Supports Excel (.xlsx, .xls) and CSV (.csv) exports from Razorpay, Townscript, or BookMyShow
                        </span>
                      </div>
                      <PopBanner show={Boolean(fileName)}>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 text-xs font-bold mt-2">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{fileName}</span>
                        </div>
                      </PopBanner>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#4A4C5C] flex items-center justify-between">
                      <span>Paste CSV Rows with Columns</span>
                      <span className="text-[10px] text-[#8C8F9E] font-normal">Requires header row with payment status, full_name, etc.</span>
                    </label>
                    <textarea
                      rows={5}
                      value={csvText}
                      onChange={e => {
                        setCsvText(e.target.value);
                        setImportResult(null);
                      }}
                      placeholder="payment status,full_name,item quantity,email,phone,notes&#10;captured,Rohan Kulkarni,2,rohan@example.com,9822012345,Attending with friend&#10;captured,Pooja Hegde,1,pooja@example.com,9765432199,First timer"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs font-mono focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                )}
                </DirectionalTabPanel>

                {/* Parse Preview */}
                <SmoothAccordion isOpen={Boolean(previewData)}>
                  {previewData && (
                    <div className="space-y-3 pt-1">
                      {/* Metric Summary */}
                      <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                        <div className="p-3 rounded-2xl bg-white border border-[#1B1D2A]/10">
                          <div className="text-[10px] text-[#6B6E80] font-semibold">Total Rows</div>
                          <div className="text-base font-heading font-extrabold text-[#1B1D2A] tabular-nums">
                            <AnimatedNumber value={previewData.totalRows} />
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25">
                          <div className="text-[10px] text-[#1B5E44] font-bold flex items-center justify-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Captured (To Import)</span>
                          </div>
                          <div className="text-base font-heading font-extrabold text-[#1B5E44] tabular-nums">
                            <AnimatedNumber value={previewData.capturedCount} />
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/25">
                          <div className="text-[10px] text-[#9B1C1C] font-bold flex items-center justify-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            <span>Skipped (Non-Captured)</span>
                          </div>
                          <div className="text-base font-heading font-extrabold text-[#9B1C1C] tabular-nums">
                            <AnimatedNumber value={previewData.skippedCount} />
                          </div>
                        </div>
                      </div>

                      {/* Rows Table Preview (Up to 5) */}
                      <div className="border border-[#1B1D2A]/12 rounded-2xl overflow-hidden text-xs bg-white">
                        <div className="px-3.5 py-2 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 flex items-center justify-between text-[11px] text-[#4A4C5C] font-semibold tabular-nums">
                          <span>Preview Attendees (First {Math.min(previewData.rows.length, 5)} rows)</span>
                          <span className="text-[#226F53] font-bold">Each will receive QR Pass over Email</span>
                        </div>
                        <div className="max-h-48 overflow-y-auto divide-y divide-[#1B1D2A]/8 font-sans">
                          {previewData.rows.slice(0, 5).map((r, i) => (
                            <div
                              key={i}
                              className={`px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                                r.isValid && r.isCaptured
                                  ? 'bg-white text-[#4A4C5C]'
                                  : 'bg-[#FDE8E8]/40 text-[#6B6E80] opacity-75'
                              }`}
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                    r.isCaptured
                                      ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                                      : 'bg-[#FDE8E8] text-[#9B1C1C] border border-[#D61E26]/25 line-through'
                                  }`}
                                >
                                  {r.paymentStatus || 'unknown'}
                                </span>
                                <span className="font-bold text-[#1B1D2A] truncate">{r.fullName}</span>
                                <span className="text-[10px] text-[#6B6E80] tabular-nums">({r.itemQuantity} pax)</span>
                                <span className="text-[10px] text-[#6B6E80] truncate hidden sm:inline">· {r.email}</span>
                              </div>
                              <span className="text-[11px] font-bold text-[#226F53] shrink-0 flex items-center gap-1">
                                <QrCode className="w-3 h-3" />
                                <span>Pass Ready</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </SmoothAccordion>

                {/* Error Messages */}
                <PopBanner show={Boolean(importResult && importResult.errors && importResult.errors.length > 0)}>
                  {importResult && importResult.errors && importResult.errors.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-[#D61E26]" />
                        <span>Import Warning</span>
                      </div>
                      {importResult.errors.map((err, i) => (
                        <p key={i} className="text-[11px] text-[#4A4C5C]">· {err}</p>
                      ))}
                    </div>
                  )}
                </PopBanner>

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1B1D2A]/10">
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-tactile-cream px-5 py-2.5 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <motion.button
                    type="button"
                    id="btn-confirm-import-event"
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_PLAYFUL}
                    onClick={handleProcessImport}
                    disabled={isProcessing || !previewData || previewData.capturedCount === 0}
                    className="btn-tactile-green px-5 py-2.5 text-xs disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2 tabular-nums cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>
                      {isProcessing
                        ? 'Importing & Sending QR Emails...'
                        : `Import & Send QR Passes (${previewData?.capturedCount || 0})`}
                    </span>
                  </motion.button>
                </div>
              </div>
            )}
          </div>
        </SmoothAccordion>
    </AdminModal>
  );
};
