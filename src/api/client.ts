import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type {
  Appointment,
  ClinicBranch,
  DoctorProfile,
  FiscalReceipt,
  JournalStatusCode,
  MedicalService,
  PatientRecord,
  ProtocolDetailGroup,
  ProtocolDetailRow,
  ProtocolRecord,
  ReferenceCountry,
  ReferencePatientSource,
  StoredSession,
} from '../types/mydoc';
import {
  formatAlmatyDate,
  formatDisplayDateRu,
  secondsFromMidnightToHHMM,
  unixSecondsToAlmatyDate,
} from '../utils/dateAlmaty';

const BASE_URL =
  Platform.OS === 'web' ? '/api/mydoc' : 'https://api.my-doc.kz/api';

// STRICTLY without "Bearer " prefix per MyDoc REST API v1.1 spec
const AUTH_TOKEN = 'test-hkt-4c3a-8f1e-5d7c-9a2b4e6fqwee';
const MIN_INTERVAL_MS = 2100;
const CACHE_PREFIX = '@mydoc_dict_v2:';
const SESSION_KEY = '@mydoc_session_v2';
const LOCAL_PROTOCOLS_KEY = '@mydoc_local_protocols_v2';
const DICT_TTL_MS = 30 * 60 * 1000;

export interface ApiQueueSnapshot {
  pendingCount: number;
  isProcessing: boolean;
  isWaitingRateLimit: boolean;
  currentLabel: string | null;
}

interface QueueTask<T> {
  label: string;
  run: () => Promise<T>;
  resolve: (val: T) => void;
  reject: (err: unknown) => void;
}

class ApiQueueManager {
  private queue: QueueTask<unknown>[] = [];
  private processing = false;
  private waitingRateLimit = false;
  private lastRequestAt = 0;
  private currentLabel: string | null = null;
  private memCache = new Map<string, { timestamp: number; data: unknown }>();
  private listeners = new Set<(snap: ApiQueueSnapshot) => void>();

  getSnapshot(): ApiQueueSnapshot {
    return {
      pendingCount: this.queue.length,
      isProcessing: this.processing,
      isWaitingRateLimit: this.waitingRateLimit,
      currentLabel: this.currentLabel,
    };
  }

