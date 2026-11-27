import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Users, 
  User, 
  Phone, 
  FileText, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight, 
  RefreshCw, 
  Info, 
  Check, 
  AlertCircle, 
  ChevronRight, 
  CalendarDays,
  Lock,
  X,
  MessageCircle,
  HelpCircle
} from 'lucide-react';
import { api, formatIndoDate, formatSlotTime } from '../lib/api';
import { TableWithAvailability, BusinessSettings, Reservation, MahjongTable, ScheduleSlot, PlaySession } from '../types';

interface BookingSectionProps {
  tables?: MahjongTable[];
  settings: BusinessSettings | null;
  preselectedTableId?: string | null;
  onBookingSuccess: (reservation: Reservation, whatsappUrl: string) => void;
  onErrorToast: (message: string) => void;
}

const DEFAULT_FALLBACK_TABLES: TableWithAvailability[] = [
  {
    id: 'tbl-01',
    name: 'TABLE 01',
    capacity: 4,
    description: 'Meja Otomatis Elektrik Generasi Terbaru, Kursi Ergonomis, Soundproofing Premium',
    features: ['Automatic Shuffler', 'Premium Soundproofing', '4 Pax'],
    is_active: true,
    created_at: '',
    status: 'AVAILABLE'
  },
  {
    id: 'tbl-02',
    name: 'TABLE 02',
    capacity: 4,
    description: 'Meja Otomatis Elektrik Halus, Suasana Santai, Akses Minuman & Snack Bar',
    features: ['Automatic Shuffler', 'Snack Bar Access', '4 Pax'],
    is_active: true,
    created_at: '',
    status: 'AVAILABLE'
  },
  {
    id: 'tbl-03',
    name: 'TABLE 03',
    capacity: 4,
    description: 'Meja Otomatis Elektrik Sentral, Pencahayaan Khusus Game, Area Nyaman',
    features: ['Automatic Shuffler', 'Game Lighting', '4 Pax'],
    is_active: true,
    created_at: '',
    status: 'AVAILABLE'
  },
  {
    id: 'tbl-04',
    name: 'TABLE 04',
    capacity: 4,
    description: 'Meja Otomatis Elektrik Sudut Tenang, Privasi Ekstra, Sirkulasi Udara Nyaman',
    features: ['Automatic Shuffler', 'Private Corner', '4 Pax'],
    is_active: true,
    created_at: '',
    status: 'AVAILABLE'
  },
  {
    id: 'tbl-05',
    name: 'TABLE 05',
    capacity: 6,
    description: 'VIP Private Mahjong Room, Meja Otomatis Elektrik Eksekutif, Sofa Lounge & Meja Lebar',
    features: ['VIP Private Suite', 'Automatic Shuffler', 'Sofa Lounge', '6 Pax'],
    is_active: true,
    created_at: '',
    status: 'AVAILABLE'
  }
];

const STANDARD_TIME_SLOTS = [
  '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '00:00'
];

function getIndoDayName(dateObj: Date): string {
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  return days[dateObj.getDay()];
}

function getIndoMonthShort(dateObj: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return months[dateObj.getMonth()];
}

function getTableCapacityLabel(capacity: number, tableId: string): string {
  if (tableId === 'tbl-05' || capacity >= 6) {
    return '4–6 Players';
  }
  return `${capacity} Players`;
}

function calculateDurationLabel(start: string, end: string): string {
  if (!start || !end) return '2 Jam';
  const [sH, sM] = start.split(':').map(Number);
  const [eH, eM] = end.split(':').map(Number);
  let totalMin = (eH * 60 + (eM || 0)) - (sH * 60 + (sM || 0));
  if (totalMin <= 0) totalMin += 24 * 60;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (mins === 0) {
    return `${hours} Jam Bermain`;
  }
  return `${hours} Jam ${mins} Menit`;
}

