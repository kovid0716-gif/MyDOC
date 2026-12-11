import { Building2, Check, X } from 'lucide-react-native';
import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, RADIUS } from '../theme/tokens';
import type { ClinicBranch } from '../types/mydoc';

interface BranchPickerModalProps {
  visible: boolean;
  branches: ClinicBranch[];
  activeBranchId: number | string;
  onSelect: (branchId: number | string) => void;
  onClose: () => void;
}

export function BranchPickerModal({
  visible,
  branches,
  activeBranchId,
  onSelect,
  onClose,
}: BranchPickerModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Building2 size={20} color={COLORS.teal} />
              <Text style={styles.title}>Выберите филиал клиники</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            При смене филиала расписание, услуги, осмотры и платежи перезагружаются строго для выбранного branch_id.
          </Text>

          <ScrollView style={styles.list}>
            {branches.map((br) => {
              const selected = String(br.id) === String(activeBranchId);
              return (
                <TouchableOpacity
                  key={String(br.id)}
                  activeOpacity={0.75}
                  onPress={() => {
                    onSelect(br.id);
                    onClose();
                  }}
                  style={[styles.item, selected && styles.itemSelected]}
                >
                  <View style={styles.itemBody}>
                    <Text style={[styles.itemName, selected && styles.itemNameSelected]}>
                      {br.label}
                    </Text>
                    <Text style={styles.itemMeta}>
                      ID филиала: {String(br.id)}
                      {br.bin && br.bin !== '0' ? ` • БИН ${br.bin}` : ''}
                      {br.director ? ` • ${br.director}` : ''}
                    </Text>
                  </View>
                  {selected && <Check size={20} color={COLORS.teal} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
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
    gap: 12,
    maxHeight: '75%',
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
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  list: {
    marginTop: 4,
  },
  item: {
    minHeight: 60,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemSelected: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealTint,
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  itemNameSelected: {
    color: COLORS.tealDark,
  },
  itemMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
