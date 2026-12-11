import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useApiQueueStatus } from '../api/client';
import { COLORS } from '../theme/tokens';

export function SyncBanner() {
  const { isProcessing, isWaitingRateLimit, pendingCount, currentLabel } =
    useApiQueueStatus();

  if (!isProcessing && !isWaitingRateLimit) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ActivityIndicator size="small" color={COLORS.teal} />
      <Text style={styles.text} numberOfLines={1}>
        {currentLabel || 'Синхронизация с MyDoc...'}
      </Text>
      {pendingCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>+{pendingCount}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.tealTint,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.tealSoft,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.tealDark,
  },
  badge: {
    backgroundColor: COLORS.tealSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.tealDark,
  },
});
