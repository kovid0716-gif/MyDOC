import { Building2, CreditCard, ExternalLink, FileText, Receipt } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ClinicBranch, FiscalReceipt, ProtocolDetailGroup, ProtocolRecord } from '../types/mydoc';
import { formatKzt } from '../utils/dateAlmaty';

interface MedcardScreenProps {
  activeBranch: ClinicBranch;
  protocols: ProtocolRecord[];
  receipts: FiscalReceipt[];
  loading: boolean;
  initialSubTab?: 'exams' | 'checks';
  onOpenBranchPicker: () => void;
  onOpenPaymentStub: (amount: number, title: string) => void;
}

function renderGroupData(data: ProtocolDetailGroup['data']) {
  if (typeof data === 'string') {
    return <Text style={styles.detailValue}>{data}</Text>;
  }
  return (
    <View style={styles.rowsList}>
      {data.map((row, idx) => (
        <View key={idx} style={styles.detailRow}>
          {Boolean(row.label) && <Text style={styles.detailLabel}>{row.label}: </Text>}
          <Text style={styles.detailValue}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function MedcardScreen({
  activeBranch,
  protocols,
  receipts,
  loading,
  initialSubTab = 'exams',
  onOpenBranchPicker,
  onOpenPaymentStub,
}: MedcardScreenProps) {
  const [tab, setTab] = useState<'exams' | 'checks'>(initialSubTab);

  const handleOpenOfdUrl = (url: string) => {
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Медкарта</Text>
        <TouchableOpacity onPress={onOpenBranchPicker} style={styles.branchChip} activeOpacity={0.8}>
          <Building2 size={14} color={COLORS.tealDark} />
          <Text style={styles.branchText} numberOfLines={1}>
            {activeBranch.shortName}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sub-tabs */}
      <View style={styles.tabsWrap}>
        <View style={styles.tabsBar}>
          <TouchableOpacity
            onPress={() => setTab('exams')}
            style={[styles.tabBtn, tab === 'exams' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'exams' && styles.tabTextActive]}>
              Осмотры ({protocols.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('checks')}
            style={[styles.tabBtn, tab === 'checks' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'checks' && styles.tabTextActive]}>
              Платежи и ОФД ({receipts.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color={COLORS.teal} />
            <Text style={styles.emptySub}>Загрузка данных медкарты...</Text>
          </View>
        ) : tab === 'exams' ? (
          protocols.length === 0 ? (
            <View style={styles.emptyCard}>
              <FileText size={28} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>Протоколы осмотров не найдены</Text>
              <Text style={styles.emptySub}>
                В филиале «{activeBranch.shortName}» осмотры пока отсутствуют.
              </Text>
            </View>
          ) : (
            protocols.map((prot) => (
              <View key={prot.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.dateText}>{prot.date}</Text>
                    <Text style={styles.cardTitle}>{prot.template}</Text>
                    <Text style={styles.docSub}>Врач: {prot.doctorShortName}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      prot.isLocalOnly ? styles.localBadge : styles.apiBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        prot.isLocalOnly ? styles.localText : styles.apiText,
                      ]}
                    >
                      {prot.isLocalOnly ? 'Локальная заглушка' : prot.status}
                    </Text>
                  </View>
                </View>

                {prot.details && prot.details.length > 0 ? (
                  <View style={styles.groupsList}>
                    {prot.details.map((grp, gIdx) => (
                      <View
                        key={`${prot.id}-g-${gIdx}`}
                        style={[
                          styles.groupBox,
                          gIdx === prot.details!.length - 1 && styles.groupHighlight,
                        ]}
                      >
                        <Text style={styles.groupTitle}>{grp.group_name}</Text>
                        {renderGroupData(grp.data)}
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.groupsList}>
                    {Boolean(prot.complaints) && (
                      <View style={styles.groupBox}>
                        <Text style={styles.groupTitle}>Жалобы и осмотр</Text>
                        <Text style={styles.detailValue}>{prot.complaints}</Text>
                        <Text style={styles.vitalsText}>
                          АД: {prot.vitals.bp} • ЧСС: {prot.vitals.hr} • t°: {prot.vitals.temp}
                        </Text>
                      </View>
                    )}
                    {Boolean(prot.diagnosis) && (
                      <View style={styles.groupBox}>
                        <Text style={styles.groupTitle}>Диагноз</Text>
                        <Text style={styles.detailValue}>{prot.diagnosis}</Text>
                      </View>
                    )}
                    {Boolean(prot.recommendations) && (
                      <View style={[styles.groupBox, styles.groupHighlight]}>
                        <Text style={styles.groupTitle}>Рекомендации и назначения</Text>
                        <Text style={styles.detailValue}>{prot.recommendations}</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            ))
          )
        ) : receipts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Receipt size={28} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Платежи и чеки отсутствуют</Text>
            <Text style={styles.emptySub}>
              Вы можете протестировать оплату через демо-окно Kaspi / WebKassa.
            </Text>
            <TouchableOpacity
              onPress={() => onOpenPaymentStub(8500, 'Тестовая оплата услуг')}
              style={styles.stubPayBtn}
            >
              <CreditCard size={16} color={COLORS.white} />
              <Text style={styles.stubPayText}>Открыть оплату Kaspi / WebKassa</Text>
            </TouchableOpacity>
          </View>
        ) : (
          receipts.map((rcpt) => (
            <View key={rcpt.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.cardTitle}>{rcpt.serviceTitle}</Text>
                  <Text style={styles.dateText}>
                    {rcpt.date} • {rcpt.paymentMethod}
                  </Text>
                </View>
                <Text style={styles.amountText}>{formatKzt(rcpt.amount)}</Text>
              </View>

              <View style={styles.ofdMeta}>
                <Text style={styles.ofdLine}>
                  Клиника: {rcpt.clinicName} • ККМ: {rcpt.kkmNumber} • ФД №{rcpt.fdNumber}
                </Text>
              </View>

              {rcpt.url ? (
                <TouchableOpacity
                  onPress={() => handleOpenOfdUrl(rcpt.url!)}
                  style={styles.ofdBtn}
                  activeOpacity={0.8}
                >
                  <ExternalLink size={16} color={COLORS.white} />
                  <Text style={styles.ofdBtnText}>Открыть фискальный чек ОФД</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => onOpenPaymentStub(rcpt.amount, rcpt.serviceTitle)}
                  style={styles.ofdOutlineBtn}
                  activeOpacity={0.8}
                >
                  <CreditCard size={16} color={COLORS.tealDark} />
                  <Text style={styles.ofdOutlineText}>Повтор чека / Kaspi Pay (заглушка)</Text>
                </TouchableOpacity>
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
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  branchChip: {
    minHeight: 36,
    maxWidth: 160,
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
  tabsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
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
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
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
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.tealDark,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  apiBadge: {
    backgroundColor: COLORS.tealSoft,
  },
  localBadge: {
    backgroundColor: COLORS.amberBg,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  apiText: {
    color: COLORS.tealDark,
  },
  localText: {
    color: COLORS.amberText,
  },
  groupsList: {
    gap: 8,
  },
  groupBox: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  groupHighlight: {
    backgroundColor: COLORS.tealTint,
    borderWidth: 1,
    borderColor: COLORS.tealSoft,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  rowsList: {
    gap: 4,
  },
  detailRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  detailValue: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textPrimary,
  },
  vitalsText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  amountText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  ofdMeta: {
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    padding: 10,
  },
  ofdLine: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  ofdBtn: {
    minHeight: 44,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ofdBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.white,
  },
  ofdOutlineBtn: {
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
  ofdOutlineText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
  stubPayBtn: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stubPayText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
});