export const BookingSection: React.FC<BookingSectionProps> = ({
  tables: tablesProp,
  settings,
  preselectedTableId,
  onBookingSuccess,
  onErrorToast
}) => {
  // Dynamic sessions from DB / Settings
  const [sessions, setSessions] = useState<PlaySession[]>([]);
  const [selectedSessions, setSelectedSessions] = useState<PlaySession[]>([]);

  // Today formatted as YYYY-MM-DD
  const todayStr = useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  // Quick date options for the next 7 days
  const quickDates = useMemo(() => {
    const list: Array<{ dateStr: string; label: string; subLabel: string; isToday: boolean; isTomorrow: boolean }> = [];
    const now = new Date();

    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      let label = `${d.getDate()} ${getIndoMonthShort(d)}`;
      let subLabel = getIndoDayName(d);
      let isToday = i === 0;
      let isTomorrow = i === 1;

      if (isToday) {
        subLabel = 'HARI INI';
      } else if (isTomorrow) {
        subLabel = 'BESOK';
      }

      list.push({ dateStr, label, subLabel, isToday, isTomorrow });
    }
    return list;
  }, []);

  // Primary Selection States
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedTime, setSelectedTime] = useState<string>('14:00');
  const [selectedTable, setSelectedTable] = useState<TableWithAvailability | null>(null);

  // Customer input fields
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [guestCount, setGuestCount] = useState<number>(4);
  const [notes, setNotes] = useState<string>('');

  // Table availability & schedule from database
  const [tables, setTables] = useState<TableWithAvailability[]>(() => {
    if (tablesProp && tablesProp.length > 0) {
      return tablesProp.map(t => ({
        ...t,
        status: 'AVAILABLE' as const
      }));
    }
    return DEFAULT_FALLBACK_TABLES;
  });

  const [daySchedule, setDaySchedule] = useState<ScheduleSlot[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('Baru saja');

  // Review modal state
  const [showReviewModal, setShowReviewModal] = useState<boolean>(false);

  const formContainerRef = useRef<HTMLDivElement>(null);
  const calendarInputRef = useRef<HTMLInputElement>(null);
  const customerNameInputRef = useRef<HTMLInputElement>(null);

  const adminWhatsApp = settings?.admin_whatsapp || '085181959275';

  // Load dynamic sessions from DB
  const loadSessionsData = async () => {
    try {
      const data = await api.getPublicSessions();
      if (Array.isArray(data) && data.length > 0) {
        setSessions(data);
      }
    } catch (_) {}
  };

  useEffect(() => {
    loadSessionsData();
  }, []);

  // Compute active sessions to display in matrix
  const displaySessions = useMemo<PlaySession[]>(() => {
    if (sessions && sessions.length > 0) {
      return sessions.filter(s => s.status === 'ACTIVE');
    }
    if (daySchedule && daySchedule.length > 0) {
      return daySchedule.map(s => ({
        session_id: s.session_id || `ses-${s.time}`,
        session_name: s.session_name || `Sesi ${s.time}`,
        start_time: s.start_time || s.time,
        end_time: s.end_time || formatSlotTime(s.time).split(' - ')[1] || '12:00',
        status: 'ACTIVE' as const,
        created_at: '',
        updated_at: ''
      }));
    }
    return STANDARD_TIME_SLOTS.map((t, idx) => ({
      session_id: `ses-0${idx + 1}`,
      session_name: `Sesi ${idx + 1}`,
      start_time: t,
      end_time: formatSlotTime(t).split(' - ')[1] || '12:00',
      status: 'ACTIVE' as const,
      created_at: '',
      updated_at: ''
    }));
  }, [sessions, daySchedule]);

  // Sync tables from props if provided
  useEffect(() => {
    if (tablesProp && tablesProp.length > 0) {
      setTables(prev => {
        return tablesProp.map(tp => {
          const match = prev.find(p => p.id === tp.id);
          return {
            ...tp,
            status: match?.status || 'AVAILABLE'
          };
        });
      });
    }
  }, [tablesProp]);

  // Auto-initialize selectedTable to first active table if none is selected
  useEffect(() => {
    if (!selectedTable && tables.length > 0) {
      if (preselectedTableId) {
        const match = tables.find(t => t.id === preselectedTableId);
        if (match) {
          setSelectedTable(match);
          setGuestCount(match.capacity || 4);
          return;
        }
      }
      setSelectedTable(tables[0]);
      setGuestCount(tables[0].capacity || 4);
    }
  }, [tables, preselectedTableId, selectedTable]);

  // Handle preselected table ID from props
  useEffect(() => {
    if (preselectedTableId && tables.length > 0) {
      const match = tables.find(t => t.id === preselectedTableId);
      if (match) {
        setSelectedTable(match);
        setGuestCount(match.capacity || 4);
      }
    }
  }, [preselectedTableId, tables]);

  // Fetch full schedule matrix for selected date from real database
  const fetchScheduleAndAvailability = async (isSilent = false) => {
    if (!selectedDate) return;
    if (!isSilent) setLoadingSchedule(true);
    setConflictError(null);

    try {
      const [schedData, availData] = await Promise.all([
        api.getSchedule(selectedDate),
        api.getAvailability(selectedDate, selectedSessions[0]?.start_time || selectedTime)
      ]);

      if (Array.isArray(schedData)) {
        setDaySchedule(schedData);
      }

      if (Array.isArray(availData) && availData.length > 0) {
        setTables(availData);

        // Keep current selected table active
        if (selectedTable) {
          const fresh = availData.find(t => t.id === selectedTable.id);
          if (fresh) {
            setSelectedTable(fresh);
          }
        }

        // Verify if any selectedSessions became unavailable
        if (selectedTable && selectedSessions.length > 0 && Array.isArray(schedData)) {
          const validSessions = selectedSessions.filter(s => {
            const slot = schedData.find(sd => 
              (sd.session_id && sd.session_id === s.session_id) || 
              sd.time === s.start_time
            );
            if (!slot) return true;
            const tbl = slot.tables.find(t => t.table_id === selectedTable.id);
            return tbl ? tbl.status === 'AVAILABLE' : true;
          });

          if (validSessions.length !== selectedSessions.length) {
            setSelectedSessions(validSessions);
            if (validSessions.length === 0) {
              setSelectedTable(null);
            }
          }
        }
      }

      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      setLastRefreshedAt(timeStr);
    } catch (err: any) {
      console.warn('[BookingSection] Notice fetching schedule:', err);
    } finally {
      if (!isSilent) setLoadingSchedule(false);
    }
  };

  const latestRefreshRef = useRef<{
    fetchSchedule: (isSilent?: boolean) => Promise<void>;
    loadSessions: () => Promise<void>;
  }>({
    fetchSchedule: async () => {},
    loadSessions: async () => {}
  });

  latestRefreshRef.current = {
    fetchSchedule: fetchScheduleAndAvailability,
    loadSessions: loadSessionsData
  };

  // Trigger fetch when date changes
  useEffect(() => {
    fetchScheduleAndAvailability();
  }, [selectedDate]);

  // Supabase Realtime + Live synchronization for instant multi-device updates (single persistent channel)
  useEffect(() => {
    const unsubscribe = api.subscribeToReservations((payload) => {
      if (payload?.table === 'sessions') {
        latestRefreshRef.current.loadSessions();
      }
      latestRefreshRef.current.fetchSchedule(true);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Check status of a specific table at a specific session from daySchedule
  const getSlotStatus = (tableId: string, session: PlaySession): 'AVAILABLE' | 'PENDING' | 'BOOKED' => {
    if (!daySchedule || daySchedule.length === 0) return 'AVAILABLE';
    const slot = daySchedule.find(s => 
      (s.session_id && s.session_id === session.session_id) || 
      s.time === session.start_time
    );
    if (!slot) return 'AVAILABLE';
    const tbl = slot.tables.find(t => t.table_id === tableId);
    return tbl?.status || 'AVAILABLE';
  };

  // Sorted list of chosen sessions
  const sortedSelectedSessions = useMemo<PlaySession[]>(() => {
    return [...selectedSessions].sort((a, b) => {
      const [aH, aM] = a.start_time.split(':').map(Number);
      const [bH, bM] = b.start_time.split(':').map(Number);
      return (aH * 60 + (aM || 0)) - (bH * 60 + (bM || 0));
    });
  }, [selectedSessions]);

  const earliestStartTime = sortedSelectedSessions[0]?.start_time || '10:00';
  const latestEndTime = sortedSelectedSessions[sortedSelectedSessions.length - 1]?.end_time || '11:00';
  const totalDurationHours = sortedSelectedSessions.length;
  const selectedSlotStrings = useMemo(() => {
    return sortedSelectedSessions.map(s => `${s.start_time}–${s.end_time}`);
  }, [sortedSelectedSessions]);
  const jamDisplay = `${earliestStartTime}–${latestEndTime}`;

  // Handle clicking a specific time slot for a table from matrix
  const handleSelectSlot = (table: TableWithAvailability, session: PlaySession) => {
    const status = getSlotStatus(table.id, session);
    const sessionLabel = `${session.session_name || `${session.start_time}–${session.end_time}`} (${session.start_time}–${session.end_time} WIB)`;

    if (status === 'BOOKED') {
      onErrorToast(`Slot ${sessionLabel} untuk ${table.name} sudah terisi (BOOKED). Silakan pilih slot hijau (AVAILABLE) lainnya.`);
      return;
    }
    if (status === 'PENDING') {
      onErrorToast(`Slot ${sessionLabel} untuk ${table.name} sedang dalam proses konfirmasi (PENDING). Silakan pilih slot yang berstatus AVAILABLE.`);
      return;
    }

    setConflictError(null);

    // If changing table, start new selection on that table
    if (!selectedTable || selectedTable.id !== table.id) {
      setSelectedTable(table);
      setSelectedSessions([session]);
      setSelectedTime(session.start_time);
      setGuestCount(table.capacity || 4);
      return;
    }

    // Same table: check if session is already selected
    const isAlreadySelected = selectedSessions.some(
      s => s.session_id === session.session_id || (s.start_time === session.start_time && s.end_time === session.end_time)
    );

    if (isAlreadySelected) {
      if (selectedSessions.length > 1) {
        // Toggle off this slot
        const filtered = selectedSessions.filter(
          s => !(s.session_id === session.session_id || (s.start_time === session.start_time && s.end_time === session.end_time))
        );
        setSelectedSessions(filtered);
      } else {
        // Deselect table and all slots
        setSelectedSessions([]);
        setSelectedTable(null);
      }
    } else {
      // Add slot to selection
      const updated = [...selectedSessions, session];
      updated.sort((a, b) => {
        const [aH, aM] = a.start_time.split(':').map(Number);
        const [bH, bM] = b.start_time.split(':').map(Number);
        return (aH * 60 + (aM || 0)) - (bH * 60 + (bM || 0));
      });
      setSelectedSessions(updated);
    }
  };

  // Open native calendar picker
  const handleOpenCalendar = () => {
    if (calendarInputRef.current) {
      calendarInputRef.current.showPicker?.();
      calendarInputRef.current.focus();
    }
  };

  // Pre-submit validation
  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictError(null);

    if (!selectedDate) {
      onErrorToast('Silakan pilih Tanggal bermain.');
      return;
    }
    if (!selectedTable || selectedSessions.length === 0) {
      onErrorToast('Silakan pilih salah satu atau beberapa slot jam meja yang berstatus AVAILABLE.');
      return;
    }
    if (!customerName.trim()) {
      onErrorToast('Silakan isi Nama lengkap Anda.');
      return;
    }
    if (!customerPhone.trim()) {
      onErrorToast('Silakan isi nomor WhatsApp Anda.');
      return;
    }
    if (!guestCount || guestCount < 1) {
      onErrorToast('Jumlah orang minimal 1.');
      return;
    }
    if (guestCount > (selectedTable.capacity || 6)) {
      onErrorToast(`Jumlah orang melebihi kapasitas ${selectedTable.name} (maks. ${selectedTable.capacity} orang).`);
      return;
    }

    setShowReviewModal(true);
  };

  // Submit reservation and trigger WhatsApp (Strict Anti-Double Booking validation enforced)
  const handleConfirmBooking = async () => {
    if (!selectedTable || selectedSessions.length === 0) return;
    setSubmitting(true);
    setConflictError(null);

    try {
      const res = await api.createReservation({
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        reservation_date: selectedDate,
        reservation_time: earliestStartTime,
        session_id: sortedSelectedSessions[0]?.session_id,
        start_time: earliestStartTime,
        end_time: latestEndTime,
        session_name: `${totalDurationHours} Jam Bermain`,
        selected_slots: selectedSlotStrings,
        duration_hours: totalDurationHours,
        table_id: selectedTable.id,
        guest_count: guestCount,
        notes: notes.trim()
      });

      setShowReviewModal(false);

      const targetWaUrl = res.whatsappUrl || res.fallbackWhatsappUrl || `https://api.whatsapp.com/send?phone=6285181959275`;

      // Trigger success callback to show reservation success details
      onBookingSuccess(res.reservation, targetWaUrl);

      // Attempt to launch WhatsApp
      const isMobile = typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      try {
        if (isMobile) {
          window.location.href = targetWaUrl;
        } else {
          const win = window.open(targetWaUrl, '_blank');
          if (!win) {
            window.location.href = targetWaUrl;
          }
        }
      } catch (_) {}

      // Reset form fields
      setCustomerName('');
      setCustomerPhone('');
      setNotes('');
      setSelectedTable(null);
      setSelectedSessions([]);

      // Refresh schedule immediately to reflect new status
      fetchScheduleAndAvailability();
    } catch (err: any) {
      console.error('[BookingSection] Submission caught error:', err);
      setShowReviewModal(false);

      const errMsg = err?.message || 'Maaf, meja ini baru saja dipesan oleh customer lain. Silakan pilih meja atau waktu lainnya.';
      setConflictError(errMsg);
      onErrorToast(errMsg);

      // Refresh table availability to show new status
      fetchScheduleAndAvailability();
    } finally {
      setSubmitting(false);
    }
  };

  // Check if selectedDate is outside the 7 quick dates
  const isCustomDateSelected = useMemo(() => {
    return !quickDates.some(q => q.dateStr === selectedDate);
  }, [quickDates, selectedDate]);

  return (
    <section id="schedule-section" className="py-8 sm:py-12 md:py-16 bg-[#0b0f17] border-b border-slate-800 text-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ========================================================================= */}
        {/* 1. TOP HEADER: TABLE AVAILABILITY & SCHEDULE (PRIORITAS JADWAL MEJA)      */}
        {/* ========================================================================= */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold uppercase tracking-wider mb-3 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>TABLE AVAILABILITY & SCHEDULE</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-100 tracking-tight">
            JADWAL MEJA HARI INI & MENDATANG
          </h1>
          <p className="font-serif text-base sm:text-xl text-amber-400/90 font-medium mt-1">
            Ketersediaan 5 Meja Otomatis Elektrik Epic Mahjong Alam Sutera
          </p>
          <p className="text-slate-400 text-xs sm:text-sm mt-2 max-w-2xl mx-auto leading-relaxed">
            Pilih tanggal di bawah untuk melihat jam kosong tiap meja secara real-time. Klik pada slot hijau (<span className="text-emerald-400 font-bold">AVAILABLE</span>) untuk langsung melakukan reservasi tanpa antre.
          </p>
        </div>

        {/* Anti-Double Booking Conflict Error Alert Banner */}
        {conflictError && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm flex items-start gap-3 shadow-lg animate-in fade-in">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <strong className="font-semibold block text-rose-200">Reservasi Meja Tidak Tersedia:</strong>
              <span>{conflictError}</span>
            </div>
            <button
              onClick={() => setConflictError(null)}
              className="text-xs px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 2. DATE SELECTOR BAR (HARI INI, BESOK, TANGGAL MENDATANG & LIHAT KALENDER) */}
        {/* ========================================================================= */}
        <div className="bg-[#111724] border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  PILIH TANGGAL BERMAIN
                </span>
                <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  {formatIndoDate(selectedDate)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Default menampilkan jadwal <strong>HARI INI</strong>. Pilih tanggal untuk melihat jadwal mendatang.
              </p>
            </div>

            {/* Live refresh indicator and button */}
            <div className="flex items-center gap-2 self-end sm:self-auto text-xs">
              <span className="text-[10px] text-slate-400 hidden md:inline">
                Update terakhir: {lastRefreshedAt}
              </span>
              <button
                type="button"
                onClick={() => fetchScheduleAndAvailability(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition-all cursor-pointer font-medium"
                title="Segarkan jadwal dari database"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loadingSchedule ? 'animate-spin' : ''}`} />
                <span>Segarkan Jadwal</span>
              </button>
            </div>
          </div>

          {/* Quick Date Pills Horizontal Scrollable */}
          <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-700">
            {quickDates.map(item => {
              const isSelected = selectedDate === item.dateStr;
              return (
                <button
                  key={item.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(item.dateStr)}
                  className={`shrink-0 flex flex-col items-center justify-center py-2.5 px-3.5 sm:px-4 rounded-xl border text-center transition-all cursor-pointer min-w-[92px] ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20 ring-2 ring-amber-400/50'
                      : 'bg-[#161f30] border-slate-700 text-slate-300 hover:border-slate-600 hover:bg-[#1b273d]'
                  }`}
                >
                  <span className={`text-[10px] font-bold tracking-wider uppercase ${isSelected ? 'text-slate-950 font-black' : 'text-amber-400'}`}>
                    {item.subLabel}
                  </span>
                  <span className={`text-xs sm:text-sm font-extrabold mt-0.5 ${isSelected ? 'text-slate-950' : 'text-slate-100'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}

            {/* Custom Date Pill (If selected via Calendar outside 7 days) */}
            {isCustomDateSelected && (
              <div className="shrink-0 flex flex-col items-center justify-center py-2.5 px-3.5 rounded-xl bg-amber-500 text-slate-950 border border-amber-400 shadow-md ring-2 ring-amber-400/50 min-w-[100px]">
                <span className="text-[10px] font-black uppercase text-slate-950">
                  TANGGAL LAIN
                </span>
                <span className="text-xs font-extrabold mt-0.5 text-slate-950">
                  {formatIndoDate(selectedDate)}
                </span>
              </div>
            )}

            {/* Button: LIHAT KALENDER */}
            <div className="relative shrink-0">
              <input
                ref={calendarInputRef}
                type="date"
                min={todayStr}
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                  }
                }}
                className="absolute inset-0 opacity-0 pointer-events-auto cursor-pointer w-full h-full z-10"
                aria-label="Pilih tanggal dari kalender"
              />
              <button
                type="button"
                onClick={handleOpenCalendar}
                className="flex items-center gap-2 py-3 px-4 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                <CalendarDays className="w-4 h-4 text-amber-400" />
                <span>PILIH TANGGAL</span>
              </button>
            </div>
          </div>

          {/* Status Legend Bar */}
          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 sm:gap-4 flex-wrap font-semibold">
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-500/50" />
                <span>AVAILABLE (Tersedia)</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span>PENDING (Menunggu Konfirmasi)</span>
              </div>
              <div className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span>BOOKED (Terkonfirmasi)</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Tabel Matriks Ketersediaan 5 Meja</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. TABEL MATRIKS JADWAL 5 MEJA (REALTIME DATABASE)                        */}
        {/* ========================================================================= */}
        <div className="mb-10">
          
          {/* Active selection helper notice */}
          {selectedTable && selectedSessions.length > 0 ? (
            <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-amber-500/20 via-[#161f30] to-[#121927] border border-amber-400/50 text-slate-100 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in shadow-md">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-bold text-amber-300 uppercase tracking-wide">
                    Slot Terpilih: <strong className="text-white text-sm sm:text-base">{selectedTable.name}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow-sm">
                    {totalDurationHours} Jam Bermain
                  </span>
                </div>
                <div className="text-xs text-slate-300 flex items-center gap-2 flex-wrap">
                  <span>Tanggal: <strong className="text-slate-100">{formatIndoDate(selectedDate)}</strong></span>
                  <span>•</span>
                  <span>Jam: <strong className="text-amber-400 font-mono font-bold">{jamDisplay} WIB</strong></span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[11px] text-slate-400 font-semibold">Slot Dipilih:</span>
                  {sortedSelectedSessions.map(s => (
                    <span key={s.session_id || s.start_time} className="px-2 py-0.5 rounded-md bg-[#162032] border border-amber-400/40 text-amber-300 font-mono text-[11px] font-bold">
                      {s.start_time}–{s.end_time}
                    </span>
                  ))}
                  <span className="text-[10px] text-slate-400 italic">
                    (Klik slot lagi untuk menambah / mengurangi jam)
                  </span>
                </div>
              </div>
              <a
                href="#booking-form-card"
                onClick={(e) => {
                  e.preventDefault();
                  formContainerRef.current?.scrollIntoView({ behavior: 'smooth' });
                  customerNameInputRef.current?.focus();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer transition-colors shadow-md shrink-0 self-start sm:self-auto"
              >
                <span>Lanjut Isi Data Reservasi ↓</span>
                <ChevronRight className="w-4 h-4" />
              </a>
            </div>
          ) : (
            <div className="mb-4 text-xs text-slate-400 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Klik pada kotak hijau (<strong className="text-emerald-400 font-bold">AVAILABLE</strong>) di Tabel Matriks untuk memilih jam. Anda dapat memilih <strong>lebih dari 1 jam</strong> sekaligus.</span>
            </div>
          )}

          {/* TABEL MATRIKS 5 MEJA */}
          <div className="bg-[#111724] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[720px]">
                <thead className="bg-[#172030] text-xs uppercase tracking-wider text-slate-300 border-b border-slate-800">
                  <tr>
                    <th className="py-4 px-5 font-bold text-amber-400 flex items-center gap-2 whitespace-nowrap bg-[#172030]">
                      <Clock className="w-4 h-4 text-amber-400" />
                      <span>JAM BERMAIN</span>
                    </th>
                    {tables.map(table => (
                      <th key={table.id} className="py-4 px-3 font-bold text-center border-l border-slate-800/80">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-slate-100 font-serif text-sm tracking-wide">{table.name}</span>
                          {table.id === 'tbl-05' && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              VIP
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-medium text-slate-400 mt-0.5 flex items-center justify-center gap-1">
                          <Users className="w-3 h-3 text-amber-400" />
                          <span>{getTableCapacityLabel(table.capacity, table.id)}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {displaySessions.map(session => {
                    const sessionRangeText = `${session.start_time} – ${session.end_time}`;
                    return (
                      <tr key={session.session_id || session.start_time} className="hover:bg-[#141b2b] transition-colors">
                        <td className="py-3.5 px-5 font-bold text-slate-200 whitespace-nowrap bg-[#111724]/70">
                          <div className="font-mono text-sm sm:text-base font-extrabold text-amber-300 tracking-tight">
                            {sessionRangeText}
                          </div>
                          {session.session_name && (
                            <div className="text-[11px] text-slate-400 mt-0.5 font-normal">
                              {session.session_name}
                            </div>
                          )}
                        </td>

                        {tables.map(table => {
                          const status = getSlotStatus(table.id, session);
                          const isSelected = selectedTable?.id === table.id && 
                            selectedSessions.some(
                              s => s.session_id === session.session_id || (s.start_time === session.start_time && s.end_time === session.end_time)
                            );
                          const sessionLabel = `${session.session_name || sessionRangeText} (${sessionRangeText} WIB)`;

                          if (status === 'AVAILABLE') {
                            return (
                              <td key={table.id} className="py-2.5 px-2.5 text-center border-l border-slate-800/60">
                                <button
                                  type="button"
                                  onClick={() => handleSelectSlot(table, session)}
                                  className={`w-full py-2.5 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                                    isSelected
                                      ? 'bg-amber-400 text-slate-950 font-black shadow-lg ring-2 ring-amber-300'
                                      : 'bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 hover:border-emerald-400 shadow-sm'
                                  }`}
                                  title={isSelected ? `Slot ${table.name} [ ${sessionRangeText} ] Terpilih. Klik untuk batal.` : `Pilih ${table.name} [ ${sessionRangeText} ]`}
                                >
                                  {isSelected ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                                      <span>TERPILIH</span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                      <span>AVAILABLE</span>
                                    </>
                                  )}
                                </button>
                              </td>
                            );
                          }

                          if (status === 'PENDING') {
                            return (
                              <td key={table.id} className="py-2.5 px-2.5 text-center border-l border-slate-800/60">
                                <button
                                  type="button"
                                  onClick={() => onErrorToast(`Slot ${sessionLabel} di ${table.name} sedang dalam proses konfirmasi.`)}
                                  className="w-full py-2.5 px-2.5 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-400/90 border border-amber-500/25 cursor-not-allowed opacity-80 flex items-center justify-center gap-1"
                                  title="Menunggu konfirmasi admin"
                                >
                                  <Clock className="w-3 h-3 text-amber-400/70" />
                                  <span>PENDING</span>
                                </button>
                              </td>
                            );
                          }

                          return (
                            <td key={table.id} className="py-2.5 px-2.5 text-center border-l border-slate-800/60">
                              <button
                                type="button"
                                onClick={() => onErrorToast(`Slot ${sessionLabel} di ${table.name} sudah terisi penuh (BOOKED).`)}
                                className="w-full py-2.5 px-2.5 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-400/80 border border-rose-500/20 cursor-not-allowed opacity-75 flex items-center justify-center gap-1"
                                title="Slot sudah terisi penuh"
                              >
                                <Lock className="w-3 h-3 text-rose-400/60" />
                                <span className="line-through text-slate-400 font-mono text-[11px]">{session.start_time}</span>
                                <span>BOOKED</span>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Table Footer Guide */}
            <div className="p-3.5 bg-[#0e131d] border-t border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-400 px-5">
              <span className="text-[11px] sm:text-xs text-slate-400">
                * Geser tabel ke kanan/kiri jika melihat melalui layar HP
              </span>
              <span className="text-amber-400 font-semibold text-[11px] sm:text-xs">
                Klik tombol hijau AVAILABLE untuk booking langsung
              </span>
            </div>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* 4. BOOKING FORM (LANGSUNG TERHUBUNG KE JADWAL DI ATAS)                     */}
        {/* ========================================================================= */}
        <div 
          ref={formContainerRef} 
          id="booking-form-card" 
          className="bg-[#111724] border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl relative"
        >
          <div className="flex items-center justify-between flex-wrap gap-3 pb-4 border-b border-slate-800 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center font-bold text-amber-400 text-xs">
                ✓
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-100">
                  FORMULIR RESERVASI MEJA
                </h2>
                <p className="text-xs text-slate-400">
                  {selectedTable 
                    ? `Slot jadwal telah terpilih otomatis. Lengkapi data pemesan di bawah untuk konfirmasi.`
                    : 'Pilih slot hijau (AVAILABLE) pada jadwal di atas untuk mengisi formulir ini.'
                  }
                </p>
              </div>
            </div>

            {selectedTable && (
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('schedule-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>Ubah Slot di Jadwal ↑</span>
              </button>
            )}
          </div>

          {!selectedTable ? (
            /* Banner if no slot clicked yet */
            <div className="py-12 text-center bg-[#0d121c] border border-dashed border-slate-800 rounded-xl px-4">
              <Info className="w-10 h-10 text-amber-400 mx-auto mb-3 opacity-80" />
              <h4 className="text-base text-slate-100 font-bold">Belum Ada Meja & Jam yang Dipilih</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto leading-relaxed">
                Silakan lihat jadwal meja di atas, lalu klik salah satu slot waktu yang berstatus <strong className="text-emerald-400 font-bold">AVAILABLE</strong> (kotak hijau).
              </p>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('schedule-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-4 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md transition-all"
              >
                Lihat Jadwal Meja di Atas ↑
              </button>
            </div>
          ) : (
            /* Active pre-filled reservation form */
            <form onSubmit={handleOpenReview} className="space-y-6">
              
              {/* RINGKASAN PILIHAN JADWAL SEBELUM MENGISI DATA BOOKING */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-[#182338] to-[#121927] border-2 border-amber-400/50 shadow-xl text-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-700/60 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center text-xs shadow">
                      ✓
                    </span>
                    <div>
                      <h4 className="font-serif font-black text-slate-100 text-sm sm:text-base tracking-wide uppercase">
                        RINGKASAN PILIHAN ANDA
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Slot terkunci otomatis. Lengkapi formulir di bawah ini untuk mengirimkan reservasi ke WhatsApp Admin.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 font-bold text-xs self-start sm:self-auto">
                    <span>🟡</span>
                    <span>SELECTED</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#0f141f]/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider block">PILIHAN MEJA</span>
                    <span className="text-base font-serif font-black text-amber-300 block">{selectedTable.name}</span>
                    <span className="text-[11px] text-slate-400">{getTableCapacityLabel(selectedTable.capacity, selectedTable.id)}</span>
                  </div>

                  <div className="bg-[#0f141f]/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider block">TANGGAL RESERVASI</span>
                    <span className="text-base font-bold text-slate-100 block">{formatIndoDate(selectedDate)}</span>
                    <span className="text-[11px] text-slate-400 font-mono">{selectedDate}</span>
                  </div>

                  <div className="bg-[#0f141f]/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider block">JAM BERMAIN</span>
                    <span className="text-base font-mono font-black text-amber-400 block">
                      [ {jamDisplay} WIB ]
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {totalDurationHours} Jam Bermain ({selectedSlotStrings.length} slot terpilih)
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                
                {/* Nama Customer */}
                <div className="space-y-1.5">
                  <label htmlFor="customer_name" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Nama Pemesan <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      ref={customerNameInputRef}
                      id="customer_name"
                      type="text"
                      required
                      placeholder="Contoh: Budi Santoso"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-[#161f30] border border-slate-700 rounded-xl pl-10 pr-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                </div>

                {/* Nomor WhatsApp */}
                <div className="space-y-1.5">
                  <label htmlFor="customer_phone" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Nomor WhatsApp <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Phone className="w-4 h-4" />
                    </div>
                    <input
                      id="customer_phone"
                      type="tel"
                      required
                      placeholder="Contoh: 081234567890"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full bg-[#161f30] border border-slate-700 rounded-xl pl-10 pr-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Konfirmasi reservasi dan tiket akan dikirimkan ke nomor WhatsApp ini.
                  </p>
                </div>

                {/* Rincian Otomatis: Tanggal, Meja, Sesi, Jam Mulai & Jam Selesai */}
                <div className="md:col-span-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Rincian Jadwal Terpilih Otomatis (Terkunci)</span>
                    </label>
                    <span className="text-[11px] text-emerald-400 font-medium hidden sm:inline">
                      ✓ Tidak perlu memilih ulang meja atau jam
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 p-3.5 rounded-xl bg-[#141b2b] border border-slate-800">
                    {/* Tanggal */}
                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                        <CalendarIcon className="w-3 h-3 text-amber-400" />
                        <span>Tanggal</span>
                      </span>
                      <div className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                        {formatIndoDate(selectedDate)}
                      </div>
                    </div>

                    {/* Meja */}
                    <div className="space-y-0.5 border-l border-slate-800/80 pl-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Meja
                      </span>
                      <div className="text-xs sm:text-sm font-bold text-amber-300 truncate">
                        {selectedTable.name}
                      </div>
                    </div>

                    {/* Durasi */}
                    <div className="space-y-0.5 border-l border-slate-800/80 pl-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                        <Clock className="w-3 h-3 text-amber-400" />
                        <span>Durasi</span>
                      </span>
                      <div className="text-xs sm:text-sm font-bold text-amber-400 truncate">
                        {totalDurationHours} Jam Bermain
                      </div>
                    </div>

                    {/* Jam Mulai */}
                    <div className="space-y-0.5 border-l border-slate-800/80 pl-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Jam Mulai
                      </span>
                      <div className="text-xs sm:text-sm font-mono font-bold text-slate-100">
                        {earliestStartTime} WIB
                      </div>
                    </div>

                    {/* Jam Selesai */}
                    <div className="space-y-0.5 border-l border-slate-800/80 pl-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Jam Selesai
                      </span>
                      <div className="text-xs sm:text-sm font-mono font-bold text-slate-100">
                        {latestEndTime} WIB
                      </div>
                    </div>
                  </div>
                </div>

                {/* Jumlah Orang & Catatan */}
                <div className="space-y-1.5">
                  <label htmlFor="guest_count" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Jumlah Orang / Pemain <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="guest_count"
                    type="number"
                    min={1}
                    max={selectedTable.capacity || 6}
                    required
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="w-full bg-[#161f30] border border-slate-700 rounded-xl px-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-amber-500 font-bold"
                  />
                  <span className="text-[11px] text-slate-400">
                    Kapasitas meja: {getTableCapacityLabel(selectedTable.capacity, selectedTable.id)}
                  </span>
                </div>

                {/* Catatan (Opsional) */}
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="notes" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Catatan Khusus (Opsional)
                  </label>
                  <div className="relative">
                    <div className="absolute top-3.5 left-3.5 pointer-events-none text-slate-500">
                      <FileText className="w-4 h-4" />
                    </div>
                    <textarea
                      id="notes"
                      rows={2}
                      placeholder="Contoh: Request air mineral dingin, panduan bagi pemula mahjong..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full bg-[#161f30] border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800">
                <div className="text-xs text-slate-400">
                  Admin WhatsApp: <strong className="text-emerald-400 font-mono">{adminWhatsApp}</strong>
                </div>

                <button
                  id="btn-periksa-reservasi"
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-sm tracking-wide shadow-lg shadow-amber-500/20 cursor-pointer transition-all"
                >
                  <span>PERIKSA RESERVASI ANDA</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>

      </div>

      {/* ========================================================================= */}
      {/* 5. REVIEW BOOKING MODAL (SEBELUM SUBMIT)                                  */}
      {/* ========================================================================= */}
      {showReviewModal && selectedTable && (
        <div id="booking-review-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121824] border border-amber-500/40 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl text-slate-100 relative">
            
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#172030] border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-serif tracking-widest text-xs font-bold text-amber-400 uppercase">EPIC MAHJONG</span>
                <h3 className="text-lg font-extrabold text-slate-100">PERIKSA RESERVASI ANDA</h3>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
                Menunggu Konfirmasi
              </span>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 text-sm">
              <div className="p-4 rounded-xl bg-[#0b0f17] border border-slate-800 space-y-2.5 text-xs sm:text-sm font-sans">
                
                <div className="text-center pb-3 border-b border-slate-800/80">
                  <div className="font-serif font-black text-amber-400 text-lg">EPIC MAHJONG</div>
                  <div className="font-serif font-bold text-slate-100 text-base">{selectedTable.name}</div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {formatIndoDate(selectedDate)} • {jamDisplay} WIB ({totalDurationHours} Jam)
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold mt-0.5">
                    {guestCount} Players • Slot Terverifikasi Tersedia
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">Nama Pemesan:</span>
                    <span className="text-slate-100 font-semibold">{customerName}</span>
                  </div>

                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">WhatsApp:</span>
                    <span className="text-slate-100 font-mono font-medium">{customerPhone}</span>
                  </div>

                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">Meja:</span>
                    <span className="text-amber-300 font-bold">{selectedTable.name}</span>
                  </div>

                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">Tanggal:</span>
                    <span className="text-slate-100 font-semibold">{formatIndoDate(selectedDate)}</span>
                  </div>

                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">Jam:</span>
                    <span className="text-amber-400 font-mono font-bold">{jamDisplay} WIB</span>
                  </div>

                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">Durasi:</span>
                    <span className="text-emerald-400 font-bold">{totalDurationHours} Jam</span>
                  </div>

                  {selectedSlotStrings.length > 0 && (
                    <div className="flex justify-between py-1 border-b border-slate-800/40">
                      <span className="text-slate-400">Slot Dipilih:</span>
                      <span className="text-amber-300 font-mono text-xs">{selectedSlotStrings.join(', ')}</span>
                    </div>
                  )}

                  <div className="flex justify-between py-1 border-b border-slate-800/40">
                    <span className="text-slate-400">Catatan:</span>
                    <span className="text-slate-300 italic">{notes.trim() || '-'}</span>
                  </div>

                  <div className="flex justify-between pt-1">
                    <span className="text-slate-400">Status Awal:</span>
                    <span className="text-amber-400 font-bold">Menunggu Konfirmasi (PENDING)</span>
                  </div>
                </div>
              </div>

              {/* Anti-Double Booking Note */}
              <div className="text-[11px] text-slate-400 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800">
                Sistem database akan memvalidasi slot meja secara real-time. Jika slot telah diambil customer lain beberapa detik lalu, sistem akan memberitahukan Anda.
              </div>
            </div>

            {/* Modal Actions */}
            <div className="px-6 py-4 bg-[#172030] border-t border-slate-800 flex flex-col sm:flex-row items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowReviewModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold cursor-pointer"
              >
                Ubah Data
              </button>

              <button
                id="btn-konfirmasi-reservasi"
                type="button"
                disabled={submitting}
                onClick={handleConfirmBooking}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs tracking-wider shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>MEMVALIDASI KE DATABASE...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>KONFIRMASI RESERVASI</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </section>
  );
};
