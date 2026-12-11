import {
  Calendar,
  CalendarPlus,
  ClipboardEdit,
  FileText,
  Home,
  User,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/tokens';
import type { DoctorTab, PatientTab, UserRole } from '../types/mydoc';

interface BottomTabBarProps {
  role: UserRole;
  patientTab: PatientTab;
  doctorTab: DoctorTab;
  onSelectPatientTab: (tab: PatientTab) => void;
  onSelectDoctorTab: (tab: DoctorTab) => void;
}

export function BottomTabBar({
  role,
  patientTab,
  doctorTab,
  onSelectPatientTab,
  onSelectDoctorTab,
}: BottomTabBarProps) {
  if (role === 'patient') {
    const items: { key: PatientTab; label: string; icon: (c: string) => React.ReactNode }[] = [
      { key: 'home', label: 'Главная', icon: (c) => <Home size={20} color={c} /> },
      { key: 'booking', label: 'Запись', icon: (c) => <CalendarPlus size={20} color={c} /> },
      { key: 'medcard', label: 'Медкарта', icon: (c) => <FileText size={20} color={c} /> },
      { key: 'profile', label: 'Профиль', icon: (c) => <User size={20} color={c} /> },
    ];

    return (
      <View style={styles.bar}>
        {items.map((item) => {
          const active = patientTab === item.key;
          const color = active ? COLORS.teal : COLORS.textSecondary;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.75}
              onPress={() => onSelectPatientTab(item.key)}
              style={styles.tabBtn}
            >
              {item.icon(color)}
              <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  }

  const doctorItems: { key: DoctorTab; label: string; icon: (c: string) => React.ReactNode }[] = [
    { key: 'schedule', label: 'Приёмы', icon: (c) => <Calendar size={20} color={c} /> },
    { key: 'patients', label: 'Пациенты', icon: (c) => <Users size={20} color={c} /> },
    { key: 'protocol', label: 'Протокол', icon: (c) => <ClipboardEdit size={20} color={c} /> },
    { key: 'profile', label: 'Профиль', icon: (c) => <User size={20} color={c} /> },
  ];

  return (
    <View style={styles.bar}>
      {doctorItems.map((item) => {
        const active = doctorTab === item.key;
        const color = active ? COLORS.teal : COLORS.textSecondary;
        return (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.75}
            onPress={() => onSelectDoctorTab(item.key)}
            style={styles.tabBtn}
          >
            {item.icon(color)}
            <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  labelActive: {
    color: COLORS.teal,
  },
});
