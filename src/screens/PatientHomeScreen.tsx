import {
  ArrowRight,
  Building2,
  CalendarClock,
  ChevronDown,
  CreditCard,
  FileText,
  Gift,
  Receipt,
  Scan,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBadge } from '../components/StatusBadge';
import { COLORS, RADIUS } from '../theme/tokens';
import type { Appointment, ClinicBranch, PatientRecord, PatientTab } from '../types/mydoc';
import { formatKzt, getUpcomingAlmatyDays } from '../utils/dateAlmaty';

const RESCHEDULE_SLOTS = ['09:00', '10:30', '12:00', '14:30', '16:00', '17:30'];

interface PatientHomeScreenProps {
  patient: PatientRecord;
  activeBranch: ClinicBranch;
  appointments: Appointment[];
  loadingJournal: boolean;
  onOpenBranchPicker: () => void;
  onNavigateTab: (tab: PatientTab, medcardSubTab?: 'exams' | 'checks') => void;
  onReschedule: (
    apt: Appointment,
    day: string,
    timeFrom: string
  ) => Promise<void>;
  onCancelAppointment: (apt: Appointment) => Promise<void>;
  onOpenUziStub: () => void;
  onOpenBonusStub: () => void;
  onOpenPaymentStub: (amount: number, title: string) => void;
}

