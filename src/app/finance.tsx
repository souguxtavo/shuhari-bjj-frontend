import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PixPaymentSheet } from '@/components/pix-payment-sheet';
import { ReceiptViewerModal } from '@/components/receipt-viewer-modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { invoiceService } from '@/services/finance-service';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  formatInvoiceStatusLabel,
  formatReferenceMonthLabel,
} from '@/services/phase5-helpers';
import { useSession } from '@/stores/session-context';
import type { InvoiceSummary } from '@/types/api';

export default function StudentFinanceScreen() {
  const { colors } = useTheme();
  const {
    activeAcademyId,
    activeMembership,
    activeAcademyDependents,
    activeDependentMembershipId,
    setActiveDependentMembershipId,
    withAuth,
  } = useSession();

  const isGuardianOnly = activeMembership?.role === 'GUARDIAN';
  const effectiveStudentId =
    activeDependentMembershipId ??
    (isGuardianOnly && activeAcademyDependents.length === 1
      ? activeAcademyDependents[0].membershipId
      : null);

  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'info' | 'danger';
    title: string;
    message?: string;
  } | null>(null);

  const [pixInvoice, setPixInvoice] = useState<InvoiceSummary | null>(null);
  const [receiptInvoice, setReceiptInvoice] = useState<InvoiceSummary | null>(null);

  const loadInvoices = useCallback(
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
      setErrorMessage(null);
      try {
        const list = await withAuth((token) =>
          invoiceService.listMine(token, activeAcademyId, effectiveStudentId),
        );
        setInvoices(list);
      } catch (error) {
        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar suas mensalidades.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeAcademyId, effectiveStudentId, withAuth],
  );

  useFocusEffect(
    useCallback(() => {
      loadInvoices(false);
    }, [loadInvoices]),
  );

  const handlePaid = (updated: InvoiceSummary) => {
    setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
    setPixInvoice(null);
    setFeedback({
      tone: 'success',
      title: 'Comprovante enviado!',
      message: 'Sua mensalidade já consta como paga.',
    });
  };

  const getStatusColor = (status: InvoiceSummary['status']) => {
    switch (status) {
      case 'PAID':
        return colors.success;
      case 'OVERDUE':
        return colors.danger;
      case 'PENDING':
        return colors.warning;
      case 'CANCELLED':
        return colors.textMuted;
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadInvoices(true)}
            tintColor={colors.brandPrimary}
          />
        }>
        <ScreenHeader
          title="Minhas Mensalidades"
          subtitle={activeMembership?.academyName ?? 'Pagamentos via Pix'}
        />

        {/* Seletor de dependentes para responsáveis */}
        {activeAcademyDependents.length > 0 ? (
          <View style={styles.switcherRow}>
            {!isGuardianOnly ? (
              <Chip
                label="Minhas faturas"
                selected={effectiveStudentId === null}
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
        ) : null}

        {feedback ? (
          <StatusBanner tone={feedback.tone} title={feedback.title} message={feedback.message} />
        ) : null}

        {errorMessage ? (
          <StatusBanner tone="danger" title="Erro ao carregar" message={errorMessage} />
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : invoices.length === 0 ? (
          <Card>
            <View style={styles.emptyBox}>
              <Ionicons name="wallet-outline" size={32} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Nenhuma mensalidade cadastrada
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Quando o dono da academia vincular seu plano de mensalidade, suas cobranças Pix
                aparecerão aqui.
              </Text>
            </View>
          </Card>
        ) : (
          invoices.map((invoice) => {
            const statusColor = getStatusColor(invoice.status);
            const canPay = invoice.status === 'PENDING' || invoice.status === 'OVERDUE';

            return (
              <Card key={invoice.id}>
                <View style={styles.cardTop}>
                  <View style={styles.cardTopLeft}>
                    <Text style={[styles.monthTitle, { color: colors.textPrimary }]}>
                      {formatReferenceMonthLabel(invoice.referenceMonth, true)}
                    </Text>
                    <Text style={[styles.planMeta, { color: colors.textSecondary }]}>
                      {invoice.planName} • {formatBillingCycleLabel(invoice.billingCycle)}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { borderColor: statusColor }]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {formatInvoiceStatusLabel(invoice.status, invoice.daysOverdue)}
                    </Text>
                  </View>
                </View>

                <View style={styles.amountRow}>
                  <Text style={[styles.amount, { color: colors.textPrimary }]}>
                    {formatCurrencyCents(invoice.amountCents)}
                  </Text>
                  <Text style={[styles.dueText, { color: colors.textMuted }]}>
                    Venc.: {formatIsoDateToBr(invoice.dueDate)}
                  </Text>
                </View>

                {invoice.rejectionReason ? (
                  <StatusBanner
                    tone="danger"
                    title="Comprovante rejeitado pela academia"
                    message={`${invoice.rejectionReason}. Envie um novo comprovante para regularizar.`}
                  />
                ) : null}

                {canPay ? (
                  <Button label="Pagar com Pix" onPress={() => setPixInvoice(invoice)} />
                ) : invoice.status === 'PAID' ? (
                  <View style={styles.paidRow}>
                    <View style={styles.paidInfo}>
                      <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                      <Text style={[styles.paidText, { color: colors.success }]}>
                        Mensalidade paga
                      </Text>
                    </View>
                    {invoice.receiptUrl ? (
                      <Button
                        label="Ver comprovante"
                        variant="secondary"
                        fullWidth={false}
                        onPress={() => setReceiptInvoice(invoice)}
                      />
                    ) : null}
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      <PixPaymentSheet
        invoice={pixInvoice}
        onClose={() => setPixInvoice(null)}
        onPaid={handlePaid}
      />

      <ReceiptViewerModal
        invoice={receiptInvoice}
        canReject={false}
        onClose={() => setReceiptInvoice(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  switcherRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  centerBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTopLeft: {
    flex: 1,
    gap: 2,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  planMeta: {
    fontSize: 13,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  amount: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  dueText: {
    fontSize: 12,
    fontWeight: '600',
  },
  paidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  paidInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paidText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
