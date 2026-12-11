import {
  CheckCircle2,
  CreditCard,
  Gift,
  QrCode,
  Scan,
  Sparkles,
  Video,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS } from '../theme/tokens';
import { formatKzt } from '../utils/dateAlmaty';

const STUB_BADGE = 'Демо-заглушка для прототипа (согласовано с организатором)';

interface StubModalProps {
  visible: boolean;
  onClose: () => void;
}

export function UziStubModal({ visible, onClose }: StubModalProps) {
  const [selectedFrame, setSelectedFrame] = useState<'scan' | 'video'>('scan');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Scan size={20} color={COLORS.teal} />
              <Text style={styles.title}>Фото и видео УЗИ</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.noticeBadge}>
            <Text style={styles.noticeText}>{STUB_BADGE}</Text>
          </View>

          <View style={styles.segmentRow}>
            <TouchableOpacity
              onPress={() => setSelectedFrame('scan')}
              style={[styles.segmentBtn, selectedFrame === 'scan' && styles.segmentActive]}
            >
              <Scan size={16} color={selectedFrame === 'scan' ? COLORS.white : COLORS.textSecondary} />
              <Text style={[styles.segmentText, selectedFrame === 'scan' && styles.segmentTextActive]}>
                Снимок УЗИ (DICOM)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setSelectedFrame('video')}
              style={[styles.segmentBtn, selectedFrame === 'video' && styles.segmentActive]}
            >
              <Video size={16} color={selectedFrame === 'video' ? COLORS.white : COLORS.textSecondary} />
              <Text style={[styles.segmentText, selectedFrame === 'video' && styles.segmentTextActive]}>
                Кинопетля (MP4)
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.uziViewport}>
            <View style={styles.uziOverlayTop}>
              <Text style={styles.uziOverlayText}>MINDRAY DC-80 • УЗИ ПОЧЕК / ОБП</Text>
              <Text style={styles.uziOverlayText}>MI 1.1 • TIs 0.4</Text>
            </View>
            <View style={styles.uziArcBox}>
              <View style={styles.uziArcInner}>
                <Scan size={36} color="#5EEAD4" />
                <Text style={styles.uziCenterLabel}>
                  {selectedFrame === 'scan'
                    ? 'Снимок №1 — В-режим (демо-превью)'
                    : 'Видеопетля 00:08 (демо-плеер)'}
                </Text>
              </View>
            </View>
            <Text style={styles.uziMetaBottom}>
              Текстовое описание исследования загружается напрямую из /patient-seeing в разделе «Медкарта».
            </Text>
          </View>

          <TouchableOpacity onPress={onClose} style={styles.primaryBtn} activeOpacity={0.8}>
            <Text style={styles.primaryBtnText}>Закрыть просмотр</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function BonusStubModal({ visible, onClose }: StubModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Gift size={20} color={COLORS.teal} />
              <Text style={styles.title}>Бонусы и кэшбэк</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.noticeBadge}>
            <Text style={styles.noticeText}>{STUB_BADGE}</Text>
          </View>

          <View style={styles.bonusCard}>
            <View style={styles.bonusHeader}>
              <Sparkles size={18} color={COLORS.tealSoft} />
              <Text style={styles.bonusCardLabel}>Доступный баланс бонусов</Text>
            </View>
            <Text style={styles.bonusAmount}>2 450 Б</Text>
            <Text style={styles.bonusSub}>1 бонус = 1 ₸ • Кэшбэк 5% с каждого приёма</Text>
          </View>

          <ScrollView style={styles.bonusList}>
            <View style={styles.bonusRow}>
              <View>
                <Text style={styles.bonusRowTitle}>УЗИ органов брюшной полости</Text>
                <Text style={styles.bonusRowDate}>Начислено • +5%</Text>
              </View>
              <Text style={styles.bonusPlus}>+425 Б</Text>
            </View>
            <View style={styles.bonusRow}>
              <View>
                <Text style={styles.bonusRowTitle}>Первичная консультация</Text>
                <Text style={styles.bonusRowDate}>Приветственный бонус MD</Text>
              </View>
              <Text style={styles.bonusPlus}>+2 025 Б</Text>
            </View>
          </ScrollView>

          <TouchableOpacity onPress={onClose} style={styles.primaryBtn} activeOpacity={0.8}>
            <Text style={styles.primaryBtnText}>Понятно</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

