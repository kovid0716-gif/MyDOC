import { ArrowLeft, Building2, CheckCircle2, CreditCard } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { mydocApi } from '../api/client';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ClinicBranch, DoctorProfile, MedicalService, PatientRecord } from '../types/mydoc';
import { formatDayOption, formatKzt, getUpcomingAlmatyDays } from '../utils/dateAlmaty';

interface BookingScreenProps {
  patient: PatientRecord;
  activeBranch: ClinicBranch;
  onOpenBranchPicker: () => void;
  onBack: () => void;
  onBookingCreated: () => void;
  onOpenPaymentStub: (amount: number, title: string) => void;
}

export function BookingScreen({
  patient,
  activeBranch,
  onOpenBranchPicker,
  onBack,
  onBookingCreated,
  onOpenPaymentStub,
}: BookingScreenProps) {
  const defaultDays = useMemo(() => getUpcomingAlmatyDays(6), []);

  const [services, setServices] = useState<MedicalService[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [category, setCategory] = useState('Все');
  const [selectedServiceId, setSelectedServiceId] = useState<number | string>('');

  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | string>('');

  const [availableDays, setAvailableDays] = useState(defaultDays);
  const [selectedDateKey, setSelectedDateKey] = useState(defaultDays[0].key);
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  // Step 1: Load booking services for branch_id
  useEffect(() => {
    let active = true;
    setLoadingServices(true);
    setServices([]);
    setDoctors([]);
    setSlots([]);
    setSelectedServiceId('');
    setSelectedDoctorId('');
    setSelectedSlot('');
    setConfirmed(false);
    setSubmitError(null);

    mydocApi
      .getBookingServices(activeBranch.id)
      .then((list) => {
        if (!active) return;
        setServices(list);
        setCategory('Все');
        if (list.length > 0) {
          setSelectedServiceId(list[0].id);
        }
      })
      .finally(() => {
        if (active) setLoadingServices(false);
      });

    return () => {
      active = false;
    };
  }, [activeBranch.id]);

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(services.map((s) => s.category)));
    return ['Все', ...uniq];
  }, [services]);

  const filteredServices = useMemo(
    () => (category === 'Все' ? services : services.filter((s) => s.category === category)),
    [services, category]
  );

  const selectedService =
    services.find((s) => String(s.id) === String(selectedServiceId)) ?? filteredServices[0];

  // Step 2: Load staff for selected service
  useEffect(() => {
    if (!selectedService) return;
    let active = true;
    setLoadingDoctors(true);
    setDoctors([]);
    setSelectedDoctorId('');
    setSlots([]);
    setSelectedSlot('');
    setConfirmed(false);

    mydocApi
      .getBookingStaff(activeBranch.id, selectedService.id)
      .then((list) => {
        if (!active) return;
        setDoctors(list);
        if (list.length > 0) {
          setSelectedDoctorId(list[0].id);
        }
      })
      .finally(() => {
        if (active) setLoadingDoctors(false);
      });

    return () => {
      active = false;
    };
  }, [activeBranch.id, selectedService?.id]);

  const selectedDoctor =
    doctors.find((d) => String(d.id) === String(selectedDoctorId)) ?? doctors[0];

  // Step 3: Load availability slots for branch + service + doctor + date
  useEffect(() => {
    if (!selectedService || !selectedDoctor || !selectedDateKey) return;
    let active = true;
    setLoadingSlots(true);
    setConfirmed(false);

    mydocApi
      .getBookingAvailability({
        branchId: activeBranch.id,
        serviceId: selectedService.id,
        staffId: selectedDoctor.id,
        date: selectedDateKey,
      })
      .then((res) => {
        if (!active) return;
        setSlots(res.slots);
        if (res.slots.length > 0) {
          setSelectedSlot(res.slots[0]);
        } else {
          setSelectedSlot('');
        }
        if (res.availableDates.length > 0) {
          setAvailableDays(res.availableDates.slice(0, 7).map(formatDayOption));
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [activeBranch.id, selectedService?.id, selectedDoctor?.id, selectedDateKey]);

  // Step 4: POST /appointments
  const handleConfirmBooking = async () => {
    if (!selectedService || !selectedDoctor || !selectedSlot) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await mydocApi.createAppointment({
        branch_id: activeBranch.id,
        master_id: selectedDoctor.id,
        service_ids: [selectedService.id],
        day: selectedDateKey,
        time_from: selectedSlot,
        cl_id: patient.id,
      });
      if (!res.ok) {
        setSubmitError(res.error || 'Не удалось подтвердить запись.');
        return;
      }
      setConfirmed(true);
      onBookingCreated();
    } catch {
      setSubmitError('Ошибка сети при создании записи.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <ArrowLeft size={18} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Запись к врачу</Text>
        </View>
        <TouchableOpacity onPress={onOpenBranchPicker} style={styles.branchChip} activeOpacity={0.8}>
          <Building2 size={14} color={COLORS.tealDark} />
          <Text style={styles.branchText} numberOfLines={1}>
            {activeBranch.shortName}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Step 1: Service */}
        <View style={styles.section}>
          <Text style={styles.stepTitle}>1. Выберите услугу</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.catRow}>
              {categories.map((cat) => {
                const active = cat === category;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => {
                      setCategory(cat);
                      const next = cat === 'Все' ? services : services.filter((s) => s.category === cat);
                      if (next.length > 0 && !next.some((s) => String(s.id) === String(selectedServiceId))) {
                        setSelectedServiceId(next[0].id);
                      }
                    }}
                    style={[styles.catChip, active && styles.catChipActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.catText, active && styles.catTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {loadingServices ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={COLORS.teal} />
              <Text style={styles.loadingText}>Загрузка услуг филиала...</Text>
            </View>
          ) : filteredServices.length === 0 ? (
            <View style={styles.loadingCard}>
              <Text style={styles.loadingText}>
                В выбранном филиале нет доступных услуг для онлайн-записи.
              </Text>
            </View>
          ) : (
            <View style={styles.listGap}>
              {filteredServices.slice(0, 12).map((srv) => {
                const selected = String(srv.id) === String(selectedService?.id);
                return (
                  <TouchableOpacity
                    key={String(srv.id)}
                    onPress={() => {
                      setSelectedServiceId(srv.id);
                      setConfirmed(false);
                    }}
                    style={[styles.serviceCard, selected && styles.cardSelected]}
                    activeOpacity={0.8}
                  >
                    <View style={styles.serviceBody}>
                      <Text style={styles.serviceName}>{srv.title}</Text>
                      <Text style={styles.serviceMeta}>
                        {srv.category} • {srv.durationMin} мин
                      </Text>
                    </View>
                    <Text style={styles.priceText}>{formatKzt(srv.price)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Step 2: Doctor */}
        <View style={styles.section}>
          <Text style={styles.stepTitle}>2. Выберите врача</Text>
          {loadingDoctors ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={COLORS.teal} />
              <Text style={styles.loadingText}>Поиск доступных врачей...</Text>
            </View>
          ) : doctors.length === 0 ? (
            <View style={styles.loadingCard}>
              <Text style={styles.loadingText}>Врачи для выбранной услуги не найдены.</Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.docRow}>
                {doctors.map((doc) => {
                  const selected = String(doc.id) === String(selectedDoctor?.id);
                  return (
                    <TouchableOpacity
                      key={String(doc.id)}
                      onPress={() => {
                        setSelectedDoctorId(doc.id);
                        setConfirmed(false);
                      }}
                      style={[styles.docCard, selected && styles.cardSelected]}
                      activeOpacity={0.8}
                    >
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{doc.initials}</Text>
                      </View>
                      <View style={styles.docInfo}>
                        <Text style={styles.docName} numberOfLines={1}>
                          {doc.fullname}
                        </Text>
                        <Text style={styles.docSpec} numberOfLines={1}>
                          {doc.specialty}
                        </Text>
                        <Text style={styles.docPrice}>
                          {formatKzt(doc.cost ?? selectedService?.price ?? 5000)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </View>

        {/* Step 3: Date & Slots */}
        <View style={styles.section}>
          <Text style={styles.stepTitle}>3. Дата и свободное время</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.catRow}>
              {availableDays.map((d) => {
                const active = d.key === selectedDateKey;
                return (
                  <TouchableOpacity
                    key={d.key}
                    onPress={() => {
                      setSelectedDateKey(d.key);
                      setConfirmed(false);
                    }}
                    style={[styles.dayBtn, active && styles.dayBtnActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dayText, active && styles.dayTextActive]}>
                      {d.shortLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {loadingSlots ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={COLORS.teal} />
              <Text style={styles.loadingText}>Получение свободных слотов...</Text>
            </View>
          ) : (
            <View style={styles.slotsGrid}>
              {slots.map((slot) => {
                const active = slot === selectedSlot;
                return (
                  <TouchableOpacity
                    key={slot}
                    onPress={() => {
                      setSelectedSlot(slot);
                      setConfirmed(false);
                    }}
                    style={[styles.slotPill, active && styles.slotPillActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.slotText, active && styles.slotTextActive]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Sticky Confirm Bar */}
      <View style={styles.bottomBar}>
        {Boolean(submitError) && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{submitError}</Text>
          </View>
        )}

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Итого к записи:</Text>
          <Text style={styles.summaryValue}>
            {selectedService
              ? `${formatKzt(selectedService.price)} • ${selectedSlot || '—'}`
              : 'Выберите услугу'}
          </Text>
        </View>

        <View style={styles.bottomBtns}>
          <TouchableOpacity
            disabled={submitting || !selectedService || !selectedDoctor || !selectedSlot}
            onPress={() => void handleConfirmBooking()}
            style={[
              styles.confirmBtn,
              (submitting || !selectedService || !selectedDoctor || !selectedSlot) && {
                opacity: 0.6,
              },
            ]}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : confirmed ? (
              <View style={styles.confirmedRow}>
                <CheckCircle2 size={18} color={COLORS.white} />
                <Text style={styles.confirmText}>Запись подтверждена</Text>
              </View>
            ) : (
              <Text style={styles.confirmText}>Подтвердить запись</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              onOpenPaymentStub(
                selectedService?.price ?? 8500,
                selectedService?.title ?? 'Оплата приёма'
              )
            }
            style={styles.payStubBtn}
            activeOpacity={0.8}
          >
            <CreditCard size={18} color={COLORS.tealDark} />
          </TouchableOpacity>
        </View>
      </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.slateBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  branchChip: {
    minHeight: 36,
    maxWidth: 150,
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
  },
  scrollContent: {
    padding: 16,
    gap: 20,
    paddingBottom: 24,
  },
  section: {
    gap: 10,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  catRow: {
    flexDirection: 'row',
    gap: 8,
  },
  catChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catChipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  catTextActive: {
    color: COLORS.white,
  },
  loadingCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  listGap: {
    gap: 8,
  },
  serviceCard: {
    minHeight: 62,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardSelected: {
    borderWidth: 2,
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealTint,
  },
  serviceBody: {
    flex: 1,
    gap: 2,
  },
  serviceName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  serviceMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  docRow: {
    flexDirection: 'row',
    gap: 10,
  },
  docCard: {
    width: 245,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  docInfo: {
    flex: 1,
    gap: 2,
  },
  docName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docSpec: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  docPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  dayBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  dayText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  dayTextActive: {
    color: COLORS.white,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slotPill: {
    width: '31%',
    minHeight: 44,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotPillActive: {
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
  bottomBar: {
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  errorBox: {
    backgroundColor: COLORS.redBg,
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.redText,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  bottomBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  confirmBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  confirmText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
  },
  payStubBtn: {
    width: 48,
    minHeight: 48,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.tealSoft,
    backgroundColor: COLORS.tealTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
