import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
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
import { BeltBadge } from '@/components/ui/belt-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { checkInService, classSessionService } from '@/services/class-service';
import { invoiceService } from '@/services/finance-service';
import { canManageInvites, formatRoleLabel } from '@/services/phase1-helpers';
import { canManageStudents } from '@/services/phase2-helpers';
import { formatTimeShort, toLocalIsoDate } from '@/services/phase3-helpers';
import {
  formatCurrencyCents,
  formatInvoiceStatusLabel,
  formatReferenceMonthLabel,
} from '@/services/phase5-helpers';
import { useSession } from '@/stores/session-context';
import type { CheckInSummary, ClassSessionSummary, InvoiceSummary } from '@/types/api';

export default function HomeTabScreen() {
  const { colors } = useTheme();
  const {
    user,
    activeAcademyId,
    activeMembership,
    activeAcademyDependents,
    activeDependent,
    activeDependentMembershipId,
    setActiveDependentMembershipId,
    withAuth,
  } = useSession();

  const isStaff = canManageStudents(activeMembership);
  const isGuardianOnly = activeMembership?.role === 'GUARDIAN';
  const effectiveStudentId =
    activeDependentMembershipId ??
    (isGuardianOnly && activeAcademyDependents.length === 1
      ? activeAcademyDependents[0].membershipId
      : null);

  const [todaySessions, setTodaySessions] = useState<ClassSessionSummary[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<CheckInSummary[]>([]);
  const [openInvoice, setOpenInvoice] = useState<InvoiceSummary | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busySessionId, setBusySessionId] = useState<number | null>(null);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info';
    title: string;
    message?: string;
  } | null>(null);

  const loadHome = useCallback(
    async (isRefresh = false) => {
      if (!activeAcademyId) {
        setLoadingFeed(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoadingFeed(true);
      }
      const todayIso = toLocalIsoDate();
      const shouldLoadInvoices = !isStaff || effectiveStudentId !== null;
      try {
        const [sessions, pending, myInvoices] = await Promise.all([
          withAuth((token) =>
            classSessionService.list(token, activeAcademyId, {
              from: todayIso,
              to: todayIso,
              studentMembershipId: effectiveStudentId,
            }),
          ),
          isStaff
            ? withAuth((token) => checkInService.listPending(token, activeAcademyId, false))
            : Promise.resolve([]),
          shouldLoadInvoices
            ? withAuth((token) =>
                invoiceService.listMine(token, activeAcademyId, effectiveStudentId),
              ).catch(() => [] as InvoiceSummary[])
            : Promise.resolve([] as InvoiceSummary[]),
        ]);
        setTodaySessions(sessions);
        setPendingApprovals(pending);
        const nextOpen =
          myInvoices.find((inv) => inv.status === 'OVERDUE') ??
          myInvoices.find((inv) => inv.status === 'PENDING') ??
          null;
        setOpenInvoice(nextOpen);
      } catch {
        // Keep previous state cleanly on transient error
      } finally {
        setLoadingFeed(false);
        setRefreshing(false);
      }
    },
    [activeAcademyId, effectiveStudentId, isStaff, withAuth],
  );

  useFocusEffect(
    useCallback(() => {
      loadHome(false);
    }, [loadHome]),
  );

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
      await loadHome(true);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível fazer check-in',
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
        title: 'Pedido enviado!',
        message: 'O professor será notificado para confirmar sua presença.',
      });
      await loadHome(true);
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

  const handleReviewPending = async (item: CheckInSummary, approve: boolean) => {
    if (!activeAcademyId) {
      return;
    }
    setReviewingId(item.id);
    setFeedback(null);
    try {
      await withAuth((token) => checkInService.review(token, activeAcademyId, item.id, approve));
      await Haptics.selectionAsync().catch(() => {});
      setPendingApprovals((prev) => prev.filter((p) => p.id !== item.id));
      setFeedback({
        tone: approve ? 'success' : 'info',
        title: approve
          ? `Presença de ${item.studentName} aprovada!`
          : `Pedido de ${item.studentName} recusado.`,
      });
      loadHome(true);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Erro ao revisar solicitação.',
      });
    } finally {
      setReviewingId(null);
    }
  };

  const initials = (user?.fullName ?? 'SB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const displayBelt = activeDependent?.belt ?? activeMembership?.belt ?? null;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHome(true)}
            tintColor={colors.brandPrimary}
          />
        }>
        <View style={styles.topHeader}>
          <View style={styles.headerText}>
            <Text style={[styles.academyLabel, { color: colors.brandPrimary }]}>
              {activeMembership?.academyName ?? 'Shuhari BJJ'}
            </Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Olá, {(user?.fullName ?? 'Atleta').split(' ')[0]}
            </Text>
            {activeMembership ? (
              <Text style={[styles.roleText, { color: colors.textSecondary }]}>
                {formatRoleLabel(activeMembership.role, activeMembership.isInstructor)}
              </Text>
            ) : null}
          </View>

          <Pressable
            accessibilityLabel="Abrir Meu Perfil"
            onPress={() => router.push('/profile')}
            style={[
              styles.avatarBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.borderSubtle,
              },
            ]}>
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <Text style={[styles.avatarInitials, { color: colors.textPrimary }]}>
                {initials}
              </Text>
            )}
          </Pressable>
        </View>

        {feedback ? (
          <StatusBanner tone={feedback.tone} title={feedback.title} message={feedback.message} />
        ) : null}

        {/* Seletor de dependentes para Responsáveis */}
        {activeAcademyDependents.length > 0 ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Contexto de aluno
            </Text>
            <View style={styles.chipRow}>
              {!isGuardianOnly ? (
                <Chip
                  label="Você"
                  selected={activeDependentMembershipId === null}
                  onPress={() => setActiveDependentMembershipId(null)}
                />
              ) : null}
              {activeAcademyDependents.map((dep) => (
                <Chip
                  key={dep.membershipId}
                  label={dep.fullName.split(' ')[0]}
                  selected={effectiveStudentId === dep.membershipId}
                  onPress={() => setActiveDependentMembershipId(dep.membershipId)}
                />
              ))}
            </View>
          </Card>
        ) : null}

        {/* Faixa atual sempre em primeiro na Home */}
        {displayBelt ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {activeDependent ? `Faixa de ${activeDependent.fullName}` : 'Sua faixa atual'}
            </Text>
            <BeltBadge
              name={displayBelt.name}
              baseColor={displayBelt.baseColor}
              variation={displayBelt.variation}
              stripes={displayBelt.stripes}
            />
            {!displayBelt.verifiedByInstructor ? (
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Aguardando validação do professor.
              </Text>
            ) : null}
          </Card>
        ) : null}

        {/* Aprovações pendentes no topo para Professor / Dono */}
        {isStaff && pendingApprovals.length > 0 ? (
          <Card style={{ borderColor: colors.warning }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Aprovações pendentes ({pendingApprovals.length})
              </Text>
              <Ionicons name="time" size={18} color={colors.warning} />
            </View>

            {pendingApprovals.slice(0, 5).map((item) => (
              <View
                key={item.id}
                style={[styles.pendingRow, { borderColor: colors.borderSubtle }]}>
                <View style={styles.pendingInfo}>
                  <Text style={[styles.pendingName, { color: colors.textPrimary }]}>
                    {item.studentName}
                  </Text>
                  <Text style={[styles.pendingMeta, { color: colors.textSecondary }]}>
                    {item.sessionTitle} • {formatTimeShort(item.sessionStartTime)}
                  </Text>
                </View>
                <View style={styles.pendingActions}>
                  <Button
                    label="Recusar"
                    variant="ghost"
                    fullWidth={false}
                    loading={reviewingId === item.id}
                    onPress={() => handleReviewPending(item, false)}
                  />
                  <Button
                    label="Aprovar"
                    fullWidth={false}
                    loading={reviewingId === item.id}
                    onPress={() => handleReviewPending(item, true)}
                  />
                </View>
              </View>
            ))}
          </Card>
        ) : null}

        {/* Aulas de Hoje + Atalho QR Code */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Aulas de hoje</Text>
          {!isStaff || effectiveStudentId !== null ? (
            <Pressable
              onPress={() => router.push('/scanner')}
              style={[styles.qrShortcut, { backgroundColor: colors.brandPrimary }]}>
              <Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />
              <Text style={styles.qrShortcutText}>Ler QR do tatame</Text>
            </Pressable>
          ) : null}
        </View>

        {loadingFeed ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : todaySessions.length === 0 ? (
          <Card>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              Nenhuma aula agendada para hoje.
            </Text>
            {isStaff ? (
              <Button
                label="+ Agendar aula ou grade"
                variant="secondary"
                onPress={() => router.push('/schedule-form')}
              />
            ) : (
              <Button
                label="Ver grade da semana"
                variant="secondary"
                onPress={() => router.push('/(tabs)/classes')}
              />
            )}
          </Card>
        ) : (
          todaySessions.map((session) => (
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

        {/* Card de Mensalidade em aberto/atrasada para Aluno / Responsável */}
        {openInvoice ? (
          <Card
            style={{
              borderColor:
                openInvoice.status === 'OVERDUE' ? colors.danger : colors.warning,
            }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Mensalidade {formatReferenceMonthLabel(openInvoice.referenceMonth)}
              </Text>
              <Text
                style={[
                  styles.helperText,
                  {
                    color:
                      openInvoice.status === 'OVERDUE' ? colors.danger : colors.warning,
                    fontWeight: '700',
                  },
                ]}>
                {formatInvoiceStatusLabel(openInvoice.status, openInvoice.daysOverdue)}
              </Text>
            </View>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              {openInvoice.planName} • {formatCurrencyCents(openInvoice.amountCents)}
            </Text>
            <Button
              label="Pagar com Pix"
              onPress={() => router.push('/finance')}
            />
          </Card>
        ) : !isStaff || effectiveStudentId !== null ? (
          <Card>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Minhas Mensalidades
              </Text>
              <Button
                label="Abrir Pix"
                variant="secondary"
                fullWidth={false}
                onPress={() => router.push('/finance')}
              />
            </View>
          </Card>
        ) : null}

        {/* Atalhos rápidos do professor / dono */}
        {canManageInvites(activeMembership) ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Ações rápidas da academia
            </Text>
            <View style={styles.shortcutGrid}>
              <Button
                label="Agendar aula"
                fullWidth={false}
                onPress={() => router.push('/schedule-form')}
                style={styles.gridBtn}
              />
              <Button
                label="QR do tatame"
                variant="secondary"
                fullWidth={false}
                onPress={() => router.push('/academy-qr')}
                style={styles.gridBtn}
              />
            </View>
            <View style={styles.shortcutGrid}>
              <Button
                label="Alunos e faixas"
                variant="secondary"
                fullWidth={false}
                onPress={() => router.push('/students')}
                style={styles.gridBtn}
              />
              {activeMembership?.role === 'OWNER' ? (
                <Button
                  label="Financeiro & Pix"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() => router.push('/finance-admin')}
                  style={styles.gridBtn}
                />
              ) : (
                <Button
                  label="Convites"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() => router.push('/invites')}
                  style={styles.gridBtn}
                />
              )}
            </View>
          </Card>
        ) : null}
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  academyLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  roleText: {
    fontSize: 13,
    fontWeight: '500',
  },
  avatarBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  qrShortcut: {
    minHeight: 36,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qrShortcutText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  loadingWrap: {
    paddingVertical: Spacing.lg,
    alignItems: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pendingRow: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  pendingInfo: {
    gap: 2,
  },
  pendingName: {
    fontSize: 15,
    fontWeight: '600',
  },
  pendingMeta: {
    fontSize: 13,
  },
  pendingActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  helperText: {
    fontSize: 12,
  },
  shortcutGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  gridBtn: {
    flex: 1,
  },
});