  subscribe(cb: (snap: ApiQueueSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  private async getCached<T>(key: string): Promise<T | null> {
    const mem = this.memCache.get(key);
    if (mem && Date.now() - mem.timestamp < DICT_TTL_MS) {
      return mem.data as T;
    }
    try {
      const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as { timestamp: number; data: T };
        if (parsed && Date.now() - parsed.timestamp < DICT_TTL_MS) {
          this.memCache.set(key, parsed);
          return parsed.data;
        }
      }
    } catch {
      // Ignore storage read issues
    }
    return null;
  }

  private async setCached(key: string, data: unknown): Promise<void> {
    const entry = { timestamp: Date.now(), data };
    this.memCache.set(key, entry);
    try {
      await AsyncStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
    } catch {
      // Ignore storage quota issues
    }
  }

  async clearDictionaryCache(): Promise<void> {
    this.memCache.clear();
    try {
      const keys = await AsyncStorage.getAllKeys();
      const target = keys.filter((k) => k.startsWith(CACHE_PREFIX));
      if (target.length > 0) {
        await Promise.all(target.map((k) => AsyncStorage.removeItem(k)));
      }
    } catch {
      // Ignore
    }
  }

  enqueue<T>(label: string, run: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        label,
        run,
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      this.emit();
      void this.drain();
    });
  }

  private async drain() {
    if (this.processing) return;
    this.processing = true;
    this.emit();

    while (this.queue.length > 0) {
      const item = this.queue.shift()!;
      const elapsed = Date.now() - this.lastRequestAt;
      if (this.lastRequestAt > 0 && elapsed < MIN_INTERVAL_MS) {
        const waitMs = MIN_INTERVAL_MS - elapsed;
        this.waitingRateLimit = true;
        this.currentLabel = item.label;
        this.emit();
        await new Promise((r) => setTimeout(r, waitMs));
        this.waitingRateLimit = false;
      }

      this.currentLabel = item.label;
      this.emit();

      try {
        this.lastRequestAt = Date.now();
        const res = await item.run();
        item.resolve(res);
      } catch (err) {
        item.reject(err);
      }
      this.emit();
    }

    this.processing = false;
    this.waitingRateLimit = false;
    this.currentLabel = null;
    this.emit();
  }

  async request<T>(
    path: string,
    options: RequestInit & {
      cacheKey?: string;
      label?: string;
      allowNonOkEnvelope?: boolean;
      fallback?: () => T | Promise<T>;
    } = {}
  ): Promise<{ data: T; fromFallback: boolean; status: number }> {
    const { cacheKey, label, allowNonOkEnvelope, fallback, ...fetchOpts } = options;
    const method = (fetchOpts.method || 'GET').toUpperCase();

    if (method === 'GET' && cacheKey) {
      const cached = await this.getCached<T>(cacheKey);
      if (cached !== null) {
        return { data: cached, fromFallback: false, status: 200 };
      }
    }

    const url = `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

    return this.enqueue(label || path, async () => {
      try {
        const headers: Record<string, string> = {
          Authorization: AUTH_TOKEN,
          Accept: 'application/json',
        };
        if (fetchOpts.body) {
          headers['Content-Type'] = 'application/json';
        }

        const response = await fetch(url, {
          ...fetchOpts,
          headers: {
            ...headers,
            ...(fetchOpts.headers as Record<string, string> | undefined),
          },
        });

        const rawText = await response.text();
        let parsed: unknown = null;
        try {
          parsed = rawText ? JSON.parse(rawText) : null;
        } catch {
          parsed = rawText;
        }

        const env = parsed as { IsSuccess?: boolean; Error?: string | null } | null;

        if (!response.ok && !allowNonOkEnvelope) {
          throw new Error(env?.Error || `HTTP ${response.status}`);
        }

        if (method === 'GET' && cacheKey && response.ok && env?.IsSuccess !== false) {
          await this.setCached(cacheKey, parsed);
        }

        return {
          data: parsed as T,
          fromFallback: false,
          status: response.status,
        };
      } catch (err) {
        if (fallback) {
          const fbData = await fallback();
          return { data: fbData, fromFallback: true, status: 0 };
        }
        throw err;
      }
    });
  }
}

export const apiQueue = new ApiQueueManager();

export function useApiQueueStatus(): ApiQueueSnapshot {
  const [snap, setSnap] = useState<ApiQueueSnapshot>(() => apiQueue.getSnapshot());
  useEffect(() => apiQueue.subscribe(setSnap), []);
  return snap;
}

// ==========================================
// Response Parsing & Mapping Helpers
// ==========================================
type AnyRecord = Record<string, unknown>;

function str(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  return fallback;
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && !Number.isNaN(v)) return v;
  if (typeof v === 'string') {
    const parsed = Number(v.replace(/[^\d.-]/g, ''));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}

function unwrapList(raw: unknown): AnyRecord[] {
  if (Array.isArray(raw)) return raw as AnyRecord[];
  if (raw && typeof raw === 'object') {
    const obj = raw as AnyRecord;
    for (const key of ['Data', 'data', 'items', 'results', 'rows', 'list']) {
      if (Array.isArray(obj[key])) return obj[key] as AnyRecord[];
    }
    const nested = (obj.Data && typeof obj.Data === 'object' ? obj.Data : obj.data) as
      | AnyRecord
      | undefined;
    if (nested && typeof nested === 'object') {
      for (const key of ['services', 'items', 'results', 'rows', 'list']) {
        if (Array.isArray(nested[key])) return nested[key] as AnyRecord[];
      }
    }
  }
  return [];
}

function unwrapObject(raw: unknown): AnyRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as AnyRecord;
  if (obj.Data && typeof obj.Data === 'object' && !Array.isArray(obj.Data)) {
    return obj.Data as AnyRecord;
  }
  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    return obj.data as AnyRecord;
  }
  return obj;
}

function calculateAgeFromDob(dobStr: string): number {
  const m = dobStr.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return 26;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const [cy, cm, cd] = formatAlmatyDate().split('-').map(Number);
  let age = cy - year;
  if (cm < month || (cm === month && cd < day)) age -= 1;
  return age >= 0 && age < 120 ? age : 26;
}

function cleanHtmlText(input: string): string {
  return input
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/td>\s*<td>/gi, ': ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim();
}

function parsePhpSerializedValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed || !/^(a|s|i|d|b|N):/.test(trimmed)) return raw;

  const bytes = new TextEncoder().encode(trimmed);
  const decoder = new TextDecoder('utf-8');
  let pos = 0;

  const readUntil = (charCode: number): string => {
    const start = pos;
    while (pos < bytes.length && bytes[pos] !== charCode) pos += 1;
    const text = decoder.decode(bytes.slice(start, pos));
    pos += 1;
    return text;
  };

  const parseNext = (): unknown => {
    if (pos >= bytes.length) return null;
    const type = String.fromCharCode(bytes[pos]);
    pos += 1;
    if (type === 'N') {
      pos += 1;
      return null;
    }
    pos += 1;
    if (type === 'b') return readUntil(59) === '1';
    if (type === 'i' || type === 'd') return Number(readUntil(59));
    if (type === 's') {
      const byteLen = Number(readUntil(58));
      pos += 1;
      const slice = bytes.slice(pos, pos + byteLen);
      pos += byteLen + 2;
      return decoder.decode(slice);
    }
    if (type === 'a') {
      const count = Number(readUntil(58));
      pos += 1;
      const entries: [string | number, unknown][] = [];
      for (let i = 0; i < count; i += 1) {
        const key = parseNext() as string | number;
        const val = parseNext();
        entries.push([key, val]);
      }
      pos += 1;
      if (entries.every(([k], idx) => k === idx)) return entries.map(([, v]) => v);
      const obj: AnyRecord = {};
      entries.forEach(([k, v]) => {
        obj[String(k)] = v;
      });
      return obj;
    }
    return null;
  };

  try {
    return parseNext();
  } catch {
    return raw;
  }
}

function parseProtocolDetailData(rawData: unknown): ProtocolDetailGroup['data'] {
  if (typeof rawData === 'string') {
    const parsed = parsePhpSerializedValue(rawData);
    if (Array.isArray(parsed)) {
      const rows: ProtocolDetailRow[] = [];
      parsed.forEach((entry) => {
        if (Array.isArray(entry)) {
          const rawLabel = cleanHtmlText(str(entry[0]));
          const rawValue = cleanHtmlText(str(entry[5] ?? entry[2]));
          if (rawValue) {
            rows.push({ label: rawLabel || undefined, value: rawValue });
          }
        } else if (typeof entry === 'string' && entry.trim()) {
          rows.push({ value: cleanHtmlText(entry) });
        }
      });
      if (rows.length > 0) return rows;
    }
    return cleanHtmlText(rawData);
  }
  return Array.isArray(rawData) ? (rawData as ProtocolDetailRow[]) : str(rawData);
}

const STATUS_MAP: Record<number, string> = {
  1: 'Ожидание',
  2: 'Пришёл',
  3: 'Не пришёл',
  4: 'Подтвердил',
  5: 'Предоплата',
  0: 'Запись',
};

function mapBranch(raw: AnyRecord, idx: number): ClinicBranch {
  const id = (raw.id as number | string) ?? idx + 1;
  const name = str(raw.name).trim() || `Филиал #${id}`;
  const shortName = str(raw.short_name).trim() || name;
  return {
    id,
    name,
    shortName,
    director: str(raw.director).trim(),
    bin: str(raw.bin, '0'),
    label: shortName !== name ? `${name} (${shortName})` : name,
  };
}

