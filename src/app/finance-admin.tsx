import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ReceiptViewerModal } from '@/components/receipt-viewer-modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import {
  invoiceService,
  pixConfigService,
  subscriptionService,
  tuitionPlanService,
} from '@/services/finance-service';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  formatInvoiceStatusLabel,
  formatPixKeyTypeLabel,
  formatReferenceMonthLabel,
  getCurrentReferenceMonth,
  maskCurrencyInput,
  maskPixKeyInput,
  parseCurrencyInputToCents,
  shiftReferenceMonth,
} from '@/services/phase5-helpers';
import { studentService } from '@/services/student-service';
import { useSession } from '@/stores/session-context';
import type {
  AdminInvoicesResponse,
  BillingCycle,
  InvoiceStatus,
  InvoiceSummary,
  PixConfig,
  PixKeyType,
  StudentSubscription,
  StudentSummary,
  TuitionPlan,
} from '@/types/api';

type AdminTab = 'INVOICES' | 'PLANS' | 'PIX';
type InvoiceFilter = 'ALL' | 'PENDING' | 'OVERDUE' | 'PAID';

const BILLING_CYCLES: BillingCycle[] = ['MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'ANNUAL'];
const PIX_KEY_TYPES: PixKeyType[] = ['CPF', 'CNPJ', 'EMAIL', 'PHONE', 'RANDOM'];
const INVOICE_FILTERS: { value: InvoiceFilter; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 'PENDING', label: 'Pendentes' },
  { value: 'OVERDUE', label: 'Atrasadas' },
  { value: 'PAID', label: 'Pagas' },
];

