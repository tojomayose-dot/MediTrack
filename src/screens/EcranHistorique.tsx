import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Badge, EmptyState } from '../components/common';
import { colors, radius, spacing, typography } from '../constants/theme';
import { getIntakeHistory } from '../database/priseRepo';
import type { IntakeLog } from '../types/modeles';
import {
  formatClockTime,
  formatDateLongCapitalized,
  getRelativeDayLabel,
} from '../utils/utilitairesDate';

type HistoryFilter = 'all' | 'taken' | 'missed';

interface HistorySection {
  title: string;
  data: IntakeLog[];
}

function sectionTitleFor(dateKey: string): string {
  const relative = getRelativeDayLabel(dateKey);
  if (relative) return `${relative} · ${formatDateLongCapitalized(dateKey)}`;
  return formatDateLongCapitalized(dateKey);
}

function HistoryRow({ log }: { log: IntakeLog }) {
  const isTaken = log.status === 'taken';
  return (
    <View style={styles.logCard}>
      <View style={styles.timeColumn}>
        <Text style={styles.logTime}>{log.scheduledTime}</Text>
      </View>
      <View style={styles.logContent}>
        <Text style={styles.logName} numberOfLines={1}>
          {log.treatmentName}
        </Text>
        <Text style={styles.logDosage} numberOfLines={1}>
          {log.dosage || 'Dosage non précisé'}
        </Text>
        {isTaken && log.takenAt ? (
          <Text style={styles.logTakenAt}>Prise à {formatClockTime(log.takenAt)}</Text>
        ) : null}
      </View>
      <Badge
        label={isTaken ? 'Prise' : 'Manquée'}
        tone={isTaken ? 'success' : 'danger'}
        icon={isTaken ? 'checkmark-circle-outline' : 'close-circle-outline'}
      />
    </View>
  );
}

export function HistoryScreen() {
  const [logs, setLogs] = useState<IntakeLog[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const history = await getIntakeHistory();
      setLogs(history);
    } catch (error) {
      console.warn('[history] Erreur de chargement :', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const stats = useMemo(() => {
    const taken = logs.filter((log) => log.status === 'taken').length;
    const missed = logs.filter((log) => log.status === 'missed').length;
    const total = taken + missed;
    return {
      taken,
      missed,
      total,
      adherence: total > 0 ? Math.round((taken / total) * 100) : 0,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return logs;
    return logs.filter((log) => log.status === filter);
  }, [logs, filter]);

  const sections = useMemo<HistorySection[]>(() => {
    const grouped = new Map<string, IntakeLog[]>();
    for (const log of filteredLogs) {
      const existing = grouped.get(log.scheduledDate);
      if (existing) {
        existing.push(log);
      } else {
        grouped.set(log.scheduledDate, [log]);
      }
    }
    return Array.from(grouped.entries()).map(([date, data]) => ({
      title: date,
      data,
    }));
  }, [filteredLogs]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Chargement de l&apos;historique…</Text>
      </View>
    );
  }

  const filters: { key: HistoryFilter; label: string; count: number }[] = [
    { key: 'all', label: 'Toutes', count: stats.total },
    { key: 'taken', label: 'Prises', count: stats.taken },
    { key: 'missed', label: 'Manquées', count: stats.missed },
  ];

  const listHeader = (
    <View>
      <View style={styles.statsRow}>
        <View style={[styles.statCard, styles.statTaken]}>
          <Ionicons name="checkmark-circle-outline" size={18} color={colors.success} />
          <Text style={[styles.statNumber, { color: colors.successDark }]}>{stats.taken}</Text>
          <Text style={styles.statLabel}>Prises</Text>
        </View>
        <View style={[styles.statCard, styles.statMissed]}>
          <Ionicons name="close-circle-outline" size={18} color={colors.danger} />
          <Text style={[styles.statNumber, { color: colors.dangerDark }]}>{stats.missed}</Text>
          <Text style={styles.statLabel}>Manquées</Text>
        </View>
        <View style={[styles.statCard, styles.statAdherence]}>
          <Ionicons name="trending-up-outline" size={18} color={colors.primary} />
          <Text style={[styles.statNumber, { color: colors.primaryDark }]}>
            {stats.adherence}%
          </Text>
          <Text style={styles.statLabel}>Observance</Text>
        </View>
      </View>

      <View style={styles.filtersRow}>
        {filters.map((item) => {
          const active = filter === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setFilter(item.key)}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {item.label} ({item.count})
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const emptyComponent =
    logs.length === 0 ? (
      <EmptyState
        icon="calendar-clear-outline"
        title="Aucun historique"
        message="Les prises que vous enregistrerez apparaîtront ici, jour après jour."
      />
    ) : (
      <EmptyState
        icon="funnel-outline"
        title="Aucune prise"
        message="Aucune prise ne correspond à ce filtre."
      />
    );

  return (
    <SectionList
      style={styles.screen}
      sections={sections}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <HistoryRow log={item} />}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{sectionTitleFor(section.title)}</Text>
        </View>
      )}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={emptyComponent}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  loadingText: {
    fontSize: typography.size.md,
    color: colors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    gap: 2,
  },
  statTaken: {
    backgroundColor: colors.successLight,
    borderColor: '#BBF7D0',
  },
  statMissed: {
    backgroundColor: colors.dangerLight,
    borderColor: '#FECACA',
  },
  statAdherence: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryLight,
  },
  statNumber: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
  },
  statLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.textSecondary,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  filterPill: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: colors.white,
  },
  sectionHeader: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  timeColumn: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTime: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  logContent: {
    flex: 1,
  },
  logName: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.semibold,
    color: colors.text,
  },
  logDosage: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    marginTop: 1,
  },
  logTakenAt: {
    fontSize: typography.size.xs,
    color: colors.successDark,
    marginTop: 3,
    fontWeight: typography.weight.medium,
  },
});
