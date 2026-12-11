import { ArrowLeft, CheckSquare, FileCheck2, Square } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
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
import type { PatientRecord, ProtocolRecord } from '../types/mydoc';
import { formatAlmatyDate, formatDisplayDateRu } from '../utils/dateAlmaty';

const TEMPLATES = [
  {
    id: 'consult',
    label: 'Консультативный приём терапевта',
    complaints: 'Периодические головные боли, подъёмы АД до 140/90 в вечернее время.',
    objective: 'АД 130/85 мм рт. ст., ЧСС 76 уд/мин, t° 36.6 °C. Тоны сердца ясные.',
    diagnosis: 'I10 — Эссенциальная (первичная) гипертензия',
    recommendations: 'Дневник АД 2 раза в день, контроль через 14 дней.',
  },
  {
    id: 'uzi',
    label: 'УЗИ органов брюшной полости',
    complaints: 'Тяжесть в правом подреберье после приёма пищи.',
    objective: 'Печень не увеличена, контуры ровные, эхогенность однородная.',
    diagnosis: 'Z01.8 — Ультразвуковое исследование органов брюшной полости',
    recommendations: 'Диета стол №5, консультация гастроэнтеролога.',
  },
];

interface ProtocolEditorScreenProps {
  patientId: number | string;
  branchId: number | string;
  doctorShortName: string;
  localProtocols: ProtocolRecord[];
  onBack: () => void;
  onSaveProtocol: (prot: ProtocolRecord) => Promise<void>;
}

