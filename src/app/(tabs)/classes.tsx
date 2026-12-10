import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClassSessionCard } from '@/components/class-session-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { checkInService, classSessionService } from '@/services/class-service';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import { canManageStudents } from '@/services/phase2-helpers';
import {
  CALENDAR_WEEKDAY_HEADERS,
  addDaysToIsoDate,
  buildMonthGrid,
  buildWeekStrip,
  formatCategoryLabel,
  formatMonthYearLabel,
  getMonthDateRange,
  shiftYearMonth,
  toLocalIsoDate,
} from '@/services/phase3-helpers';
import { useSession } from '@/stores/session-context';
import type { ClassCategory, ClassSessionSummary } from '@/types/api';

type CalendarViewMode = 'WEEK' | 'MONTH';

const CATEGORY_FILTERS: ClassCategory[] = ['ALL', 'ADULT', 'KIDS'];

export default function ClassesTabScreen() {
  const { colors } = useTheme();
  const {
    activeAcademyId,
    activeMembership,
    activeAcademyDependents,
    activeDependentMembershipId,
    withAuth,
  } = useSession();

  const isStaff = canManageStudents(activeMembership);
  const isGuardianOnly = activeMembership?.role === 'GUARDIAN';
  const effectiveStudentId =
    activeDependentMembershipId ??
    (isGuardianOnly && activeAcademyDependents.length === 1
      ? activeAcademyDependents[0].membershipId
      : null);

  const todayIso = toLocalIsoDate();
  const [todayYear, todayMonth] = todayIso.split('-').map(Number);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('WEEK');
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [displayYear, setDisplayYear] = useState(todayYear);
  const [displayMonth, setDisplayMonth] = useState(todayMonth);
  const [categoryFilter, setCategoryFilter] = useState<ClassCategory>('ALL');
  const [sessions, setSessions] = useState<ClassSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busySessionId, setBusySessionId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info';
    title: string;
    message?: string;
  } | null>(null);

  const weekStrip = useMemo(() => buildWeekStrip(selectedDate, todayIso), [selectedDate, todayIso]);
  const monthGrid = useMemo(
    () => buildMonthGrid(displayYear, displayMonth, todayIso),
    [displayYear, displayMonth, todayIso],
  );

  const queryRange = useMemo(() => {
    if (viewMode === 'MONTH') {
      return getMonthDateRange(displayYear, displayMonth);
    }
    return {
      from: weekStrip[0].isoDate,
      to: weekStrip[6].isoDate,
    };
  }, [viewMode, displayYear, displayMonth, weekStrip]);

  const loadRangeSessions = useCallback(
    async (isRefresh = false) => {
      if (!activeAcademyId) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const list = await withAuth((token) =>
          classSessionService.list(token, activeAcademyId, {
            from: queryRange.from,
            to: queryRange.to,
            category: categoryFilter,
            studentMembershipId: effectiveStudentId,
          }),
        );
        setSessions(list);
      } catch (error) {
        setFeedback({
          tone: 'danger',
          title: 'Erro ao carregar grade',
          message: error instanceof ApiError ? error.message : 'Tente novamente.',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeAcademyId, queryRange.from, queryRange.to, categoryFilter, effectiveStudentId, withAuth],
  );

  useFocusEffect(
    useCallback(() => {
      loadRangeSessions(false);
    }, [loadRangeSessions]),
  );

  const daySessions = useMemo(
    () => sessions.filter((s) => s.sessionDate === selectedDate),
    [sessions, selectedDate],
  );

  const sessionCountByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of sessions) {
      if (s.status !== 'CANCELLED') {
        map[s.sessionDate] = (map[s.sessionDate] ?? 0) + 1;
      }
    }
    return map;
  }, [sessions]);

  const selectDateAndSyncMonth = (isoDate: string) => {
    setSelectedDate(isoDate);
    const [y, m] = isoDate.split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setDisplayYear(y);
      setDisplayMonth(m);
    }
  };

  const handleShiftMonth = (delta: number) => {
    const next = shiftYearMonth(displayYear, displayMonth, delta);
    setDisplayYear(next.year);
    setDisplayMonth(next.month);
    const mm = String(next.month).padStart(2, '0');
    setSelectedDate(`${next.year}-${mm}-01`);
  };

  const handleGoToday = () => {
    setSelectedDate(todayIso);
    setDisplayYear(todayYear);
    setDisplayMonth(todayMonth);
  };

  const handleSwitchViewMode = (nextMode: CalendarViewMode) => {
    setViewMode(nextMode);
    if (nextMode === 'MONTH') {
      const [y, m] = selectedDate.split('-').map(Number);
      setDisplayYear(y);
      setDisplayMonth(m);
    }
  };

  const handleDirectCheckIn = async (session: ClassSessionSummary) => {
    if (!activeAcademyId) {
      return;
    }
    setBusySessionId(session.id);
    setFeedback(null);
    try {
      await withAuth((token) =>
        checkInService.direct(token, activeAcademyId, {
          classSessionId: session.id,
          studentMembershipId: effectiveStudentId,
        }),
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({ tone: 'success', title: 'Presença confirmada! Bom treino, Oss!' });
      await loadRangeSessions(true);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Check-in não realizado',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setBusySessionId(null);
    }
  };

  const handleRetroactive = async (session: ClassSessionSummary) => {
    if (!activeAcademyId) {
      return;
    }
    setBusySessionId(session.id);
    setFeedback(null);
    try {
      await withAuth((token) =>
        checkInService.requestRetroactive(token, activeAcademyId, {
          classSessionId: session.id,
          studentMembershipId: effectiveStudentId,
        }),
      );
      setFeedback({
        tone: 'info',
        title: 'Solicitação enviada!',
        message: 'O professor será notificado para confirmar sua presença.',
      });
      await loadRangeSessions(true);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível solicitar presença',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setBusySessionId(null);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadRangeSessions(true)}
            tintColor={colors.brandPrimary}
          />
        }>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Aulas</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {formatIsoDateToBr(selectedDate)}
              {selectedDate === todayIso ? ' • Hoje' : ''}
            </Text>
          </View>

          {isStaff ? (
            <Pressable
              onPress={() => router.push('/schedule-form')}
              style={[styles.addBtn, { backgroundColor: colors.brandPrimary }]}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Nova aula</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Alternador Semana / Mês completo + atalho Posições & Fotos */}
        <View style={styles.modeRow}>
          <View style={styles.modeGroup}>
            <Chip
              label="Semana"
              selected={viewMode === 'WEEK'}
              onPress={() => handleSwitchViewMode('WEEK')}
            />
            <Chip
              label="Mês completo"
              selected={viewMode === 'MONTH'}
              onPress={() => handleSwitchViewMode('MONTH')}
            />
          </View>
          <Pressable
            onPress={() => router.push('/media-feed')}
            style={[
              styles.mediaShortcutBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle,
              },
            ]}>
            <Ionicons name="images-outline" size={15} color={colors.brandPrimary} />
            <Text style={[styles.mediaShortcutText, { color: colors.textPrimary }]}>
              Posições & Fotos
            </Text>
          </Pressable>
        </View>

        {viewMode === 'WEEK' ? (
          <>
            <View style={styles.weekNav}>
              <Pressable
                onPress={() => selectDateAndSyncMonth(addDaysToIsoDate(selectedDate, -7))}
                style={[
                  styles.navPill,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}>
                <Ionicons name="chevron-back" size={16} color={colors.textPrimary} />
                <Text style={[styles.navPillText, { color: colors.textPrimary }]}>Anterior</Text>
              </Pressable>

              <Pressable
                onPress={handleGoToday}
                style={[
                  styles.navPill,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}>
                <Text style={[styles.navPillText, { color: colors.brandPrimary }]}>Hoje</Text>
              </Pressable>

              <Pressable
                onPress={() => selectDateAndSyncMonth(addDaysToIsoDate(selectedDate, 7))}
                style={[
                  styles.navPill,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}>
                <Text style={[styles.navPillText, { color: colors.textPrimary }]}>Próxima</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.dayStrip}>
              {weekStrip.map((day) => {
                const isSelected = day.isoDate === selectedDate;
                const hasClasses = (sessionCountByDate[day.isoDate] ?? 0) > 0;
                return (
                  <Pressable
                    key={day.isoDate}
                    onPress={() => selectDateAndSyncMonth(day.isoDate)}
                    style={[
                      styles.dayCell,
                      {
                        backgroundColor: isSelected ? colors.brandPrimary : colors.surface,
                        borderColor: isSelected
                          ? colors.brandPrimary
                          : day.isToday
                            ? colors.brandPrimary
                            : colors.borderSubtle,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.dayShort,
                        { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                      ]}>
                      {day.shortWeekDay}
                    </Text>
                    <Text
                      style={[
                        styles.dayNum,
                        { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                      ]}>
                      {day.dayNumber}
                    </Text>
                    <View
                      style={[
                        styles.dayDot,
                        {
                          backgroundColor: hasClasses
                            ? isSelected
                              ? '#FFFFFF'
                              : colors.brandPrimary
                            : 'transparent',
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <Card style={styles.monthCard}>
            <View style={styles.monthHeader}>
              <Pressable
                accessibilityLabel="Mês anterior"
                onPress={() => handleShiftMonth(-1)}
                style={[
                  styles.monthNavIcon,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.borderSubtle },
                ]}>
                <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
              </Pressable>

              <Pressable onPress={handleGoToday} style={styles.monthTitleWrap}>
                <Text style={[styles.monthTitle, { color: colors.textPrimary }]}>
                  {formatMonthYearLabel(displayYear, displayMonth)}
                </Text>
                <Text style={[styles.monthHint, { color: colors.brandPrimary }]}>
                  Toque para ir a hoje
                </Text>
              </Pressable>

              <Pressable
                accessibilityLabel="Próximo mês"
                onPress={() => handleShiftMonth(1)}
                style={[
                  styles.monthNavIcon,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.borderSubtle },
                ]}>
                <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.weekdayRow}>
              {CALENDAR_WEEKDAY_HEADERS.map((label) => (
                <Text
                  key={label}
                  style={[styles.weekdayHeader, { color: colors.textMuted }]}>
                  {label}
                </Text>
              ))}
            </View>

            <View style={styles.monthGrid}>
              {monthGrid.map((cell) => {
                const isSelected = cell.isoDate === selectedDate;
                const count = sessionCountByDate[cell.isoDate] ?? 0;
                return (
                  <Pressable
                    key={cell.isoDate}
                    onPress={() => selectDateAndSyncMonth(cell.isoDate)}
                    style={[
                      styles.monthCell,
                      {
                        backgroundColor: isSelected
                          ? colors.brandPrimary
                          : cell.isToday
                            ? `${colors.brandPrimary}16`
                            : 'transparent',
                        borderColor:
                          cell.isToday && !isSelected ? colors.brandPrimary : 'transparent',
                        opacity: cell.inCurrentMonth ? 1 : 0.35,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.monthDayText,
                        {
                          color: isSelected
                            ? '#FFFFFF'
                            : cell.isToday
                              ? colors.brandPrimary
                              : colors.textPrimary,
                        },
                      ]}>
                      {cell.dayNumber}
                    </Text>
                    <View
                      style={[
                        styles.monthDot,
                        {
                          backgroundColor:
                            count > 0
                              ? isSelected
                                ? '#FFFFFF'
                                : colors.brandPrimary
                              : 'transparent',
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          </Card>
        )}

        <View style={styles.filterRow}>
          {CATEGORY_FILTERS.map((cat) => (
            <Chip
              key={cat}
              label={cat === 'ALL' ? 'Todas' : formatCategoryLabel(cat)}
              selected={categoryFilter === cat}
              onPress={() => setCategoryFilter(cat)}
            />
          ))}
        </View>

        {feedback ? (
          <StatusBanner tone={feedback.tone} title={feedback.title} message={feedback.message} />
        ) : null}

        {viewMode === 'MONTH' ? (
          <Text style={[styles.selectedDayHeading, { color: colors.textPrimary }]}>
            Aulas em {formatIsoDateToBr(selectedDate)}
            {selectedDate === todayIso ? ' (Hoje)' : ''}
          </Text>
        ) : null}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : daySessions.length === 0 ? (
          <Card>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              Nenhuma aula neste dia
            </Text>
            <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
              {isStaff
                ? 'Crie uma grade recorrente ou agende uma aula extra para este dia.'
                : 'Selecione outro dia no calendário acima para ver os próximos treinos.'}
            </Text>
            {isStaff ? (
              <Button
                label="Agendar aula ou grade"
                variant="secondary"
                onPress={() => router.push('/schedule-form')}
              />
            ) : null}
          </Card>
        ) : (
          daySessions.map((session) => (
            <ClassSessionCard
              key={session.id}
              session={session}
              showStudentActions={!isStaff || effectiveStudentId !== null}
              showStaffMeta={isStaff}
              actionLoading={busySessionId === session.id}
              onPress={() =>
                router.push({
                  pathname: '/class/[id]',
                  params: { id: String(session.id) },
                })
              }
              onDirectCheckIn={() => handleDirectCheckIn(session)}
              onRetroactiveCheckIn={() => handleRetroactive(session)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
  },
  addBtn: {
    minHeight: 40,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  modeGroup: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  mediaShortcutBtn: {
    minHeight: 36,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mediaShortcutText: {
    fontSize: 12,
    fontWeight: '700',
  },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  navPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dayStrip: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    gap: 3,
  },
  dayShort: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayNum: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: Radius.full,
  },
  monthCard: {
    gap: Spacing.sm,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  monthNavIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  monthHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayHeader: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    paddingVertical: 4,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthCell: {
    width: '14.2857%',
    aspectRatio: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  monthDayText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  monthDot: {
    width: 5,
    height: 5,
    borderRadius: Radius.full,
  },
  selectedDayHeading: {
    fontSize: 16,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  loadingWrap: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
  },
});