export default function FinanceAdminScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { activeAcademyId, activeMembership, withAuth } = useSession();

  const isOwner = activeMembership?.role === 'OWNER';

  const [tab, setTab] = useState<AdminTab>('INVOICES');
  const [referenceMonth, setReferenceMonth] = useState(getCurrentReferenceMonth());
  const [statusFilter, setStatusFilter] = useState<InvoiceFilter>('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info' | 'warning';
    title: string;
    message?: string;
  } | null>(null);

  // Data
  const [adminInvoices, setAdminInvoices] = useState<AdminInvoicesResponse | null>(null);
  const [plans, setPlans] = useState<TuitionPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<StudentSubscription[]>([]);
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [pixConfig, setPixConfig] = useState<PixConfig | null>(null);

  // Receipt audit modal
  const [auditInvoice, setAuditInvoice] = useState<InvoiceSummary | null>(null);

  // Plan modal
  const [planModalVisible, setPlanModalVisible] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [planName, setPlanName] = useState('');
  const [planAmountText, setPlanAmountText] = useState('');
  const [planCycle, setPlanCycle] = useState<BillingCycle>('MONTHLY');
  const [planDueDay, setPlanDueDay] = useState('10');
  const [savingPlan, setSavingPlan] = useState(false);

  // Subscription modal
  const [subModalVisible, setSubModalVisible] = useState(false);
  const [subStudentId, setSubStudentId] = useState<number | null>(null);
  const [subPlanId, setSubPlanId] = useState<number | null>(null);
  const [subCustomDueDay, setSubCustomDueDay] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  // Pix form
  const [pixKeyType, setPixKeyType] = useState<PixKeyType>('CPF');
  const [pixKey, setPixKey] = useState('');
  const [pixMerchantName, setPixMerchantName] = useState('');
  const [pixMerchantCity, setPixMerchantCity] = useState('');
  const [savingPix, setSavingPix] = useState(false);

  const loadAll = useCallback(
    async (isRefresh = false, monthOverride?: string, statusOverride?: InvoiceFilter) => {
      if (!activeAcademyId || !isOwner) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const month = monthOverride ?? referenceMonth;
      const filter = statusOverride ?? statusFilter;

      try {
        const [invRes, planList, subList, studentList, pixRes] = await Promise.all([
          withAuth((token) =>
            invoiceService.listAdmin(token, activeAcademyId, {
              referenceMonth: month,
              status: filter === 'ALL' ? undefined : (filter as InvoiceStatus),
            }),
          ),
          withAuth((token) => tuitionPlanService.list(token, activeAcademyId, false)),
          withAuth((token) => subscriptionService.list(token, activeAcademyId)),
          withAuth((token) => studentService.listStudents(token, activeAcademyId)),
          withAuth((token) => pixConfigService.get(token, activeAcademyId)),
        ]);

        setAdminInvoices(invRes);
        setPlans(planList);
        setSubscriptions(subList);
        setStudents(studentList);
        setPixConfig(pixRes);

        if (pixRes.pixKeyType) {
          setPixKeyType(pixRes.pixKeyType);
        }
        if (pixRes.pixKey) {
          setPixKey(pixRes.pixKey);
        }
        setPixMerchantName(pixRes.pixMerchantName ?? activeMembership?.academyName.slice(0, 25) ?? '');
        setPixMerchantCity(pixRes.pixMerchantCity ?? '');
      } catch (error) {
        setFeedback({
          tone: 'danger',
          title: 'Erro ao carregar painel financeiro',
          message: error instanceof ApiError ? error.message : 'Tente novamente.',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeAcademyId, isOwner, referenceMonth, statusFilter, activeMembership?.academyName, withAuth],
  );

  useFocusEffect(
    useCallback(() => {
      loadAll(false);
    }, [loadAll]),
  );

  const handleShiftMonth = (delta: number) => {
    const next = shiftReferenceMonth(referenceMonth, delta);
    setReferenceMonth(next);
    loadAll(true, next, statusFilter);
  };

  const handleChangeFilter = (next: InvoiceFilter) => {
    setStatusFilter(next);
    loadAll(true, referenceMonth, next);
  };

  const handleGenerateMonth = async () => {
    if (!activeAcademyId || generating) {
      return;
    }
    setGenerating(true);
    setFeedback(null);
    try {
      const res = await withAuth((token) =>
        invoiceService.generateMonth(token, activeAcademyId, referenceMonth),
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({
        tone: 'success',
        title: `Cobranças de ${formatReferenceMonthLabel(res.referenceMonth)} sincronizadas`,
        message: `${res.createdCount} nova(s) fatura(s) gerada(s) • ${res.overdueUpdatedCount} marcada(s) como atrasada(s).`,
      });
      await loadAll(true);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Erro ao gerar cobranças.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const openCreatePlan = () => {
    setEditingPlanId(null);
    setPlanName('');
    setPlanAmountText('180,00');
    setPlanCycle('MONTHLY');
    setPlanDueDay('10');
    setPlanModalVisible(true);
  };

  const openEditPlan = (plan: TuitionPlan) => {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setPlanAmountText(maskCurrencyInput(String(plan.amountCents)));
    setPlanCycle(plan.billingCycle);
    setPlanDueDay(String(plan.defaultDueDay));
    setPlanModalVisible(true);
  };

  const handleSavePlan = async () => {
    if (!activeAcademyId) {
      return;
    }
    const trimmedName = planName.trim();
    const dueDayNum = Number(planDueDay);
    if (!trimmedName) {
      Alert.alert('Nome obrigatório', 'Informe um nome para o plano (ex.: Mensal Adulto).');
      return;
    }
    if (!Number.isInteger(dueDayNum) || dueDayNum < 1 || dueDayNum > 28) {
      Alert.alert('Dia inválido', 'Informe um dia de vencimento entre 1 e 28.');
      return;
    }

    const payload = {
      name: trimmedName,
      amountCents: parseCurrencyInputToCents(planAmountText),
      billingCycle: planCycle,
      defaultDueDay: dueDayNum,
    };

    setSavingPlan(true);
    try {
      if (editingPlanId !== null) {
        await withAuth((token) =>
          tuitionPlanService.update(token, activeAcademyId, editingPlanId, payload),
        );
      } else {
        await withAuth((token) => tuitionPlanService.create(token, activeAcademyId, payload));
      }
      setPlanModalVisible(false);
      setFeedback({
        tone: 'success',
        title: editingPlanId ? 'Plano atualizado!' : 'Plano criado com sucesso!',
      });
      await loadAll(true);
    } catch (error) {
      Alert.alert('Erro', error instanceof ApiError ? error.message : 'Não foi possível salvar.');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeactivatePlan = (plan: TuitionPlan) => {
    if (!activeAcademyId) {
      return;
    }
    Alert.alert('Desativar plano', `Deseja desativar o plano "${plan.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desativar',
        style: 'destructive',
        onPress: async () => {
          try {
            await withAuth((token) =>
              tuitionPlanService.deactivate(token, activeAcademyId, plan.id),
            );
            setFeedback({ tone: 'info', title: `Plano "${plan.name}" desativado.` });
            await loadAll(true);
          } catch (error) {
            setFeedback({
              tone: 'danger',
              title: error instanceof ApiError ? error.message : 'Erro ao desativar plano.',
            });
          }
        },
      },
    ]);
  };

  const openAssignSubscription = (studentId?: number) => {
    setSubStudentId(studentId ?? students[0]?.membershipId ?? null);
    setSubPlanId(plans[0]?.id ?? null);
    setSubCustomDueDay('');
    setSubModalVisible(true);
  };

  const handleSaveSubscription = async () => {
    if (!activeAcademyId || !subStudentId || !subPlanId) {
      Alert.alert('Dados incompletos', 'Selecione o aluno e o plano de mensalidade.');
      return;
    }
    let customDay: number | null = null;
    if (subCustomDueDay.trim().length > 0) {
      const parsed = Number(subCustomDueDay);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 28) {
        Alert.alert('Dia inválido', 'O vencimento customizado deve estar entre 1 e 28.');
        return;
      }
      customDay = parsed;
    }

    setSavingSub(true);
    try {
      await withAuth((token) =>
        subscriptionService.assign(token, activeAcademyId, {
          studentMembershipId: subStudentId,
          tuitionPlanId: subPlanId,
          customDueDay: customDay,
          generateCurrentInvoice: true,
        }),
      );
      setSubModalVisible(false);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({
        tone: 'success',
        title: 'Plano vinculado ao aluno!',
        message: 'A cobrança do mês atual já foi gerada automaticamente.',
      });
      await loadAll(true);
    } catch (error) {
      Alert.alert('Erro', error instanceof ApiError ? error.message : 'Não foi possível vincular.');
    } finally {
      setSavingSub(false);
    }
  };

  const handleSavePix = async () => {
    if (!activeAcademyId) {
      return;
    }
    if (!pixKey.trim() || !pixMerchantName.trim() || !pixMerchantCity.trim()) {
      setFeedback({
        tone: 'danger',
        title: 'Preencha todos os campos do Pix',
        message: 'Chave Pix, nome do recebedor e cidade são obrigatórios para o QR Code.',
      });
      return;
    }

    setSavingPix(true);
    setFeedback(null);
    try {
      const saved = await withAuth((token) =>
        pixConfigService.update(token, activeAcademyId, {
          pixKeyType,
          pixKey: pixKey.trim(),
          pixMerchantName: pixMerchantName.trim(),
          pixMerchantCity: pixMerchantCity.trim(),
        }),
      );
      setPixConfig(saved);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({
        tone: 'success',
        title: 'Chave Pix salva com sucesso!',
        message: 'Todas as faturas em aberto já receberam o QR Code e Pix Copia e Cola atualizados.',
      });
      await loadAll(true);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível salvar o Pix',
        message: error instanceof ApiError ? error.message : 'Verifique os dados e tente novamente.',
      });
    } finally {
      setSavingPix(false);
    }
  };

  const subscriptionByStudent = useMemo(() => {
    const map = new Map<number, StudentSubscription>();
    for (const sub of subscriptions) {
      map.set(sub.studentMembershipId, sub);
    }
    return map;
  }, [subscriptions]);

  const getStatusColor = (status: InvoiceStatus) => {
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

  if (!isOwner) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right', 'bottom']}
        style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <View style={styles.content}>
          <ScreenHeader title="Painel Financeiro" />
          <StatusBanner
            tone="danger"
            title="Acesso restrito"
            message="Apenas o dono da academia pode gerenciar planos, chave Pix e faturas."
          />
        </View>
      </SafeAreaView>
    );
  }

  const summary = adminInvoices?.summary;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAll(true)}
            tintColor={colors.brandPrimary}
          />
        }>
        <ScreenHeader
          title="Financeiro da Academia"
          subtitle={activeMembership?.academyName ?? 'Planos, Pix e cobranças'}
        />

        {/* Abas internas */}
        <View style={styles.tabRow}>
          <Chip label="Cobranças" selected={tab === 'INVOICES'} onPress={() => setTab('INVOICES')} />
          <Chip
            label="Planos & Alunos"
            selected={tab === 'PLANS'}
            onPress={() => setTab('PLANS')}
          />
          <Chip label="Chave Pix" selected={tab === 'PIX'} onPress={() => setTab('PIX')} />
        </View>

        {feedback ? (
          <StatusBanner tone={feedback.tone} title={feedback.title} message={feedback.message} />
        ) : null}

        {!pixConfig?.configured && !loading ? (
          <StatusBanner
            tone="warning"
            title="Configure sua chave Pix"
            message="Cadastre a chave Pix na aba 'Chave Pix' para gerar QR Code e Pix Copia e Cola automaticamente nas faturas."
          />
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : tab === 'INVOICES' ? (
          <>
            {/* Navegador de mês + gerar cobranças */}
            <View style={styles.monthBar}>
              <Pressable
                onPress={() => handleShiftMonth(-1)}
                style={[
                  styles.monthNavBtn,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}>
                <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
              </Pressable>

              <Text style={[styles.monthLabel, { color: colors.textPrimary }]}>
                {formatReferenceMonthLabel(referenceMonth, true)}
              </Text>

              <Pressable
                onPress={() => handleShiftMonth(1)}
                style={[
                  styles.monthNavBtn,
                  { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                ]}>
                <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>

            {/* KPIs */}
            {summary ? (
              <View style={styles.kpiRow}>
                <View
                  style={[
                    styles.kpiCard,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}>
                  <Text style={[styles.kpiLabel, { color: colors.success }]}>
                    Pagos ({summary.paidCount})
                  </Text>
                  <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
                    {formatCurrencyCents(summary.totalPaidCents)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.kpiCard,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}>
                  <Text style={[styles.kpiLabel, { color: colors.warning }]}>
                    Pendentes ({summary.pendingCount})
                  </Text>
                  <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
                    {formatCurrencyCents(summary.totalPendingCents)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.kpiCard,
                    { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
                  ]}>
                  <Text style={[styles.kpiLabel, { color: colors.danger }]}>
                    Atrasados ({summary.overdueCount})
                  </Text>
                  <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
                    {formatCurrencyCents(summary.totalOverdueCents)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.filterBar}>
              <View style={styles.filterChips}>
                {INVOICE_FILTERS.map((f) => (
                  <Chip
                    key={f.value}
                    label={f.label}
                    selected={statusFilter === f.value}
                    onPress={() => handleChangeFilter(f.value)}
                  />
                ))}
              </View>
              <Button
                label="Gerar / sincronizar mês"
                variant="secondary"
                loading={generating}
                onPress={handleGenerateMonth}
              />
            </View>

            {!adminInvoices || adminInvoices.invoices.length === 0 ? (
              <Card>
                <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
                  Nenhuma fatura encontrada para este filtro. Cadastre um plano e vincule aos
                  alunos na aba Planos & Alunos.
                </Text>
              </Card>
            ) : (
              adminInvoices.invoices.map((inv) => {
                const statusColor = getStatusColor(inv.status);
                return (
                  <Card key={inv.id}>
                    <View style={styles.invHeader}>
                      <View style={styles.invLeft}>
                        <Text style={[styles.studentTitle, { color: colors.textPrimary }]}>
                          {inv.studentName}
                        </Text>
                        <Text style={[styles.metaSub, { color: colors.textSecondary }]}>
                          {inv.planName} • Venc.: {formatIsoDateToBr(inv.dueDate)}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, { borderColor: statusColor }]}>
                        <Text style={[styles.statusText, { color: statusColor }]}>
                          {formatInvoiceStatusLabel(inv.status, inv.daysOverdue)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.invBottom}>
                      <Text style={[styles.invAmount, { color: colors.textPrimary }]}>
                        {formatCurrencyCents(inv.amountCents)}
                      </Text>

                      {inv.status === 'PAID' ? (
                        <Button
                          label="Auditar comprovante"
                          variant="secondary"
                          fullWidth={false}
                          onPress={() => setAuditInvoice(inv)}
                        />
                      ) : null}
                    </View>

                    {inv.rejectionReason ? (
                      <Text style={[styles.rejectionHint, { color: colors.danger }]}>
                        Última rejeição: {inv.rejectionReason}
                      </Text>
                    ) : null}
                  </Card>
                );
              })
            )}
          </>
        ) : tab === 'PLANS' ? (
          <>
            {/* Planos cadastrados */}
            <Card>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Planos de Mensalidade ({plans.length})
                </Text>
                <Button
                  label="+ Novo plano"
                  fullWidth={false}
                  onPress={openCreatePlan}
                />
              </View>

              {plans.length === 0 ? (
                <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
                  Nenhum plano cadastrado ainda. Crie planos como Mensal Adulto, Mensal Kids ou
                  Bolsista (R$ 0,00).
                </Text>
              ) : (
                plans.map((plan) => (
                  <View
                    key={plan.id}
                    style={[styles.rowItem, { borderColor: colors.borderSubtle }]}>
                    <View style={styles.rowInfo}>
                      <Text style={[styles.studentTitle, { color: colors.textPrimary }]}>
                        {plan.name}
                      </Text>
                      <Text style={[styles.metaSub, { color: colors.textSecondary }]}>
                        {formatCurrencyCents(plan.amountCents)} •{' '}
                        {formatBillingCycleLabel(plan.billingCycle)} • Venc. dia{' '}
                        {plan.defaultDueDay}
                      </Text>
                    </View>
                    <View style={styles.rowActions}>
                      <Pressable onPress={() => openEditPlan(plan)} hitSlop={8}>
                        <Ionicons name="create-outline" size={20} color={colors.brandPrimary} />
                      </Pressable>
                      <Pressable onPress={() => handleDeactivatePlan(plan)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </Card>

            {/* Vínculo de alunos aos planos */}
            <Card>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Alunos & Assinaturas ({students.length})
                </Text>
                {plans.length > 0 && students.length > 0 ? (
                  <Button
                    label="Vincular"
                    variant="secondary"
                    fullWidth={false}
                    onPress={() => openAssignSubscription()}
                  />
                ) : null}
              </View>

              {students.length === 0 ? (
                <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
                  Nenhum aluno ativo cadastrado nesta academia ainda.
                </Text>
              ) : (
                students.map((st) => {
                  const sub = subscriptionByStudent.get(st.membershipId);
                  return (
                    <View
                      key={st.membershipId}
                      style={[styles.rowItem, { borderColor: colors.borderSubtle }]}>
                      <View style={styles.rowInfo}>
                        <Text style={[styles.studentTitle, { color: colors.textPrimary }]}>
                          {st.fullName}
                        </Text>
                        <Text style={[styles.metaSub, { color: colors.textSecondary }]}>
                          {sub
                            ? `${sub.planName} • ${formatCurrencyCents(sub.amountCents)} • dia ${sub.effectiveDueDay}`
                            : 'Sem plano vinculado'}
                        </Text>
                      </View>
                      {plans.length > 0 ? (
                        <Button
                          label={sub ? 'Trocar' : 'Vincular'}
                          variant="secondary"
                          fullWidth={false}
                          onPress={() => openAssignSubscription(st.membershipId)}
                        />
                      ) : null}
                    </View>
                  );
                })
              )}
            </Card>
          </>
        ) : (
          /* Aba Chave Pix */
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Dados Pix da Academia (EMV BR Code)
            </Text>
            <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
              Sem taxas e sem gateway: os alunos recebem o QR Code e o Pix Copia e Cola direto para
              a sua chave.
            </Text>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Tipo de chave</Text>
            <View style={styles.chipWrap}>
              {PIX_KEY_TYPES.map((type) => (
                <Chip
                  key={type}
                  label={formatPixKeyTypeLabel(type)}
                  selected={pixKeyType === type}
                  onPress={() => {
                    setPixKeyType(type);
                    setPixKey('');
                  }}
                />
              ))}
            </View>

            <TextField
              label={`Chave Pix (${formatPixKeyTypeLabel(pixKeyType)})`}
              placeholder={
                pixKeyType === 'CPF'
                  ? '000.000.000-00'
                  : pixKeyType === 'CNPJ'
                    ? '00.000.000/0001-00'
                    : pixKeyType === 'PHONE'
                      ? '(11) 99999-8888'
                      : pixKeyType === 'EMAIL'
                        ? 'financeiro@academia.com'
                        : 'Chave aleatória EVP'
              }
              value={pixKey}
              onChangeText={(txt) => setPixKey(maskPixKeyInput(pixKeyType, txt))}
              keyboardType={
                pixKeyType === 'CPF' || pixKeyType === 'CNPJ' || pixKeyType === 'PHONE'
                  ? 'number-pad'
                  : pixKeyType === 'EMAIL'
                    ? 'email-address'
                    : 'default'
              }
              autoCapitalize="none"
            />

            <TextField
              label="Nome do recebedor (máx. 25 caracteres)"
              placeholder="Ex.: SHUHARI BJJ"
              value={pixMerchantName}
              onChangeText={setPixMerchantName}
              maxLength={25}
            />

            <TextField
              label="Cidade do recebedor (máx. 15 caracteres)"
              placeholder="Ex.: SAO PAULO"
              value={pixMerchantCity}
              onChangeText={setPixMerchantCity}
              maxLength={15}
            />

            <Button label="Salvar dados Pix" loading={savingPix} onPress={handleSavePix} />
          </Card>
        )}
      </ScrollView>

      {/* Modal: Auditar / Rejeitar Comprovante */}
      <ReceiptViewerModal
        invoice={auditInvoice}
        canReject
        onClose={() => setAuditInvoice(null)}
        onRejected={() => {
          setAuditInvoice(null);
          setFeedback({
            tone: 'info',
            title: 'Comprovante rejeitado',
            message: 'O status da mensalidade foi revertido e o aluno/responsável foi notificado.',
          });
          loadAll(true);
        }}
      />

      {/* Modal: Criar / Editar Plano */}
      <Modal
        visible={planModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!savingPlan) {
            setPlanModalVisible(false);
          }
        }}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !savingPlan && setPlanModalVisible(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalKeyboard}>
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                  paddingBottom: Math.max(insets.bottom, Spacing.lg),
                },
              ]}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                  {editingPlanId ? 'Editar plano' : 'Novo plano de mensalidade'}
                </Text>
                <Pressable onPress={() => !savingPlan && setPlanModalVisible(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </Pressable>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
                <TextField
                  label="Nome do plano"
                  placeholder="Ex.: Mensal Adulto, Mensal Kids, Bolsista"
                  value={planName}
                  onChangeText={setPlanName}
                  maxLength={100}
                />

                <TextField
                  label="Valor (R$) — use 0,00 para Bolsista"
                  placeholder="180,00"
                  value={planAmountText}
                  onChangeText={(txt) => setPlanAmountText(maskCurrencyInput(txt))}
                  keyboardType="number-pad"
                />

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Recorrência
                </Text>
                <View style={styles.chipWrap}>
                  {BILLING_CYCLES.map((cycle) => (
                    <Chip
                      key={cycle}
                      label={formatBillingCycleLabel(cycle)}
                      selected={planCycle === cycle}
                      onPress={() => setPlanCycle(cycle)}
                    />
                  ))}
                </View>

                <TextField
                  label="Dia de vencimento padrão (1 a 28)"
                  placeholder="10"
                  value={planDueDay}
                  onChangeText={(txt) => setPlanDueDay(txt.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                />

                <Button label="Salvar plano" loading={savingPlan} onPress={handleSavePlan} />
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Modal: Vincular Plano ao Aluno */}
      <Modal
        visible={subModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!savingSub) {
            setSubModalVisible(false);
          }
        }}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !savingSub && setSubModalVisible(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalKeyboard}>
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                  paddingBottom: Math.max(insets.bottom, Spacing.lg),
                },
              ]}>
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                  Vincular plano ao aluno
                </Text>
                <Pressable onPress={() => !savingSub && setSubModalVisible(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </Pressable>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Aluno</Text>
                <View style={styles.chipWrap}>
                  {students.map((st) => (
                    <Chip
                      key={st.membershipId}
                      label={st.fullName}
                      selected={subStudentId === st.membershipId}
                      onPress={() => setSubStudentId(st.membershipId)}
                    />
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Plano</Text>
                <View style={styles.chipWrap}>
                  {plans.map((p) => (
                    <Chip
                      key={p.id}
                      label={`${p.name} (${formatCurrencyCents(p.amountCents)})`}
                      selected={subPlanId === p.id}
                      onPress={() => setSubPlanId(p.id)}
                    />
                  ))}
                </View>

                <TextField
                  label="Dia de vencimento customizado (opcional, 1 a 28)"
                  placeholder="Deixe vazio para usar o padrão do plano"
                  value={subCustomDueDay}
                  onChangeText={(txt) => setSubCustomDueDay(txt.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                />

                <Button
                  label="Confirmar vínculo e gerar cobrança"
                  loading={savingSub}
                  onPress={handleSaveSubscription}
                />
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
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
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  centerBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  monthNavBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  kpiCard: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.sm + 2,
    gap: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  kpiValue: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  filterBar: {
    gap: Spacing.sm,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  emptyHint: {
    fontSize: 13,
    lineHeight: 19,
  },
  invHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  invLeft: {
    flex: 1,
    gap: 2,
  },
  studentTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  metaSub: {
    fontSize: 12,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  invBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  invAmount: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rejectionHint: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  modalBackdrop: {
    flex: 1,
  },
  modalKeyboard: {
    width: '100%',
    maxHeight: '88%',
  },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  sheetBody: {
    gap: Spacing.md,
  },
});