export function ProtocolEditorScreen({
  patientId,
  branchId,
  doctorShortName,
  localProtocols,
  onBack,
  onSaveProtocol,
}: ProtocolEditorScreenProps) {
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [apiHistory, setApiHistory] = useState<ProtocolRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'new' | 'history'>('new');

  const [tplIdx, setTplIdx] = useState(0);
  const [complaints, setComplaints] = useState(TEMPLATES[0].complaints);
  const [objective, setObjective] = useState(TEMPLATES[0].objective);
  const [diagnosis, setDiagnosis] = useState(TEMPLATES[0].diagnosis);
  const [recommendations, setRecommendations] = useState(TEMPLATES[0].recommendations);
  const [attachStamp, setAttachStamp] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    Promise.all([
      mydocApi.getPatientById(patientId),
      mydocApi.getPatientSeeing(patientId),
    ])
      .then(([pat, seeing]) => {
        if (!active) return;
        setPatient(pat);
        setApiHistory(seeing);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [patientId]);

  const patientLocal = localProtocols.filter(
    (p) => String(p.patientId) === String(patientId)
  );
  const combinedHistory = [...patientLocal, ...apiHistory];

  const handleSelectTemplate = (idx: number) => {
    const t = TEMPLATES[idx];
    setTplIdx(idx);
    setComplaints(t.complaints);
    setObjective(t.objective);
    setDiagnosis(t.diagnosis);
    setRecommendations(t.recommendations);
    setSavedNotice(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const record: ProtocolRecord = {
        id: `local-prot-${Date.now()}`,
        patientId,
        branchId,
        patientName: patient?.fio ?? `Пациент #${patientId}`,
        date: formatDisplayDateRu(formatAlmatyDate()),
        doctorShortName,
        status: 'Локальная заглушка (POST /patient-seeing отсутствует в API v1.1)',
        template: TEMPLATES[tplIdx].label,
        complaints: `${complaints}\nОбъективно: ${objective}`,
        vitals: { bp: '130/85', hr: '76 уд/м', temp: '36.6 °C' },
        diagnosis,
        recommendations,
        hasDigitalStamp: attachStamp,
        isLocalOnly: true,
      };
      await onSaveProtocol(record);
      setSavedNotice(true);
      setTab('history');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <ArrowLeft size={18} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Карта и протокол осмотра</Text>
          <Text style={styles.headerSub}>
            Локальная заглушка (POST /patient-seeing отсутствует в API v1.1)
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Patient Profile Card */}
        {loading ? (
          <View style={styles.card}>
            <ActivityIndicator size="small" color={COLORS.teal} />
            <Text style={styles.metaText}>Загрузка карточки пациента...</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.patName}>{patient?.fio ?? `Пациент #${patientId}`}</Text>
            <Text style={styles.metaText}>
              {patient?.age ?? '—'} лет • {patient?.gender ?? '—'} • ДР: {patient?.dob ?? '—'}
            </Text>
            <Text style={styles.metaText}>
              ИИН: {patient?.iin ?? '—'} • Тел: {patient?.phone ?? '—'}
            </Text>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabsBar}>
          <TouchableOpacity
            onPress={() => setTab('new')}
            style={[styles.tabBtn, tab === 'new' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'new' && styles.tabTextActive]}>
              Новый протокол
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('history')}
            style={[styles.tabBtn, tab === 'history' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'history' && styles.tabTextActive]}>
              История осмотров ({combinedHistory.length})
            </Text>
          </TouchableOpacity>
        </View>

        {savedNotice && (
          <View style={styles.savedBanner}>
            <FileCheck2 size={16} color={COLORS.tealDark} />
            <Text style={styles.savedBannerText}>
              Локальная заглушка (POST /patient-seeing отсутствует в API v1.1) — сохранено в AsyncStorage и добавлено в осмотры пациента.
            </Text>
          </View>
        )}

        {tab === 'new' ? (
          <View style={styles.formGap}>
            <View style={styles.tplRow}>
              {TEMPLATES.map((t, idx) => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => handleSelectTemplate(idx)}
                  style={[styles.tplChip, tplIdx === idx && styles.tplChipActive]}
                >
                  <Text style={[styles.tplText, tplIdx === idx && styles.tplTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.fieldCard}>
              <Text style={styles.fieldLabel}>Жалобы</Text>
              <TextInput
                value={complaints}
                onChangeText={setComplaints}
                multiline
                style={styles.textArea}
              />
            </View>

            <View style={styles.fieldCard}>
              <Text style={styles.fieldLabel}>Объективный осмотр</Text>
              <TextInput
                value={objective}
                onChangeText={setObjective}
                multiline
                style={styles.textArea}
              />
            </View>

            <View style={styles.fieldCard}>
              <Text style={styles.fieldLabel}>Диагноз</Text>
              <TextInput
                value={diagnosis}
                onChangeText={setDiagnosis}
                style={styles.singleInput}
              />
            </View>

            <View style={styles.fieldCard}>
              <Text style={styles.fieldLabel}>Назначения</Text>
              <TextInput
                value={recommendations}
                onChangeText={setRecommendations}
                multiline
                style={styles.textArea}
              />
            </View>

            <TouchableOpacity
              onPress={() => setAttachStamp((p) => !p)}
              style={styles.stampCard}
              activeOpacity={0.8}
            >
              {attachStamp ? (
                <CheckSquare size={22} color={COLORS.teal} />
              ) : (
                <Square size={22} color={COLORS.textMuted} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.stampTitle}>Прикрепить PNG подпись и печать врача</Text>
                <Text style={styles.stampSub}>
                  {attachStamp
                    ? `ЭЦП врача (${doctorShortName}) активна`
                    : 'Без электронной печати'}
                </Text>
              </View>
              {attachStamp && (
                <View style={styles.stampBox}>
                  <Text style={styles.stampBoxText}>ЭЦП • MD</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              disabled={saving}
              onPress={() => void handleSave()}
              style={styles.saveBtn}
              activeOpacity={0.85}
            >
              {saving ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.saveBtnText}>Сохранить протокол</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : combinedHistory.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.metaText}>Осмотры для данного пациента не найдены.</Text>
          </View>
        ) : (
          combinedHistory.map((prot) => (
            <View key={prot.id} style={styles.card}>
              <View style={styles.histTop}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.metaText}>{prot.date} • {prot.doctorShortName}</Text>
                  <Text style={styles.patName}>{prot.template}</Text>
                </View>
                <View
                  style={[
                    styles.histBadge,
                    prot.isLocalOnly ? styles.histBadgeLocal : styles.histBadgeApi,
                  ]}
                >
                  <Text
                    style={[
                      styles.histBadgeText,
                      prot.isLocalOnly ? styles.histTextLocal : styles.histTextApi,
                    ]}
                  >
                    {prot.isLocalOnly ? 'Локальная заглушка' : prot.status}
                  </Text>
                </View>
              </View>

              {prot.details && prot.details.length > 0 ? (
                prot.details.map((grp, idx) => (
                  <View key={idx} style={styles.detailGroup}>
                    <Text style={styles.groupName}>{grp.group_name}</Text>
                    {Array.isArray(grp.data) ? (
                      grp.data.map((r, rIdx) => (
                        <Text key={rIdx} style={styles.detailLine}>
                          {r.label ? `${r.label}: ` : ''}{r.value}
                        </Text>
                      ))
                    ) : (
                      <Text style={styles.detailLine}>{grp.data}</Text>
                    )}
                  </View>
                ))
              ) : (
                <View style={styles.detailGroup}>
                  <Text style={styles.detailLine}>{prot.complaints}</Text>
                  {Boolean(prot.diagnosis) && (
                    <Text style={styles.detailLine}>Диагноз: {prot.diagnosis}</Text>
                  )}
                  <Text style={[styles.detailLine, { color: COLORS.tealDark, fontWeight: '600' }]}>
                    Назначения: {prot.recommendations}
                  </Text>
                  {prot.hasDigitalStamp && (
                    <Text style={styles.stampConfirm}>Подпись и PNG-печать врача прикреплены</Text>
                  )}
                </View>
              )}
            </View>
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
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.amberText,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  patName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.teal,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.white,
  },
  savedBanner: {
    backgroundColor: COLORS.tealSoft,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.tealDark,
  },
  formGap: {
    gap: 10,
  },
  tplRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tplChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  tplChipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  tplText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tplTextActive: {
    color: COLORS.white,
  },
  fieldCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  textArea: {
    minHeight: 64,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    padding: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  singleInput: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  stampCard: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stampTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  stampSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  stampBox: {
    borderWidth: 1.5,
    borderColor: COLORS.teal,
    borderRadius: 8,
    backgroundColor: COLORS.tealTint,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  stampBoxText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
  },
  histTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  histBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  histBadgeApi: {
    backgroundColor: COLORS.tealSoft,
  },
  histBadgeLocal: {
    backgroundColor: COLORS.amberBg,
  },
  histBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  histTextApi: {
    color: COLORS.tealDark,
  },
  histTextLocal: {
    color: COLORS.amberText,
  },
  detailGroup: {
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    padding: 10,
    gap: 4,
    marginTop: 4,
  },
  groupName: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  detailLine: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textPrimary,
  },
  stampConfirm: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.teal,
    marginTop: 4,
  },
});
