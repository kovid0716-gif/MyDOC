import { ArrowRight, Building2, Calendar, ChevronDown } from 'lucide-react-native';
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
import { StatusBadge } from '../components/StatusBadge';
import { COLORS, RADIUS } from '../theme/tokens';
import type { Appointment, ClinicBranch, DoctorProfile } from '../types/mydoc';
import { getUpcomingAlmatyDays } from '../utils/dateAlmaty';

interface DoctorScheduleScreenProps {
  doctor: DoctorProfile;
  branches: ClinicBranch[];
  activeBranch: ClinicBranch;
  onSelectBranch: (branchId: number | string) => void;
  onOpenPatientProtocol: (patientId: number | string) => void;
}

export function DoctorScheduleScreen({
  doctor,
  branches,
  activeBranch,
  onSelectBranch,
  onOpenPatientProtocol,
}: DoctorScheduleScreenProps) {
  const days = useMemo(() => getUpcomingAlmatyDays(5), []);
  const [selectedDay, setSelectedDay] = useState(days[0].key);
  const [showAllDays, setShowAllDays] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const allowedBranches = useMemo(() => {
    if (!doctor.branchIds || doctor.branchIds.length === 0) return branches;
    const filtered = branches.filter((b) =>
      doctor.branchIds.map(String).includes(String(b.id))
    );
    return filtered.length > 0 ? filtered : branches;
  }, [branches, doctor.branchIds]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setAppointments([]);

    mydocApi
      .getDoctorJournal(activeBranch.id, doctor.id, showAllDays ? undefined : selectedDay)
      .then((list) => {
        if (!active) return;
        const sorted = [...list].sort((a, b) => {
          const cmp = b.dateKey.localeCompare(a.dateKey);
          return cmp !== 0 ? cmp : a.timeSlot.localeCompare(b.timeSlot);
        });
        setAppointments(sorted);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeBranch.id, doctor.id, selectedDay, showAllDays]);

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.docTitle} numberOfLines={1}>
              Д-р {doctor.fullname}
            </Text>
            <Text style={styles.docSpec}>
              {doctor.specialty} • ID {String(doctor.id)}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setBranchDropdownOpen((p) => !p)}
            style={styles.branchBtn}
            activeOpacity={0.8}
          >
            <Building2 size={14} color={COLORS.tealDark} />
            <Text style={styles.branchText} numberOfLines={1}>
              {activeBranch.shortName}
            </Text>
            <ChevronDown size={14} color={COLORS.tealDark} />
          </TouchableOpacity>
        </View>

        {branchDropdownOpen && (
          <View style={styles.branchList}>
            {allowedBranches.map((br) => {
              const selected = String(br.id) === String(activeBranch.id);
              return (
                <TouchableOpacity
                  key={String(br.id)}
                  onPress={() => {
                    onSelectBranch(br.id);
                    setBranchDropdownOpen(false);
                  }}
                  style={[styles.branchItem, selected && styles.branchItemActive]}
                >
                  <Text style={[styles.branchItemText, selected && styles.branchItemTextActive]}>
                    {br.label}
                  </Text>
                  <Text style={styles.branchIdText}>branch_id={String(br.id)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.sectionTitle}>Расписание приёмов</Text>
          {showAllDays ? (
            <TouchableOpacity onPress={() => setShowAllDays(false)}>
              <Text style={styles.linkText}>Только выбранный день</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.countText}>{appointments.length} зап.</Text>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.daysRow}>
            {days.map((d) => {
              const active = !showAllDays && d.key === selectedDay;
              return (
                <TouchableOpacity
                  key={d.key}
                  onPress={() => {
                    setShowAllDays(false);
                    setSelectedDay(d.key);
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

        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color={COLORS.teal} />
            <Text style={styles.emptySub}>Загрузка приёмов врача...</Text>
          </View>
        ) : appointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Calendar size={28} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>
              На {selectedDay} в «{activeBranch.shortName}» записей нет
            </Text>
            <Text style={styles.emptySub}>
              Выберите другую дату или откройте все записи этого врача.
            </Text>
            {!showAllDays && (
              <TouchableOpacity
                onPress={() => setShowAllDays(true)}
                style={styles.allDaysBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.allDaysText}>Показать все записи врача</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          appointments.map((apt) => (
            <TouchableOpacity
              key={String(apt.id)}
              onPress={() => onOpenPatientProtocol(apt.patientId)}
              style={styles.aptCard}
              activeOpacity={0.8}
            >
              <View style={styles.aptTop}>
                <Text style={styles.aptTime}>
                  {showAllDays ? `${apt.dateLabel} • ${apt.timeRange}` : apt.timeRange}
                </Text>
                <StatusBadge statusCode={apt.statusCode} statusLabel={apt.statusLabel} />
              </View>

              <Text style={styles.patientName}>{apt.patientName}</Text>
              <Text style={styles.serviceText}>{apt.serviceTitle}</Text>

              <View style={styles.openCardRow}>
                <Text style={styles.openCardText}>Открыть карту и протокол</Text>
                <ArrowRight size={15} color={COLORS.teal} />
              </View>
            </TouchableOpacity>
          ))
        )}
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
    gap: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docSpec: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  branchBtn: {
    minHeight: 38,
    maxWidth: 155,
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
  branchList: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  branchItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  branchItemActive: {
    backgroundColor: COLORS.tealTint,
  },
  branchItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  branchItemTextActive: {
    color: COLORS.tealDark,
    fontWeight: '700',
  },
  branchIdText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  countText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.teal,
    textDecorationLine: 'underline',
  },
  daysRow: {
    flexDirection: 'row',
    gap: 8,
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
  allDaysBtn: {
    marginTop: 6,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allDaysText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  aptCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  aptTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aptTime: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  patientName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  serviceText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  openCardRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  openCardText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.teal,
  },
});