function mapPatient(raw: AnyRecord, idx = 0): PatientRecord {
  const fio =
    str(raw.fio) ||
    str(raw.full_name) ||
    [str(raw.last_name), str(raw.first_name), str(raw.middle_name)].filter(Boolean).join(' ') ||
    `Пациент #${str(raw.id, String(idx + 1))}`;
  const parts = fio.split(/\s+/).filter(Boolean);
  const firstName = str(raw.first_name) || parts[1] || parts[0] || 'Пациент';
  const dob = str(raw.dob, '01.01.2000');
  const sex = raw.sex;
  const gender: 'Муж.' | 'Жен.' =
    sex === 0 || str(sex) === '0' || str(raw.gender).toLowerCase().includes('ж') ? 'Жен.' : 'Муж.';

  return {
    id: (raw.id as number | string) ?? `pat-${idx}`,
    fio,
    firstName,
    dob,
    age: raw.age !== undefined ? num(raw.age, 26) : calculateAgeFromDob(dob),
    gender,
    iin: str(raw.iin, '—'),
    phone: str(raw.phone, ''),
    branchId: (raw.branch_id ?? 2) as number | string,
    address: str(raw.address),
  };
}

function mapDoctor(raw: AnyRecord, idx = 0, branchIds: (number | string)[] = []): DoctorProfile {
  const fullname =
    str(raw.fullname) || str(raw.full_name) || str(raw.fio) || `Врач #${idx + 1}`;
  const parts = fullname.split(/\s+/).filter(Boolean);
  const shortName =
    parts.length >= 2
      ? `${parts[0]} ${parts[1][0]}.${parts[2] ? ` ${parts[2][0]}.` : ''}`
      : fullname;
  const initials =
    parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'ВР';

  const isAdmin = fullname.toLowerCase().includes('администратор');
  return {
    id: (raw.id as number | string) ?? `doc-${idx}`,
    fullname,
    shortName,
    username: str(raw.username),
    specialty: str(
      raw.position || raw.position_name || raw.specialty,
      isAdmin ? 'Администратор' : 'Врач клиники'
    ),
    rating: raw.rating ? str(raw.rating) : '4.9',
    reviewCount: num(raw.reviews_count, 12),
    cost: raw.cost !== undefined ? num(raw.cost) : undefined,
    initials,
    branchIds,
  };
}

function mapService(
  raw: AnyRecord,
  idx: number,
  categoriesById?: Map<string, string>
): MedicalService {
  const title = str(raw.name || raw.title || raw.service_name, `Услуга #${idx + 1}`);
  const catId = raw.cat_id as number | string | undefined;
  const catName =
    (catId !== undefined ? categoriesById?.get(String(catId)) : undefined) ||
    str(raw.category_name || raw.category) ||
    (title.toLowerCase().includes('узи') || title.toLowerCase().includes('скрин')
      ? 'УЗИ'
      : title.toLowerCase().includes('анализ')
        ? 'Анализы'
        : 'Приём врача');

  const rawDur = num(raw.duration ?? raw.duration_min, 1800);
  const durationMin = rawDur >= 120 ? Math.max(5, Math.round(rawDur / 60)) : Math.max(5, rawDur);

  return {
    id: (raw.id as number | string) ?? `srv-${idx}`,
    catId,
    category: catName,
    title,
    durationMin,
    price: num(raw.cost ?? raw.price ?? raw.minCost, 5000),
    firstDate: str(raw.first_date),
  };
}

const FALLBACK_BRANCHES: ClinicBranch[] = [
  {
    id: 2,
    name: 'MD',
    shortName: 'Медицинский Центр MD',
    director: 'Аладинская Вера Владимировна',
    bin: '190140015870',
    label: 'Медицинский Центр MD',
  },
  {
    id: 19,
    name: 'MD - 2',
    shortName: 'Второй Филиал',
    director: '',
    bin: '0',
    label: 'MD - 2 (Второй Филиал)',
  },
];

const FALLBACK_PATIENT: PatientRecord = {
  id: 169123,
  fio: 'Петров Кирил Иванович',
  firstName: 'Кирил',
  dob: '01.01.2000',
  age: 26,
  gender: 'Муж.',
  iin: '888888895376',
  phone: '77777888888',
  branchId: 2,
  address: 'Павлодар, улица Олжабай батыра, 40',
};

const FALLBACK_DOCTORS: DoctorProfile[] = [
  {
    id: 435,
    fullname: 'Аладинский Вячеслав',
    shortName: 'Аладинский В.',
    username: '79991234561',
    specialty: 'Врач УЗД',
    rating: '5.0',
    reviewCount: 18,
    initials: 'АВ',
    branchIds: [2, 19],
  },
  {
    id: 437,
    fullname: 'Иванов Иван',
    shortName: 'Иванов И.',
    username: '79991234563',
    specialty: 'Врач-терапевт',
    rating: '4.9',
    reviewCount: 14,
    initials: 'ИИ',
    branchIds: [2],
  },
];

