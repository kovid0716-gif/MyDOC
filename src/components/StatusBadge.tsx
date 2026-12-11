import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/tokens';
import type { JournalStatusCode } from '../types/mydoc';

interface StatusBadgeProps {
  statusCode: JournalStatusCode;
  statusLabel: string;
}

export function StatusBadge({ statusCode, statusLabel }: StatusBadgeProps) {
  const palette = (() => {
    switch (statusCode) {
      case 1: // Ожидание
        return { bg: COLORS.amberBg, text: COLORS.amberText };
      case 2: // Пришёл
        return { bg: COLORS.greenBg, text: COLORS.greenText };
      case 3: // Не пришёл
        return { bg: COLORS.redBg, text: COLORS.redText };
      case 4: // Подтвердил
        return { bg: COLORS.tealSoft, text: COLORS.tealDark };
      case 5: // Предоплата
        return { bg: COLORS.blueBg, text: COLORS.blueText };
      default:
        return { bg: COLORS.slateBg, text: COLORS.textSecondary };
    }
  })();

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]}>{statusLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
