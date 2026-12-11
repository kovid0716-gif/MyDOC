import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  Phone,
  Stethoscope,
  UserCheck,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { mydocApi } from '../api/client';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ClinicBranch, DoctorProfile, PatientRecord, UserRole } from '../types/mydoc';

interface AuthScreenProps {
  onLoginSuccess: (payload: {
    role: UserRole;
    patient?: PatientRecord;
    doctor?: DoctorProfile;
    branches: ClinicBranch[];
  }) => void;
}

export function AuthScreen({ onLoginSuccess }: AuthScreenProps) {
  const [role, setRole] = useState<UserRole>('patient');
  const [phone, setPhone] = useState('+7 777 788 8888');
  const [password, setPassword] = useState('n65E7759');
  const [showPassword, setShowPassword] = useState(false);
  const [showIin, setShowIin] = useState(false);
  const [iin, setIin] = useState('');

  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctorLoginInput, setDoctorLoginInput] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelectRole = async (nextRole: UserRole) => {
    setRole(nextRole);
    setErrorMsg('');
    if (nextRole === 'doctor' && doctors.length === 0) {
      setLoadingDoctors(true);
      try {
        const list = await mydocApi.getDoctorsWithPositions();
        setDoctors(list);
        if (list.length > 0) {
          setSelectedDoctorId(String(list[0].id));
        }
      } finally {
        setLoadingDoctors(false);
      }
    }
  };

  const handleFillModeratorTest = () => {
    setRole('patient');
    setPhone('+7 777 788 8888');
    setPassword('n65E7759');
    setIin('');
    setShowIin(false);
    setErrorMsg('');
  };

  const handleLogin = async () => {
    setErrorMsg('');

    if (role === 'patient') {
      const cleanDigits = phone.replace(/\D/g, '');
      const cleanIin = iin.trim();

      if (cleanIin.length > 0 && cleanIin.length !== 12) {
        setErrorMsg('ИИН должен содержать ровно 12 цифр.');
        return;
      }
      if (cleanIin.length === 0 && cleanDigits.length < 10) {
        setErrorMsg('Введите корректный номер телефона.');
        return;
      }
      if (!password.trim()) {
        setErrorMsg('Введите пароль для входа.');
        return;
      }

      const normalized11 =
        cleanDigits.startsWith('8') && cleanDigits.length === 11
          ? `7${cleanDigits.slice(1)}`
          : cleanDigits.length === 10
            ? `7${cleanDigits}`
            : cleanDigits;

      if (normalized11 === '77777888888' && password.trim() !== 'n65E7759') {
        setErrorMsg('Неверный пароль для тестового аккаунта +7 777 788 8888.');
        return;
      }

      setLoading(true);
      try {
        const [branches, patient] = await Promise.all([
          mydocApi.getBranches(),
          mydocApi.loginPatientByCredentials({
            phoneDigits: cleanDigits,
            iin: cleanIin.length === 12 ? cleanIin : undefined,
          }),
        ]);

        if (!patient) {
          setErrorMsg('Пациент не найден в базе MyDoc. Проверьте телефон или ИИН.');
          return;
        }

        onLoginSuccess({
          role: 'patient',
          patient,
          branches,
        });
      } catch {
        setErrorMsg('Ошибка соединения с MyDoc API.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Doctor login
    setLoading(true);
    try {
      const [branches, docs] = await Promise.all([
        mydocApi.getBranches(),
        doctors.length > 0 ? Promise.resolve(doctors) : mydocApi.getDoctorsWithPositions(),
      ]);

      const query = doctorLoginInput.trim().toLowerCase().replace(/\D/g, '');
      const matched =
        (query
          ? docs.find(
              (d) =>
                (d.username && d.username.replace(/\D/g, '').includes(query)) ||
                d.fullname.toLowerCase().includes(doctorLoginInput.trim().toLowerCase())
            )
          : undefined) ||
        docs.find((d) => String(d.id) === selectedDoctorId) ||
        docs[0];

      if (!matched) {
        setErrorMsg('Не найден профиль врача.');
        return;
      }

      onLoginSuccess({
        role: 'doctor',
        doctor: matched,
        branches,
      });
    } catch {
      setErrorMsg('Не удалось загрузить профиль врача.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandBlock}>
        <View style={styles.logoBadge}>
          <Stethoscope size={28} color={COLORS.teal} />
        </View>
        <Text style={styles.brandTitle}>MyDoc</Text>
        <Text style={styles.brandSubtitle}>
          Мобильная платформа для пациентов и врачей • Asia/Almaty
        </Text>
      </View>

      {/* Role Switch */}
      <View style={styles.roleTabs}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => void handleSelectRole('patient')}
          style={[styles.roleTab, role === 'patient' && styles.roleTabActive]}
        >
          <Text style={[styles.roleTabText, role === 'patient' && styles.roleTabTextActive]}>
            Я пациент
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => void handleSelectRole('doctor')}
          style={[styles.roleTab, role === 'doctor' && styles.roleTabActive]}
        >
          <Text style={[styles.roleTabText, role === 'doctor' && styles.roleTabTextActive]}>
            Я врач
          </Text>
        </TouchableOpacity>
      </View>

      {role === 'patient' ? (
        <View style={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Номер телефона</Text>
            <View style={styles.inputRow}>
              <Phone size={18} color={COLORS.textSecondary} />
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+7 777 788 8888"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Пароль</Text>
            <View style={styles.inputRow}>
              <Lock size={18} color={COLORS.textSecondary} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                placeholder="Введите пароль"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((p) => !p)}
                style={styles.eyeBtn}
                activeOpacity={0.7}
              >
                {showPassword ? (
                  <EyeOff size={18} color={COLORS.textSecondary} />
                ) : (
                  <Eye size={18} color={COLORS.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Optional IIN search */}
          <View style={styles.iinSection}>
            <TouchableOpacity
              onPress={() => setShowIin((p) => !p)}
              style={styles.iinToggle}
              activeOpacity={0.7}
            >
              <Text style={styles.iinToggleText}>Войти по ИИН (12 цифр)</Text>
              {showIin ? (
                <ChevronUp size={18} color={COLORS.textSecondary} />
              ) : (
                <ChevronDown size={18} color={COLORS.textSecondary} />
              )}
            </TouchableOpacity>
            {showIin && (
              <TextInput
                value={iin}
                onChangeText={(txt) => setIin(txt.replace(/\D/g, ''))}
                keyboardType="numeric"
                maxLength={12}
                placeholder="888888895376"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.inputBox, styles.monoText]}
              />
            )}
          </View>

          <TouchableOpacity
            onPress={handleFillModeratorTest}
            style={styles.secondaryBtn}
            activeOpacity={0.8}
          >
            <UserCheck size={16} color={COLORS.tealDark} />
            <Text style={styles.secondaryBtnText}>Заполнить тестовый вход MD</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Логин / телефон врача (опционально)</Text>
            <TextInput
              value={doctorLoginInput}
              onChangeText={setDoctorLoginInput}
              placeholder="Например: 79991234561 или ФИО"
              placeholderTextColor={COLORS.textMuted}
              style={styles.inputBox}
            />
          </View>

          <Text style={styles.label}>Или выберите врача из базы MyDoc</Text>
          {loadingDoctors ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={COLORS.teal} />
              <Text style={styles.loadingText}>Загрузка списка врачей (/users)...</Text>
            </View>
          ) : (
            <View style={styles.docList}>
              {doctors.slice(0, 6).map((doc) => {
                const selected = String(doc.id) === selectedDoctorId;
                return (
                  <TouchableOpacity
                    key={String(doc.id)}
                    onPress={() => setSelectedDoctorId(String(doc.id))}
                    style={[styles.docItem, selected && styles.docItemActive]}
                    activeOpacity={0.8}
                  >
                    <View style={styles.docBody}>
                      <Text style={[styles.docName, selected && styles.docNameActive]}>
                        {doc.fullname}
                      </Text>
                      <Text style={styles.docMeta}>
                        {doc.specialty} • Филиалы:{' '}
                        {doc.branchIds.length > 0 ? doc.branchIds.join(', ') : 'все'}
                      </Text>
                    </View>
                    <Text style={styles.docId}>#{String(doc.id)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}

      {Boolean(errorMsg) && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      <TouchableOpacity
        disabled={loading}
        onPress={() => void handleLogin()}
        style={[styles.primaryBtn, loading && styles.btnDisabled]}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.white} />
        ) : (
          <Text style={styles.primaryBtnText}>
            {role === 'patient' ? 'Войти как пациент' : 'Войти как врач'}
          </Text>
        )}
      </TouchableOpacity>

      <Text style={styles.footerNote}>
        MyDoc REST API v1.1 • Защита очереди 2.1 сек
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 28,
    gap: 16,
    justifyContent: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  brandSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  roleTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  roleTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTabActive: {
    backgroundColor: COLORS.teal,
  },
  roleTabText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  roleTabTextActive: {
    color: COLORS.white,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  inputRow: {
    minHeight: 48,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  inputBox: {
    minHeight: 46,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  monoText: {
    letterSpacing: 1,
  },
  eyeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iinSection: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 8,
  },
  iinToggle: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iinToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.tealDark,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.tealSoft,
    backgroundColor: COLORS.tealTint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  docList: {
    gap: 8,
  },
  docItem: {
    minHeight: 52,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  docItemActive: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealTint,
  },
  docBody: {
    flex: 1,
    gap: 2,
  },
  docName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docNameActive: {
    color: COLORS.tealDark,
  },
  docMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  docId: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  errorBox: {
    backgroundColor: COLORS.redBg,
    borderRadius: RADIUS.button,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.redText,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
  },
  footerNote: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
});
