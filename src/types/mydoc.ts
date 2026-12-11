export type UserRole = 'patient' | 'doctor';

export type PatientTab = 'home' | 'booking' | 'medcard' | 'profile';
export type DoctorTab = 'schedule' | 'patients' | 'protocol' | 'profile';

// MyDoc v1.1 appointment status codes
// 1 — Ожидание, 2 — Пришёл, 3 — Не пришёл, 4 — Подтвердил, 5 — Предоплата
export type JournalStatusCode = 1 | 2 | 3 | 4 | 5 | 0;

export interface ClinicBranch {
  id: number | string;
  name: string;
  shortName: string;
  director: string;
  bin: string;
  label: string;
}

export interface PatientRecord {
  id: number | string;
  fio: string;
  firstName: string;
  dob: string;
  age: number;
  gender: 'Муж.' | 'Жен.';
  iin: string;
  phone: string;
  branchId: number | string;
  address?: string;
}

export interface DoctorProfile {
  id: number | string;
  fullname: string;
  shortName: string;
  username?: string;
  specialty: string;
  rating: string;
  reviewCount: number;
  cost?: number;
  initials: string;
  branchIds: (number | string)[];
}

export interface MedicalService {
  id: number | string;
  catId?: number | string;
  category: string;
  title: string;
  durationMin: number;
  price: number;
  firstDate?: string;
}

export interface Appointment {
  id: number | string;
  patientId: number | string;
  patientName: string;
  masterId: number | string;
  doctorName: string;
  doctorShortName: string;
  doctorSpecialty: string;
  serviceIds: (number | string)[];
  serviceTitle: string;
  durationMin: number;
  price: number;
  branchId: number | string;
  dateKey: string; // YYYY-MM-DD (Asia/Almaty)
  dateLabel: string;
  timeSlot: string; // HH:MM
  timeRange: string; // HH:MM–HH:MM
  statusCode: JournalStatusCode;
  statusLabel: string;
  comment?: string;
}

export interface ProtocolDetailRow {
  label?: string;
  value: string;
}

export interface ProtocolDetailGroup {
  group_name: string;
  data: ProtocolDetailRow[] | string;
}

export interface ProtocolRecord {
  id: string;
  patientId: number | string;
  branchId?: number | string;
  patientName: string;
  date: string;
  doctorShortName: string;
  status: string;
  template: string;
  complaints: string;
  vitals: {
    bp: string;
    hr: string;
    temp: string;
  };
  diagnosis: string;
  recommendations: string;
  hasDigitalStamp: boolean;
  details?: ProtocolDetailGroup[];
  isLocalOnly?: boolean;
}

export interface FiscalReceipt {
  id: string;
  branchId: number | string;
  serviceTitle: string;
  amount: number;
  date: string;
  status: 'Оплачено' | 'Возврат' | 'В обработке';
  url?: string;
  fnNumber: string;
  fdNumber: string;
  fpCode: string;
  clinicName: string;
  clinicBin: string;
  kkmNumber: string;
  paymentMethod: string;
}

export interface ReferenceCountry {
  id: number | string;
  name: string;
}

export interface ReferencePatientSource {
  id: number | string;
  name: string;
}

export interface StoredSession {
  role: UserRole;
  patient?: PatientRecord;
  doctor?: DoctorProfile;
  activeBranchId: number | string;
}