interface PaymentStubModalProps {
  visible: boolean;
  amount: number;
  title: string;
  onClose: () => void;
  onPaidSuccess?: (method: string) => void;
}

export function PaymentStubModal({
  visible,
  amount,
  title,
  onClose,
  onPaidSuccess,
}: PaymentStubModalProps) {
  const [method, setMethod] = useState<'kaspi' | 'webkassa'>('kaspi');
  const [paid, setPaid] = useState(false);

  const handlePay = () => {
    setPaid(true);
    onPaidSuccess?.(method === 'kaspi' ? 'Kaspi QR' : 'WebKassa / Карта');
  };

  const handleDismiss = () => {
    setPaid(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <CreditCard size={20} color={COLORS.teal} />
              <Text style={styles.title}>Онлайн-оплата</Text>
            </View>
            <TouchableOpacity onPress={handleDismiss} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.noticeBadge}>
            <Text style={styles.noticeText}>{STUB_BADGE}</Text>
          </View>

          <View style={styles.paySummary}>
            <Text style={styles.payTitle}>{title}</Text>
            <Text style={styles.payAmount}>{formatKzt(amount || 8500)}</Text>
          </View>

          {paid ? (
            <View style={styles.paidBox}>
              <CheckCircle2 size={36} color={COLORS.teal} />
              <Text style={styles.paidTitle}>Оплата проведена успешно</Text>
              <Text style={styles.paidSub}>
                Фискальный чек сформирован через {method === 'kaspi' ? 'Kaspi QR' : 'WebKassa'} (демо-режим).
              </Text>
            </View>
          ) : (
            <View style={styles.payOptions}>
              <TouchableOpacity
                onPress={() => setMethod('kaspi')}
                style={[styles.payMethod, method === 'kaspi' && styles.payMethodActive]}
                activeOpacity={0.8}
              >
                <QrCode size={22} color={method === 'kaspi' ? COLORS.teal : COLORS.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.payMethodTitle}>Kaspi Pay / Kaspi QR</Text>
                  <Text style={styles.payMethodSub}>Мгновенная оплата с приложением Kaspi.kz</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setMethod('webkassa')}
                style={[styles.payMethod, method === 'webkassa' && styles.payMethodActive]}
                activeOpacity={0.8}
              >
                <CreditCard size={22} color={method === 'webkassa' ? COLORS.teal : COLORS.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.payMethodTitle}>WebKassa / Банковская карта</Text>
                  <Text style={styles.payMethodSub}>Visa, Mastercard, Apple Pay / Google Pay</Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {paid ? (
            <TouchableOpacity onPress={handleDismiss} style={styles.primaryBtn} activeOpacity={0.8}>
              <Text style={styles.primaryBtnText}>Готово</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={handlePay} style={styles.primaryBtn} activeOpacity={0.8}>
              <Text style={styles.primaryBtnText}>
                Оплатить {formatKzt(amount || 8500)}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.slateBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBadge: {
    backgroundColor: COLORS.amberBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.amberText,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.bg,
  },
  segmentActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.white,
  },
  uziViewport: {
    backgroundColor: '#0F172A',
    borderRadius: RADIUS.card,
    padding: 14,
    gap: 12,
  },
  uziOverlayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  uziOverlayText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
  },
  uziArcBox: {
    height: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  uziArcInner: {
    alignItems: 'center',
    gap: 8,
  },
  uziCenterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E2E8F0',
    textAlign: 'center',
  },
  uziMetaBottom: {
    fontSize: 11,
    color: '#CBD5E1',
    lineHeight: 16,
  },
  bonusCard: {
    backgroundColor: COLORS.teal,
    borderRadius: RADIUS.card,
    padding: 16,
    gap: 6,
  },
  bonusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bonusCardLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.tealSoft,
  },
  bonusAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.white,
  },
  bonusSub: {
    fontSize: 12,
    color: COLORS.tealSoft,
  },
  bonusList: {
    maxHeight: 150,
  },
  bonusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  bonusRowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  bonusRowDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  bonusPlus: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.teal,
  },
  paySummary: {
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  payTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  payAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.teal,
  },
  payOptions: {
    gap: 10,
  },
  payMethod: {
    minHeight: 56,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  payMethodActive: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealTint,
  },
  payMethodTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  payMethodSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  paidBox: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  paidTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  paidSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.button,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
  },
});
