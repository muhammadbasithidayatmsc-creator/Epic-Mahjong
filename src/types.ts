// Active status flow: PENDING (customer booking) -> CONFIRMED (booked slot) or CANCELLED (freed slot)
// COMPLETED is retained in union strictly for safe backward compatibility with historical records
export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type ActionableReservationStatus = 'CONFIRMED' | 'CANCELLED';

export type TableAvailabilityStatus = 'AVAILABLE' | 'PENDING' | 'BOOKED';

export type UserRole = 'SUPER_ADMIN' | 'OWNER';

export type SessionStatus = 'ACTIVE' | 'INACTIVE';

export interface PlaySession {
  session_id: string;
  session_name: string;
  start_time: string; // HH:mm e.g. "10:00"
  end_time: string;   // HH:mm e.g. "12:00"
  status: SessionStatus;
  created_at: string;
  updated_at: string;
}

export interface MahjongTable {
  id: string;
  name: string;
  capacity: number;
  description: string;
  is_active: boolean;
  features?: string[];
  hourly_rate?: number; // Dynamic price per hour (IDR)
  created_at?: string;
  updated_at?: string;
}

export interface Reservation {
  id: string;
  booking_code: string;
  customer_name: string;
  customer_phone: string;
  reservation_date: string; // YYYY-MM-DD
  reservation_time: string; // HH:mm (e.g., "14:00")
  session_id?: string;
  session_name?: string;
  start_time?: string;
  end_time?: string;
  selected_slots?: string[]; // e.g. ["14:00–15:00", "15:00–16:00", "16:00–17:00"]
  duration_hours?: number;
  table_id: string;
  table_name?: string;
  guest_count: number;
  notes: string;
  status: ReservationStatus;
  nominal?: number;
  created_at: string;
  updated_at: string;
}

export interface BusinessSettings {
  business_name: string;
  location: string;
  admin_whatsapp: string;
  owner_whatsapp?: string;
  logo?: string;
  hero_image?: string;
  operating_hours?: string;
  time_slots: string[];
  updated_at: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  full_name: string;
  is_active?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface AuthState {
  token: string | null;
  user: UserProfile | null;
}

export interface TableWithAvailability extends MahjongTable {
  status: TableAvailabilityStatus;
  activeReservation?: {
    booking_code: string;
    customer_name?: string;
    status: ReservationStatus;
  };
}

export interface ScheduleSlot {
  time: string; // start_time or formatted time
  session_id?: string;
  session_name?: string;
  start_time?: string;
  end_time?: string;
  tables: {
    table_id: string;
    table_name: string;
    status: TableAvailabilityStatus;
    booking_code?: string;
  }[];
}
