import { Search, User } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { mydocApi } from '../api/client';
import { COLORS, RADIUS } from '../theme/tokens';
import type { PatientRecord, ProtocolRecord } from '../types/mydoc';

interface DoctorPatientsScreenProps {
  localProtocols: ProtocolRecord[];
  onSelectPatient: (patientId: number | string) => void;
}

export function DoctorPatientsScreen({
  localProtocols,
  onSelectPatient,
}: DoctorPatientsScreenProps) {
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    mydocApi
      .findPatients(50)
      .then((list) => {
        if (active) setPatients(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fio.toLowerCase().includes(q) ||
        p.iin.includes(q) ||
        p.phone.replace(/\D/g, '').includes(q.replace(/\D/g, ''))
    );
  }, [patients, query]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Пациенты клиники</Text>
        <Text style={styles.countBadge}>{filtered.length}</Text>
      </View>

      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Search size={18} color={COLORS.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Поиск по ФИО, ИИН или телефону..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={COLORS.teal} />
          <Text style={styles.loadingText}>Загрузка картотеки пациентов...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.loadingCard}>
              <Text style={styles.loadingText}>Пациенты не найдены.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const localCount = localProtocols.filter(
              (pr) => String(pr.patientId) === String(item.id)
            ).length;
            return (
              <TouchableOpacity
                onPress={() => onSelectPatient(item.id)}
                style={styles.card}
                activeOpacity={0.8}
              >
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <User size={18} color={COLORS.tealDark} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.name}>{item.fio}</Text>
                    <Text style={styles.meta}>
                      {item.age} лет • {item.gender} • ИИН: {item.iin}
                    </Text>
                  </View>
                  {localCount > 0 && (
                    <View style={styles.localPill}>
                      <Text style={styles.localPillText}>+{localCount}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.phone}>Тел: {item.phone || '—'}</Text>
              </TouchableOpacity>
            );
          }}
        />
      )}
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
  countBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
    backgroundColor: COLORS.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  searchBox: {
    minHeight: 46,
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minHeight: 42,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  loadingCard: {
    margin: 16,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  listContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  meta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  localPill: {
    backgroundColor: COLORS.amberBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  localPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.amberText,
  },
  phone: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
