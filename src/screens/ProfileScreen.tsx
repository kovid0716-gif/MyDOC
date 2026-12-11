import { ArrowLeftRight, Building2, CheckCircle2, Info, LogOut } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ClinicBranch, DoctorProfile, PatientRecord, UserRole } from '../types/mydoc';

interface ProfileScreenProps {
  role: UserRole;
  patient: PatientRecord;
  doctor: DoctorProfile;
  branches: ClinicBranch[];
  activeBranch: ClinicBranch;
  onSelectBranch: (branchId: number | string) => void;
  onSwitchRole: () => void;
  onLogout: () => void;
}

export function ProfileScreen({
  role,
  patient,
  doctor,
  branches,
  activeBranch,
  onSelectBranch,
  onSwitchRole,
  onLogout,
}: ProfileScreenProps) {
  const visibleBranches =
    role === 'doctor' && doctor.branchIds.length > 0
      ? branches.filter((b) => doctor.branchIds.map(String).includes(String(b.id)))
      : branches;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Профиль</Text>
        <View style={styles.rolePill}>
          <Text style={styles.roleText}>{role === 'patient' ? 'Пациент' : 'Врач'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Identity Card */}
        <View style={styles.card}>
          <View style={styles.idRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {role === 'patient' ? patient.firstName[0] : doctor.initials}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>
                {role === 'patient' ? patient.fio : `Д-р ${doctor.fullname}`}
              </Text>
              <Text style={styles.sub}>
                {role === 'patient' ? `ИИН: ${patient.iin}` : doctor.specialty}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Телефон:</Text>
            <Text style={styles.metaValue}>
              {role === 'patient' ? patient.phone : doctor.username || '—'}
            </Text>
          </View>
          {role === 'patient' && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Дата рождения:</Text>
              <Text style={styles.metaValue}>{patient.dob}</Text>
            </View>
          )}
        </View>

        {/* Role Switch */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Смена роли</Text>
          <Text style={styles.sectionDesc}>
            Пациент и Врач — отдельные сущности. Переключение меняет активный кабинет и загружает профиль из соответствующего эндпоинта.
          </Text>
          <TouchableOpacity onPress={onSwitchRole} style={styles.primaryBtn} activeOpacity={0.85}>
            <ArrowLeftRight size={17} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>
              {role === 'patient' ? 'Перейти в кабинет врача' : 'Перейти в кабинет пациента'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Active Branch Selector */}
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Building2 size={18} color={COLORS.teal} />
            <Text style={styles.sectionTitle}>Активный филиал клиники</Text>
          </View>
          {(visibleBranches.length > 0 ? visibleBranches : branches).map((br) => {
            const selected = String(br.id) === String(activeBranch.id);
            return (
              <TouchableOpacity
                key={String(br.id)}
                onPress={() => onSelectBranch(br.id)}
                style={[styles.branchItem, selected && styles.branchItemActive]}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.branchName}>{br.label}</Text>
                  <Text style={styles.branchMeta}>branch_id: {String(br.id)}</Text>
                </View>
                {selected && <CheckCircle2 size={18} color={COLORS.teal} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* About prototype and API v1.1 limits (required by Section 6) */}
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Info size={18} color={COLORS.teal} />
            <Text style={styles.sectionTitle}>О прототипе и ограничениях API v1.1</Text>
          </View>

          <View style={styles.infoBlock}>
            <Text style={styles.infoHeading}>Реализованные сценарии API v1.1:</Text>
            <Text style={styles.infoText}>
              • Вход пациента по телефону / ИИН с резервной сверкой GET /patients?limit=50.
            </Text>
            <Text style={styles.infoText}>
              • Вход врача через GET /users и GET /userpositions с изоляцией доступных филиалов.
            </Text>
            <Text style={styles.infoText}>
              • Пошаговая онлайн-запись: /bookingservices → /bookingstaff → /bookingavailability → POST /appointments.
            </Text>
            <Text style={styles.infoText}>
              • Журнал записей (статусы 1–5), перенос (PATCH) и отмена (DELETE), осмотры (/patient-seeing) и чеки ОФД (/journalpayments, /paymentchecks).
            </Text>
          </View>

          <View style={styles.infoBlock}>
            <Text style={styles.infoHeading}>Очередь запросов (Rate Limit 2.1 сек):</Text>
            <Text style={styles.infoText}>
              • Все вызовы проходят через единый FIFO-менеджер ApiQueue с гарантированной паузой ≥ 2100 мс и кэшем справочников в AsyncStorage.
            </Text>
          </View>

          <View style={styles.infoBlock}>
            <Text style={styles.infoHeading}>Согласованные заглушки:</Text>
            <Text style={styles.infoText}>
              • Форма протокола осмотра врача (сохранение в AsyncStorage, т.к. в API v1.1 отсутствует POST /patient-seeing).
            </Text>
            <Text style={styles.infoText}>
              • Разделы «Фото и видео УЗИ», «Бонусы» и «Оплата Kaspi / WebKassa» оформлены как интерактивные демо-окна.
            </Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn} activeOpacity={0.8}>
          <LogOut size={17} color={COLORS.redText} />
          <Text style={styles.logoutText}>Выйти из аккаунта</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rolePill: {
    backgroundColor: COLORS.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 6,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sub: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  metaRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionDesc: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  branchItem: {
    minHeight: 54,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  branchItemActive: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealTint,
  },
  branchName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  branchMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  infoBlock: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  infoHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
    marginBottom: 2,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  logoutBtn: {
    minHeight: 48,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.redText,
  },
});