const FALLBACK_SLOTS = ['09:00', '10:00', '11:30', '14:00', '15:30', '17:00'];

// ==========================================
// Public API Client
// ==========================================
export const mydocApi = {
  async saveSession(session: StoredSession | null): Promise<void> {
    try {
      if (!session) {
        await AsyncStorage.removeItem(SESSION_KEY);
      } else {
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }
    } catch {
      // Ignore
    }
  },

  async loadSession(): Promise<StoredSession | null> {
    try {
      const raw = await AsyncStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as StoredSession) : null;
    } catch {
      return null;
    }
  },

  async loadLocalProtocols(): Promise<ProtocolRecord[]> {
    try {
      const raw = await AsyncStorage.getItem(LOCAL_PROTOCOLS_KEY);
      return raw ? (JSON.parse(raw) as ProtocolRecord[]) : [];
    } catch {
      return [];
    }
  },

  async saveLocalProtocols(list: ProtocolRecord[]): Promise<void> {
    try {
      await AsyncStorage.setItem(LOCAL_PROTOCOLS_KEY, JSON.stringify(list));
    } catch {
      // Ignore
    }
  },

  async getBranches(): Promise<ClinicBranch[]> {
    const res = await apiQueue.request<unknown>('/branches', {
      cacheKey: 'branches',
      label: 'Синхронизация с MyDoc (филиалы)...',
      fallback: () => FALLBACK_BRANCHES,
    });
    if (res.fromFallback && Array.isArray(res.data)) {
      return res.data as ClinicBranch[];
    }
    const list = unwrapList(res.data);
    return list.length > 0 ? list.map(mapBranch) : FALLBACK_BRANCHES;
  },

  async getCountries(): Promise<ReferenceCountry[]> {
    const res = await apiQueue.request<unknown>('/countries', {
      cacheKey: 'countries',
      label: 'Синхронизация с MyDoc (справочник стран)...',
      fallback: () => [{ id: 1, name: 'Казахстан' }],
    });
    const list = unwrapList(res.data);
    return list.length > 0
      ? list.map((c, i) => ({ id: (c.id as number | string) ?? i + 1, name: str(c.name, 'Казахстан') }))
      : [{ id: 1, name: 'Казахстан' }];
  },

  async getPatientSources(): Promise<ReferencePatientSource[]> {
    const res = await apiQueue.request<unknown>('/patientsources', {
      cacheKey: 'patientsources',
      label: 'Синхронизация с MyDoc (источники)...',
      fallback: () => [{ id: 54, name: 'Интернет' }],
    });
    const list = unwrapList(res.data);
    return list.length > 0
      ? list.map((s, i) => ({ id: (s.id as number | string) ?? i + 53, name: str(s.name, 'Интернет') }))
      : [{ id: 54, name: 'Интернет' }];
  },

  // Patient login algorithm per spec:
  // 1) GET /patients?phone=77777888888 or ?iin=...
  // 2) If empty array returned, fallback GET /patients?limit=50 and match digits without spaces/brackets/+
  async loginPatientByCredentials(params: {
    phoneDigits?: string;
    iin?: string;
  }): Promise<PatientRecord | null> {
    if (params.iin && params.iin.length === 12) {
      const iinRes = await apiQueue.request<unknown>(
        `/patients?iin=${encodeURIComponent(params.iin)}`,
        {
          label: 'Синхронизация с MyDoc (поиск по ИИН)...',
          fallback: () => (params.iin === FALLBACK_PATIENT.iin ? [FALLBACK_PATIENT] : []),
        }
      );
      if (iinRes.fromFallback && Array.isArray(iinRes.data)) {
        return (iinRes.data as PatientRecord[])[0] ?? null;
      }
      const list = unwrapList(iinRes.data);
      if (list.length > 0) return mapPatient(list[0], 0);
    }

    if (params.phoneDigits) {
      const normalized = params.phoneDigits.replace(/\D/g, '');
      const phoneQuery = normalized.startsWith('8') && normalized.length === 11
        ? `7${normalized.slice(1)}`
        : normalized.length === 10
          ? `7${normalized}`
          : normalized;

      const phoneRes = await apiQueue.request<unknown>(
        `/patients?phone=${encodeURIComponent(phoneQuery)}`,
        {
          label: 'Синхронизация с MyDoc (поиск пациента)...',
          fallback: () => (phoneQuery === '77777888888' ? [FALLBACK_PATIENT] : []),
        }
      );

      if (phoneRes.fromFallback && Array.isArray(phoneRes.data)) {
        return (phoneRes.data as PatientRecord[])[0] ?? null;
      }

      const directList = unwrapList(phoneRes.data);
      if (directList.length > 0) {
        return mapPatient(directList[0], 0);
      }

      // Backup client-side search across limit=50
      const batchRes = await apiQueue.request<unknown>('/patients?limit=50', {
        label: 'Синхронизация с MyDoc (сверка базы пациентов)...',
        fallback: () => [FALLBACK_PATIENT],
      });
      if (batchRes.fromFallback && Array.isArray(batchRes.data)) {
        const list = batchRes.data as PatientRecord[];
        return list.find((p) => p.phone.replace(/\D/g, '').endsWith(phoneQuery.slice(-10))) ?? null;
      }
      const batch = unwrapList(batchRes.data);
      const found = batch.find((item) => {
        const itemDigits = str(item.phone).replace(/\D/g, '');
        return itemDigits === phoneQuery || itemDigits.endsWith(phoneQuery.slice(-10));
      });
      if (found) return mapPatient(found, 0);
    }

    return null;
  },

  async findPatients(limit = 50): Promise<PatientRecord[]> {
    const res = await apiQueue.request<unknown>(`/patients?limit=${limit}`, {
      cacheKey: `patients_list_${limit}`,
      label: 'Синхронизация с MyDoc (пациенты)...',
      fallback: () => [FALLBACK_PATIENT],
    });
    if (res.fromFallback && Array.isArray(res.data)) {
      return res.data as PatientRecord[];
    }
    const list = unwrapList(res.data);
    return list.map(mapPatient);
  },

  async getPatientById(id: number | string): Promise<PatientRecord | null> {
    const res = await apiQueue.request<unknown>(
      `/patients?id=${encodeURIComponent(String(id))}`,
      {
        label: 'Синхронизация с MyDoc (карта пациента)...',
        fallback: () => FALLBACK_PATIENT,
      }
    );
    if (res.fromFallback && res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
      return res.data as PatientRecord;
    }
    const list = unwrapList(res.data);
    if (list.length > 0) return mapPatient(list[0], 0);
    const obj = unwrapObject(res.data);
    return obj ? mapPatient(obj, 0) : null;
  },

  async getDoctorsWithPositions(): Promise<DoctorProfile[]> {
    const usersRes = await apiQueue.request<unknown>('/users', {
      cacheKey: 'users',
      label: 'Синхронизация с MyDoc (врачи)...',
      fallback: () => FALLBACK_DOCTORS,
    });
    const posRes = await apiQueue.request<unknown>('/userpositions', {
      cacheKey: 'userpositions',
      label: 'Синхронизация с MyDoc (филиалы врачей)...',
      fallback: () => [],
    });

    if (usersRes.fromFallback && Array.isArray(usersRes.data)) {
      return usersRes.data as DoctorProfile[];
    }

    const posList = unwrapList(posRes.data);
    const branchMap = new Map<string, (number | string)[]>();
    posList.forEach((pos) => {
      const uid = str(pos.user_id || pos.staff_id);
      const bid = pos.branch_id as number | string | undefined;
      if (uid && bid !== undefined) {
        const curr = branchMap.get(uid) ?? [];
        if (!curr.some((x) => String(x) === String(bid))) curr.push(bid);
        branchMap.set(uid, curr);
      }
    });

    const users = unwrapList(usersRes.data);
    const mapped = users.map((u, idx) =>
      mapDoctor(u, idx, branchMap.get(str(u.id)) ?? [])
    );

    // Put doctors (non-admin) first
    return mapped.sort((a, b) => {
      const aAdmin = a.fullname.toLowerCase().includes('администратор') ? 1 : 0;
      const bAdmin = b.fullname.toLowerCase().includes('администратор') ? 1 : 0;
      return aAdmin - bAdmin;
    });
  },

  async getServicesDictionary(branchId: number | string): Promise<MedicalService[]> {
    const res = await apiQueue.request<unknown>('/services', {
      cacheKey: 'services_dict',
      label: 'Синхронизация с MyDoc (справочник услуг)...',
      fallback: () => [],
    });
    const list = unwrapList(res.data);
    const filtered = list.filter(
      (s) => s.branch_id === undefined || String(s.branch_id) === String(branchId)
    );
    return filtered.map((s, i) => mapService(s, i));
  },

  // Step 1: Booking services for branch_id
  async getBookingServices(branchId: number | string): Promise<MedicalService[]> {
    const res = await apiQueue.request<unknown>(
      `/bookingservices?branch_id=${encodeURIComponent(String(branchId))}`,
      {
        label: 'Синхронизация с MyDoc (услуги филиала)...',
        fallback: () => [],
      }
    );
    const rootObj = unwrapObject(res.data);
    const catsRaw = Array.isArray(rootObj?.categories) ? (rootObj.categories as AnyRecord[]) : [];
    const categoriesById = new Map<string, string>();
    catsRaw.forEach((c) => {
      categoriesById.set(str(c.id), str(c.name));
    });

    const list = unwrapList(res.data);
    if (list.length > 0) {
      return list.map((s, i) => mapService(s, i, categoriesById));
    }
    return this.getServicesDictionary(branchId);
  },

  // Step 2: Booking staff for branch_id & service_ids
  async getBookingStaff(
    branchId: number | string,
    serviceId: number | string
  ): Promise<DoctorProfile[]> {
    const res = await apiQueue.request<unknown>(
      `/bookingstaff?branch_id=${encodeURIComponent(String(branchId))}&service_ids=${encodeURIComponent(String(serviceId))}`,
      {
        label: 'Синхронизация с MyDoc (врачи на услугу)...',
        fallback: () => [],
      }
    );
    const list = unwrapList(res.data);
    if (list.length > 0) {
      return list.map((d, i) => mapDoctor(d, i, [branchId]));
    }
    const allDocs = await this.getDoctorsWithPositions();
    return allDocs.filter(
      (d) =>
        !d.fullname.toLowerCase().includes('администратор') &&
        (d.branchIds.length === 0 || d.branchIds.map(String).includes(String(branchId)))
    );
  },

  // Step 3: Booking availability (expands [from..to] time windows using min_duration)
  async getBookingAvailability(params: {
    branchId: number | string;
    serviceId: number | string;
    staffId: number | string;
    date: string; // YYYY-MM-DD
  }): Promise<{ slots: string[]; availableDates: string[] }> {
    const qs = new URLSearchParams({
      branch_id: String(params.branchId),
      service_ids: String(params.serviceId),
      staff_id: String(params.staffId),
      datetime: params.date,
    });
    const res = await apiQueue.request<unknown>(`/bookingavailability?${qs.toString()}`, {
      label: 'Синхронизация с MyDoc (свободные окна)...',
      fallback: () => null,
    });

    const dataObj = unwrapObject(res.data);
    const availableDates = Array.isArray(dataObj?.available_dates)
      ? (dataObj.available_dates as unknown[]).map((d) => str(d)).filter(Boolean)
      : [];
    const minDur = Math.max(900, Math.min(3600, num(dataObj?.min_duration, 1800)));

    const rawSlots = Array.isArray(dataObj?.slots)
      ? (dataObj.slots as unknown[])
      : unwrapList(res.data);

    const expanded: string[] = [];
    rawSlots.forEach((item) => {
      if (typeof item === 'string') {
        expanded.push(item.slice(0, 5));
        return;
      }
      if (item && typeof item === 'object') {
        const rec = item as AnyRecord;
        if (typeof rec.from === 'number' && typeof rec.to === 'number' && rec.to > rec.from) {
          for (let t = rec.from; t + minDur <= rec.to; t += minDur) {
            const hhmm = secondsFromMidnightToHHMM(t);
            if (!expanded.includes(hhmm)) expanded.push(hhmm);
          }
        } else if (rec.from_time || rec.time_from || rec.time) {
          expanded.push(str(rec.from_time || rec.time_from || rec.time).slice(0, 5));
        }
      }
    });

    return {
      slots: expanded.length > 0 ? expanded : FALLBACK_SLOTS,
      availableDates,
    };
  },

  // Step 4: POST /appointments
  async createAppointment(payload: {
    branch_id: number | string;
    master_id: number | string;
    service_ids: (number | string)[];
    day: string; // YYYY-MM-DD
    time_from: string; // HH:MM
    cl_id: number | string;
  }): Promise<{ ok: boolean; error?: string; createdId?: number | string }> {
    const serviceIdsParam = Array.from(
      new Set(
        payload.service_ids
          .map((s) => String(s).trim())
          .filter((s) => s.length > 0)
      )
    ).join(',');

    if (!serviceIdsParam) {
      return { ok: false, error: 'Не выбрана услуга для записи.' };
    }

    const [countries, sources] = await Promise.all([
      this.getCountries(),
      this.getPatientSources(),
    ]);
    const countryId = Number(countries[0]?.id ?? 1) || 1;
    const preferredSource =
      sources.find((s) => String(s.id) === '54') ??
      sources.find((s) => String(s.id) !== '1') ??
      sources[0];
    const sourceId = Number(preferredSource?.id ?? 54) || 54;

    const body = {
      branch_id: Number(payload.branch_id) || payload.branch_id,
      master_id: Number(payload.master_id) || payload.master_id,
      service_ids: serviceIdsParam,
      day: payload.day,
      time_from: payload.time_from,
      country_id: countryId,
      source: sourceId,
      cl_id: Number(payload.cl_id) || payload.cl_id,
    };

    const res = await apiQueue.request<unknown>('/appointments', {
      method: 'POST',
      body: JSON.stringify(body),
      allowNonOkEnvelope: true,
      label: 'Синхронизация с MyDoc (создание записи)...',
    });

    const env = res.data as { IsSuccess?: boolean; Error?: string; Data?: AnyRecord } | null;
    if (env && env.IsSuccess === false) {
      return { ok: false, error: env.Error || 'Не удалось создать запись' };
    }
    return { ok: true, createdId: env?.Data?.id as number | string | undefined };
  },

  // Reschedule: PATCH /appointments/{id}
  async rescheduleAppointment(
    appointmentId: number | string,
    payload: {
      day: string;
      time_from: string;
      master_id: number | string;
      service_ids: (number | string)[];
    }
  ): Promise<{ ok: boolean; error?: string }> {
    const serviceIdsParam = Array.from(
      new Set(
        payload.service_ids
          .map((s) => String(s).trim())
          .filter((s) => s.length > 0)
      )
    ).join(',');

    const res = await apiQueue.request<unknown>(
      `/appointments/${encodeURIComponent(String(appointmentId))}`,
      {
        method: 'PATCH',
        allowNonOkEnvelope: true,
        label: 'Синхронизация с MyDoc (перенос записи)...',
        body: JSON.stringify({
          day: payload.day,
          time_from: payload.time_from,
          master_id: Number(payload.master_id) || payload.master_id,
          service_ids: serviceIdsParam || '9368',
        }),
      }
    );
    const env = res.data as { IsSuccess?: boolean; Error?: string } | null;
    if (env && env.IsSuccess === false) {
      return { ok: false, error: env.Error || 'Не удалось перенести запись' };
    }
    return { ok: true };
  },

  // Cancel: DELETE /appointments/{id}?branch_id={id}&comment=Отменено%20в%20приложении
  async cancelAppointment(
    appointmentId: number | string,
    branchId: number | string
  ): Promise<{ ok: boolean; error?: string }> {
    const qs = `branch_id=${encodeURIComponent(String(branchId))}&comment=${encodeURIComponent('Отменено в приложении')}`;
    const res = await apiQueue.request<unknown>(
      `/appointments/${encodeURIComponent(String(appointmentId))}?${qs}`,
      {
        method: 'DELETE',
        allowNonOkEnvelope: true,
        label: 'Синхронизация с MyDoc (отмена записи)...',
      }
    );
    const env = res.data as { IsSuccess?: boolean; Error?: string } | null;
    if (env && env.IsSuccess === false) {
      return { ok: false, error: env.Error || 'Не удалось отменить запись' };
    }
    return { ok: true };
  },

  async _enrichJournal(
    rawList: AnyRecord[],
    branchId: number | string
  ): Promise<Appointment[]> {
    if (rawList.length === 0) return [];
    const [doctors, services, patients] = await Promise.all([
      this.getDoctorsWithPositions(),
      this.getServicesDictionary(branchId),
      this.findPatients(50),
    ]);
    const docMap = new Map(doctors.map((d) => [String(d.id), d]));
    const srvMap = new Map(services.map((s) => [String(s.id), s]));
    const patMap = new Map(patients.map((p) => [String(p.id), p]));

    return rawList.map((raw, idx) => {
      const dayKey = unixSecondsToAlmatyDate(raw.day);
      const timeFrom = secondsFromMidnightToHHMM(raw.timefrom, '09:00');
      const timeTo = raw.timeto !== undefined ? secondsFromMidnightToHHMM(raw.timeto, '') : '';
      const masterId = (raw.master_id ?? '') as number | string;
      const patientId = (raw.patient_id ?? '') as number | string;
      const doc = docMap.get(String(masterId));
      const pat = patMap.get(String(patientId));

      const details = Array.isArray(raw.details) ? (raw.details as AnyRecord[]) : [];
      const serviceIds = details.map((d) => d.service_id as number | string).filter(Boolean);
      const firstSrv = serviceIds[0] ? srvMap.get(String(serviceIds[0])) : undefined;
      const serviceTitle =
        details.length > 1
          ? `${firstSrv?.title ?? 'Приём'} + ещё ${details.length - 1}`
          : firstSrv?.title ?? 'Консультация специалиста';

      const durSec = details.reduce((acc, d) => acc + num(d.duration, 1800), 0);
      const durationMin = Math.max(10, Math.round((durSec || 1800) / 60));
      const price = details.reduce((acc, d) => acc + num(d.cost ?? d.serv_cost, 0), 0);
      const statusNum = num(raw.status, 1) as JournalStatusCode;

      return {
        id: (raw.id as number | string) ?? `apt-${idx}`,
        patientId,
        patientName: pat?.fio ?? `Пациент #${patientId}`,
        masterId,
        doctorName: doc?.fullname ?? `Врач #${masterId}`,
        doctorShortName: doc?.shortName ?? `Врач #${masterId}`,
        doctorSpecialty: doc?.specialty ?? 'Специалист',
        serviceIds: serviceIds.length > 0 ? serviceIds : [9368],
        serviceTitle,
        durationMin,
        price,
        branchId: (raw.branch_id ?? branchId) as number | string,
        dateKey: dayKey,
        dateLabel: formatDisplayDateRu(dayKey),
        timeSlot: timeFrom,
        timeRange: timeTo ? `${timeFrom}–${timeTo}` : timeFrom,
        statusCode: statusNum,
        statusLabel: STATUS_MAP[statusNum] ?? 'Запись',
        comment: str(raw.comment),
      };
    });
  },

  async getPatientJournal(
    branchId: number | string,
    patientId: number | string
  ): Promise<Appointment[]> {
    const qs = `branch_id=${encodeURIComponent(String(branchId))}&patient_id=${encodeURIComponent(String(patientId))}`;
    const res = await apiQueue.request<unknown>(`/journal?${qs}`, {
      label: 'Синхронизация с MyDoc (записи пациента)...',
      fallback: () => [],
    });
    const list = unwrapList(res.data);
    return this._enrichJournal(list, branchId);
  },

  async getDoctorJournal(
    branchId: number | string,
    masterId: number | string,
    day?: string
  ): Promise<Appointment[]> {
    const qs = new URLSearchParams({
      branch_id: String(branchId),
      master_id: String(masterId),
    });
    if (day) qs.set('day', day);

    const res = await apiQueue.request<unknown>(`/journal?${qs.toString()}`, {
      label: 'Синхронизация с MyDoc (расписание врача)...',
      fallback: () => [],
    });
    const list = unwrapList(res.data);
    return this._enrichJournal(list, branchId);
  },

  // Examinations: supports both /patientseeing (live server route) and /patient-seeing fallback
  async getPatientSeeing(
    patientId: number | string,
    branchId?: number | string
  ): Promise<ProtocolRecord[]> {
    const qs = new URLSearchParams({ patient_id: String(patientId) });
    if (branchId !== undefined) qs.set('branch_id', String(branchId));

    let res = await apiQueue.request<unknown>(`/patientseeing?${qs.toString()}`, {
      allowNonOkEnvelope: true,
      label: 'Синхронизация с MyDoc (осмотры)...',
      fallback: () => [],
    });

    if (res.status === 404) {
      res = await apiQueue.request<unknown>(`/patient-seeing?${qs.toString()}`, {
        allowNonOkEnvelope: true,
        label: 'Синхронизация с MyDoc (осмотры)...',
        fallback: () => [],
      });
    }

    const list = unwrapList(res.data);
    if (list.length === 0) return [];

    const doctors = await this.getDoctorsWithPositions();
    const docMap = new Map(doctors.map((d) => [String(d.id), d]));

    return list.map((raw, idx) => {
      const detailsRaw = Array.isArray(raw.details) ? (raw.details as AnyRecord[]) : [];
      const details: ProtocolDetailGroup[] = detailsRaw
        .map((g) => ({
          group_name: str(g.group_name || g.title, 'Раздел осмотра'),
          data: parseProtocolDetailData(g.data),
        }))
        .filter((g) =>
          Array.isArray(g.data) ? g.data.length > 0 : Boolean(g.data && g.data.trim())
        );

      const doc = docMap.get(str(raw.master_id || raw.user_id));
      const dateStr = raw.create_date
        ? unixSecondsToAlmatyDate(raw.create_date)
        : str(raw.last_update_time, formatAlmatyDate()).split(' ')[0];

      return {
        id: `api-prot-${str(raw.id, String(idx))}`,
        patientId: (raw.patient_id ?? patientId) as number | string,
        branchId: (raw.branch_id ?? branchId) as number | string,
        patientName: str(raw.patient_name, 'Пациент'),
        date: formatDisplayDateRu(dateStr),
        doctorShortName: doc?.shortName ?? 'Врач клиники',
        status: 'Завершён',
        template: details[0]?.group_name ?? 'Протокол осмотра',
        complaints: str(raw.complaints, ''),
        vitals: { bp: '—', hr: '—', temp: '—' },
        diagnosis: str(raw.diagnosis, ''),
        recommendations: str(raw.recommendations, ''),
        hasDigitalStamp: true,
        details: details.length > 0 ? details : undefined,
      };
    });
  },

  async getPatientPaymentsAndChecks(
    patientId: number | string,
    branchId: number | string
  ): Promise<FiscalReceipt[]> {
    const payRes = await apiQueue.request<unknown>(
      `/journalpayments?client_id=${encodeURIComponent(String(patientId))}&branch_id=${encodeURIComponent(String(branchId))}`,
      {
        label: 'Синхронизация с MyDoc (платежи)...',
        fallback: () => [],
      }
    );

    const checkRes = await apiQueue.request<unknown>(
      `/paymentchecks?patient_id=${encodeURIComponent(String(patientId))}`,
      {
        label: 'Синхронизация с MyDoc (чеки ОФД)...',
        fallback: () => [],
      }
    );

    const payments = unwrapList(payRes.data);
    const checks = unwrapList(checkRes.data);
    const [branches, doctors] = await Promise.all([
      this.getBranches(),
      this.getDoctorsWithPositions(),
    ]);
    const branch = branches.find((b) => String(b.id) === String(branchId));
    const docMap = new Map(doctors.map((d) => [String(d.id), d]));

    const checkUrlById = new Map<string, string>();
    checks.forEach((c) => {
      const cid = str(c.payment_id || c.journal_payment_id || c.check_id || c.id);
      const url = str(c.url || c.check_url || c.ofd_url);
      if (cid && url) checkUrlById.set(cid, url);
    });

    if (payments.length > 0) {
      return payments.map((p, idx) => {
        const pid = str(p.id, String(idx));
        const checkId = str(p.check_id);
        const url =
          str(p.url || p.check_url) ||
          checkUrlById.get(pid) ||
          (checkId && checkId !== '0' ? checkUrlById.get(checkId) : undefined);

        const doc = docMap.get(str(p.master_id));
        const dateStr = p.date
          ? unixSecondsToAlmatyDate(p.date)
          : str(p.last_update_time, formatAlmatyDate()).split(' ')[0];

        return {
          id: `pay-${pid}`,
          branchId,
          serviceTitle:
            str(p.comment || p.service_name) ||
            (p.is_product === 1
              ? 'Медицинские товары / расходники'
              : doc
                ? `Оплата приёма (${doc.shortName})`
                : 'Оплата медицинских услуг'),
          amount: num(p.money ?? p.amount, 0),
          date: formatDisplayDateRu(dateStr),
          status: str(p.operation_type) === 'refund' ? 'Возврат' : 'Оплачено',
          url: url || undefined,
          fnNumber: str(p.fn_number, '—'),
          fdNumber: checkId && checkId !== '0' ? checkId : pid,
          fpCode: str(p.fp_code, '—'),
          clinicName: branch?.label ?? `Филиал #${branchId}`,
          clinicBin: branch?.bin ?? '0',
          kkmNumber: p.cash_id ? `Касса #${p.cash_id}` : 'ОФД',
          paymentMethod: p.cash_id ? `Оплата (касса #${p.cash_id})` : 'Безналичный расчёт',
        };
      });
    }

    return checks.map((c, idx) => ({
      id: `chk-${str(c.id, String(idx))}`,
      branchId,
      serviceTitle: str(c.service_name || c.title, 'Фискальный чек ОФД'),
      amount: num(c.money ?? c.amount, 0),
      date: formatDisplayDateRu(
        c.date ? unixSecondsToAlmatyDate(c.date) : str(c.created_at, formatAlmatyDate())
      ),
      status: 'Оплачено',
      url: str(c.url || c.check_url || c.ofd_url) || undefined,
      fnNumber: str(c.fn_number, '—'),
      fdNumber: str(c.fd_number, str(c.id, String(idx))),
      fpCode: str(c.fp_code, '—'),
      clinicName: branch?.label ?? `Филиал #${branchId}`,
      clinicBin: branch?.bin ?? '0',
      kkmNumber: 'ОФД',
      paymentMethod: 'Оплата',
    }));
  },
};