export function PatientHomeScreen({
  patient,
  activeBranch,
  appointments,
  loadingJournal,
  onOpenBranchPicker,
  onNavigateTab,
  onReschedule,
  onCancelAppointment,
  onOpenUziStub,
  onOpenBonusStub,
  onOpenPaymentStub,
}: PatientHomeScreenProps) {
  const days = getUpcomingAlmatyDays(6);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDay, setNewDay] = useState(days[0].key);
  const [newTime, setNewTime] = useState(RESCHEDULE_SLOTS[0]);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [mutating, setMutating] = useState(false);

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget) return;
    setMutating(true);
    try {
      await onReschedule(rescheduleTarget, newDay, newTime);
      setRescheduleTarget(null);
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setMutating(true);
    try {
      await onCancelAppointment(cancelTarget);
      setCancelTarget(null);
    } finally {
      setMutating(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Sticky Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.greeting} numberOfLines={1}>
            Здравствуйте, {patient.firstName}
          </Text>
          <View style={styles.iinPill}>
            <Text style={styles.iinText}>ИИН: {patient.iin}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={onOpenBranchPicker}
          style={styles.branchBtn}
          activeOpacity={0.8}
        >
          <Building2 size={15} color={COLORS.tealDark} />
          <Text style={styles.branchText} numberOfLines={1}>
            {activeBranch.shortName}
          </Text>
          <ChevronDown size={15} color={COLORS.tealDark} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Primary Hero CTA */}
        <TouchableOpacity
          onPress={() => onNavigateTab('booking')}
          style={styles.heroCard}
          activeOpacity={0.85}
        >
          <View style={styles.heroLeft}>
            <Text style={styles.heroTitle}>Записаться на приём</Text>
            <Text style={styles.heroSub}>
              Филиал: {activeBranch.label}
            </Text>
          </View>
          <View style={styles.heroArrow}>
            <ArrowRight size={20} color={COLORS.teal} />
          </View>
        </TouchableOpacity>

        {/* Quick 2x2 Services Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Сервисы и медкарта</Text>
          <View style={styles.grid}>
            <TouchableOpacity
              onPress={() => onNavigateTab('medcard', 'exams')}
              style={styles.gridCard}
              activeOpacity={0.8}
            >
              <View style={styles.gridIcon}>
                <FileText size={20} color={COLORS.teal} />
              </View>
              <Text style={styles.gridTitle}>Осмотры</Text>
              <Text style={styles.gridSub}>Протоколы врачей</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onNavigateTab('medcard', 'checks')}
              style={styles.gridCard}
              activeOpacity={0.8}
            >
              <View style={styles.gridIcon}>
                <Receipt size={20} color={COLORS.teal} />
              </View>
              <Text style={styles.gridTitle}>Платежи и ОФД</Text>
              <Text style={styles.gridSub}>Чеки и оплаты</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onOpenUziStub}
              style={styles.gridCard}
              activeOpacity={0.8}
            >
              <View style={[styles.gridIcon, styles.gridIconAlt]}>
                <Scan size={20} color={COLORS.amberText} />
              </View>
              <Text style={styles.gridTitle}>Фото и видео УЗИ</Text>
              <Text style={styles.gridSub}>Демо-заглушка</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onOpenBonusStub}
              style={styles.gridCard}
              activeOpacity={0.8}
            >
              <View style={[styles.gridIcon, styles.gridIconAlt]}>
                <Gift size={20} color={COLORS.amberText} />
              </View>
              <Text style={styles.gridTitle}>Бонусы MD</Text>
              <Text style={styles.gridSub}>2 450 Б • Заглушка</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Appointments List (from /journal?branch_id=&patient_id=) */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Мои записи</Text>
            <Text style={styles.sectionCount}>
              {appointments.length} в филиале
            </Text>
          </View>

          {loadingJournal ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="small" color={COLORS.teal} />
              <Text style={styles.emptySub}>Загрузка журнала записей...</Text>
            </View>
          ) : appointments.length === 0 ? (
            <View style={styles.emptyCard}>
              <CalendarClock size={28} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>
                Записей в «{activeBranch.shortName}» нет
              </Text>
              <Text style={styles.emptySub}>
                Переключите филиал в шапке или оформите новую запись к специалисту.
              </Text>
            </View>
          ) : (
            appointments.map((apt) => (
              <View key={String(apt.id)} style={styles.aptCard}>
                <View style={styles.aptTopRow}>
                  <StatusBadge statusCode={apt.statusCode} statusLabel={apt.statusLabel} />
                  <Text style={styles.aptDateTime}>
                    {apt.dateLabel} • {apt.timeRange}
                  </Text>
                </View>

                <View style={styles.aptBody}>
                  <Text style={styles.aptService}>{apt.serviceTitle}</Text>
                  <Text style={styles.aptDoctor}>
                    {apt.doctorShortName} • {apt.doctorSpecialty}
                  </Text>
                  {apt.price > 0 && (
                    <Text style={styles.aptPrice}>{formatKzt(apt.price)}</Text>
                  )}
                </View>

                <View style={styles.aptActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setNewDay(apt.dateKey);
                      setNewTime(apt.timeSlot);
                      setRescheduleTarget(apt);
                    }}
                    style={styles.actionOutline}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.actionOutlineText}>Перенести</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setCancelTarget(apt)}
                    style={styles.actionDanger}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.actionDangerText}>Отменить</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => onOpenPaymentStub(apt.price || 8500, apt.serviceTitle)}
                    style={styles.actionPay}
                    activeOpacity={0.75}
                  >
                    <CreditCard size={14} color={COLORS.tealDark} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Reschedule Modal (PATCH /appointments/{id}) */}
      <Modal
        visible={Boolean(rescheduleTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setRescheduleTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Перенести запись</Text>
              <TouchableOpacity
                onPress={() => setRescheduleTarget(null)}
                style={styles.closeBtn}
              >
                <X size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubLabel}>Выберите новую дату (Asia/Almaty)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipsRow}>
                {days.map((d) => {
                  const active = d.key === newDay;
                  return (
                    <TouchableOpacity
                      key={d.key}
                      onPress={() => setNewDay(d.key)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {d.shortLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={styles.modalSubLabel}>Выберите новое время</Text>
            <View style={styles.slotsWrap}>
              {RESCHEDULE_SLOTS.map((slot) => {
                const active = slot === newTime;
                return (
                  <TouchableOpacity
                    key={slot}
                    onPress={() => setNewTime(slot)}
                    style={[styles.slotBtn, active && styles.slotBtnActive]}
                  >
                    <Text style={[styles.slotText, active && styles.slotTextActive]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              disabled={mutating}
              onPress={() => void handleConfirmReschedule()}
              style={[styles.modalPrimaryBtn, mutating && { opacity: 0.65 }]}
            >
              {mutating ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.modalPrimaryText}>Сохранить перенос</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Cancel Modal (DELETE /appointments/{id}) */}
      <Modal
        visible={Boolean(cancelTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Отменить запись?</Text>
            <Text style={styles.cancelDesc}>
              Запись к {cancelTarget?.doctorShortName} на {cancelTarget?.dateLabel} ({cancelTarget?.timeSlot}) будет отменена в системе клиники.
            </Text>
            <View style={styles.cancelActions}>
              <TouchableOpacity
                onPress={() => setCancelTarget(null)}
                style={[styles.actionOutline, { flex: 1 }]}
              >
                <Text style={styles.actionOutlineText}>Оставить</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={mutating}
                onPress={() => void handleConfirmCancel()}
                style={[styles.actionDanger, { flex: 1 }]}
              >
                <Text style={styles.actionDangerText}>
                  {mutating ? 'Отмена...' : 'Да, отменить'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    gap: 4,
  },
  greeting: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  iinPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.slateBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  iinText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  branchBtn: {
    minHeight: 40,
    maxWidth: 165,
    backgroundColor: COLORS.tealSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  branchText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.tealDark,
    flexShrink: 1,
  },
  content: {
    padding: 16,
    gap: 20,
    paddingBottom: 28,
  },
  heroCard: {
    backgroundColor: COLORS.teal,
    borderRadius: RADIUS.card,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroLeft: {
    flex: 1,
    gap: 4,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.white,
  },
  heroSub: {
    fontSize: 13,
    color: COLORS.tealSoft,
  },
  heroArrow: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: 10,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '48%',
    flexGrow: 1,
    minHeight: 110,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  gridIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.tealTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridIconAlt: {
    backgroundColor: COLORS.amberBg,
  },
  gridTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gridSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  aptCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  aptTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aptDateTime: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  aptBody: {
    gap: 3,
  },
  aptService: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  aptDoctor: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  aptPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
    marginTop: 2,
  },
  aptActions: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  actionOutline: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  actionOutlineText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  actionDanger: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.redBg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  actionDangerText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.redText,
  },
  actionPay: {
    width: 44,
    minHeight: 44,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.tealTint,
    borderWidth: 1,
    borderColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.slateBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  chipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  slotsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotBtn: {
    width: '31%',
    minHeight: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  slotBtnActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  slotText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  slotTextActive: {
    color: COLORS.white,
  },
  modalPrimaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
  },
  cancelDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  cancelActions: {
    flexDirection: 'row',
    gap: 10,
  },
});
