import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  formatCategoryLabel,
  formatCheckInStatusLabel,
  formatTimeShort,
} from '@/services/phase3-helpers';
import type { ClassSessionSummary } from '@/types/api';

export interface ClassSessionCardProps {
  session: ClassSessionSummary;
  showStudentActions: boolean;
  showStaffMeta: boolean;
  actionLoading?: boolean;
  onPress: () => void;
  onDirectCheckIn?: () => void;
  onRetroactiveCheckIn?: () => void;
}

export function ClassSessionCard({
  session,
  showStudentActions,
  showStaffMeta,
  actionLoading = false,
  onPress,
  onDirectCheckIn,
  onRetroactiveCheckIn,
}: ClassSessionCardProps) {
  const { colors } = useTheme();
  const isCancelled = session.status === 'CANCELLED';
  const myStatus = session.myCheckIn?.status ?? null;
  const isConfirmed = myStatus === 'CONFIRMED' || myStatus === 'APPROVED';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.pressed]}>
      <Card style={isCancelled ? { ...styles.card, ...styles.cancelledCard } : styles.card}>
        <View style={styles.topRow}>
          <View style={styles.timeRow}>
            <Ionicons name="time-outline" size={16} color={colors.brandPrimary} />
            <Text style={[styles.timeText, { color: colors.textPrimary }]}>
              {formatTimeShort(session.startTime)} – {formatTimeShort(session.endTime)}
            </Text>
          </View>

          <View style={styles.badgesRow}>
            {isCancelled ? (
              <View style={[styles.pill, { backgroundColor: `${colors.danger}22` }]}>
                <Text style={[styles.pillText, { color: colors.danger }]}>Cancelada</Text>
              </View>
            ) : session.adhoc ? (
              <View style={[styles.pill, { backgroundColor: `${colors.info}20` }]}>
                <Text style={[styles.pillText, { color: colors.info }]}>Reposição</Text>
              </View>
            ) : null}

            <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.pillText, { color: colors.textSecondary }]}>
                {formatCategoryLabel(session.category)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.infoBlock}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{session.title}</Text>
          <Text style={[styles.instructor, { color: colors.textSecondary }]}>
            Prof. {session.instructorName}
          </Text>
          {session.notes ? (
            <Text numberOfLines={2} style={[styles.notes, { color: colors.textMuted }]}>
              {session.notes}
            </Text>
          ) : null}
        </View>

        {showStaffMeta ? (
          <View style={styles.staffRow}>
            <View style={styles.staffStat}>
              <Ionicons name="people-outline" size={15} color={colors.textSecondary} />
              <Text style={[styles.staffText, { color: colors.textSecondary }]}>
                {session.confirmedCount} presente(s)
              </Text>
            </View>
            {session.pendingCount > 0 ? (
              <View style={[styles.pill, { backgroundColor: `${colors.warning}22` }]}>
                <Text style={[styles.pillText, { color: colors.warning }]}>
                  {session.pendingCount} pendente(s)
                </Text>
              </View>
            ) : (
              <View style={styles.openHint}>
                <Text style={[styles.openHintText, { color: colors.textMuted }]}>Detalhes</Text>
                <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
              </View>
            )}
          </View>
        ) : null}

        {showStudentActions && !isCancelled ? (
          <View style={styles.actionArea}>
            {isConfirmed ? (
              <View style={[styles.statusBar, { backgroundColor: `${colors.success}1C` }]}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={[styles.statusBarText, { color: colors.success }]}>
                  Presença confirmada
                </Text>
              </View>
            ) : myStatus === 'PENDING_APPROVAL' ? (
              <View style={[styles.statusBar, { backgroundColor: `${colors.warning}1E` }]}>
                <Ionicons name="time" size={18} color={colors.warning} />
                <Text style={[styles.statusBarText, { color: colors.warning }]}>
                  {formatCheckInStatusLabel(myStatus)}
                </Text>
              </View>
            ) : myStatus === 'REJECTED' ? (
              <View style={[styles.statusBar, { backgroundColor: `${colors.danger}1C` }]}>
                <Ionicons name="close-circle" size={18} color={colors.danger} />
                <Text style={[styles.statusBarText, { color: colors.danger }]}>
                  Solicitação recusada pelo professor
                </Text>
              </View>
            ) : session.checkinState === 'OPEN' && onDirectCheckIn ? (
              <Button
                label="Fazer check-in"
                loading={actionLoading}
                onPress={onDirectCheckIn}
              />
            ) : session.checkinState === 'RETROACTIVE_ALLOWED' && onRetroactiveCheckIn ? (
              <Button
                label="Solicitar presença"
                variant="secondary"
                loading={actionLoading}
                onPress={onRetroactiveCheckIn}
              />
            ) : session.checkinState === 'UPCOMING' ? (
              <Text style={[styles.windowHint, { color: colors.textMuted }]}>
                Check-in abre 15 min antes do início da aula.
              </Text>
            ) : (
              <Text style={[styles.windowHint, { color: colors.textMuted }]}>
                Janela de check-in encerrada.
              </Text>
            )}
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  card: {
    gap: Spacing.sm,
  },
  cancelledCard: {
    opacity: 0.65,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  pill: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  infoBlock: {
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  instructor: {
    fontSize: 13,
  },
  notes: {
    fontSize: 12,
    marginTop: 2,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  staffStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  staffText: {
    fontSize: 13,
    fontWeight: '500',
  },
  openHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  openHintText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionArea: {
    paddingTop: Spacing.xs,
  },
  statusBar: {
    minHeight: 42,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  statusBarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  windowHint: {
    fontSize: 12,
  },
});
