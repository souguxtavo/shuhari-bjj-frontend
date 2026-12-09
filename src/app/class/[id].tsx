import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BeltBadge } from '@/components/ui/belt-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { checkInService, classSessionService } from '@/services/class-service';
import { maskBirthDate } from '@/services/masks';
import { formatIsoDateToBr, parseBirthDateToIso } from '@/services/phase1-helpers';
import { canManageStudents } from '@/services/phase2-helpers';
import {
  formatCategoryLabel,
  formatCheckInMethodLabel,
  formatCheckInStatusLabel,
  formatTimeShort,
  isValidTimeString,
  maskTimeInput,
} from '@/services/phase3-helpers';
import { studentService } from '@/services/student-service';
import { useSession } from '@/stores/session-context';
import type {
  CheckInSummary,
  ClassCategory,
  ClassSessionDetail,
  InstructorSummary,
  StudentSummary,
} from '@/types/api';

const CATEGORIES: ClassCategory[] = ['ALL', 'ADULT', 'KIDS'];

export default function ClassSessionDetailScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const {
    activeAcademyId,
    activeMembership,
    activeAcademyDependents,
    activeDependentMembershipId,
    withAuth,
  } = useSession();

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const sessionId = rawId ? Number(rawId) : NaN;
  const isStaff = canManageStudents(activeMembership);
  const isGuardianOnly = activeMembership?.role === 'GUARDIAN';
  const effectiveStudentId =
    activeDependentMembershipId ??
    (isGuardianOnly && activeAcademyDependents.length === 1
      ? activeAcademyDependents[0].membershipId
      : null);

  const [detail, setDetail] = useState<ClassSessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info' | 'warning';
    title: string;
    message?: string;
  } | null>(null);

  // Manual check-in modal state
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [academyStudents, setAcademyStudents] = useState<StudentSummary[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [addingStudentId, setAddingStudentId] = useState<number | null>(null);

  // Edit single session modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [instructors, setInstructors] = useState<InstructorSummary[]>([]);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<ClassCategory>('ALL');
  const [editInstructorId, setEditInstructorId] = useState<number | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!activeAcademyId || !Number.isFinite(sessionId)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await withAuth((token) =>
        classSessionService.getDetail(token, activeAcademyId, sessionId, effectiveStudentId),
      );
      setDetail(data);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não foi possível carregar os dados da aula.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeAcademyId, sessionId, effectiveStudentId, withAuth]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const session = detail?.session ?? null;
  const pendingCheckIns = useMemo(
    () => (detail?.checkIns ?? []).filter((c) => c.status === 'PENDING_APPROVAL'),
    [detail],
  );
  const confirmedCheckIns = useMemo(
    () => (detail?.checkIns ?? []).filter((c) => c.status === 'CONFIRMED' || c.status === 'APPROVED'),
    [detail],
  );

  const handleDirectCheckIn = async () => {
    if (!activeAcademyId || !session) {
      return;
    }
    setActionBusy(true);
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
      await loadDetail();
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível fazer check-in',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRetroactiveRequest = async () => {
    if (!activeAcademyId || !session) {
      return;
    }
    setActionBusy(true);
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
      await loadDetail();
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível solicitar presença',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleReview = async (checkIn: CheckInSummary, approve: boolean) => {
    if (!activeAcademyId) {
      return;
    }
    setReviewingId(checkIn.id);
    setFeedback(null);
    try {
      await withAuth((token) => checkInService.review(token, activeAcademyId, checkIn.id, approve));
      await Haptics.selectionAsync().catch(() => {});
      setFeedback({
        tone: approve ? 'success' : 'info',
        title: approve
          ? `Presença de ${checkIn.studentName} aprovada!`
          : `Pedido de ${checkIn.studentName} recusado.`,
      });
      await loadDetail();
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Erro ao revisar solicitação.',
      });
    } finally {
      setReviewingId(null);
    }
  };

  const handleRemoveCheckIn = (checkIn: CheckInSummary) => {
    if (!activeAcademyId) {
      return;
    }
    Alert.alert(
      'Remover presença',
      `Remover a presença de ${checkIn.studentName} desta aula?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: async () => {
            setRemovingId(checkIn.id);
            try {
              await withAuth((token) => checkInService.remove(token, activeAcademyId, checkIn.id));
              setFeedback({ tone: 'info', title: `Presença de ${checkIn.studentName} removida.` });
              await loadDetail();
            } catch (error) {
              setFeedback({
                tone: 'danger',
                title: error instanceof ApiError ? error.message : 'Erro ao remover presença.',
              });
            } finally {
              setRemovingId(null);
            }
          },
        },
      ],
    );
  };

  const openManualModal = async () => {
    if (!activeAcademyId) {
      return;
    }
    setManualModalVisible(true);
    setStudentSearch('');
    try {
      const list = await withAuth((token) => studentService.listStudents(token, activeAcademyId));
      setAcademyStudents(list);
    } catch {
      // handled gracefully with empty state
    }
  };

  const handleManualAdd = async (student: StudentSummary) => {
    if (!activeAcademyId || !session) {
      return;
    }
    setAddingStudentId(student.membershipId);
    try {
      await withAuth((token) =>
        checkInService.manual(token, activeAcademyId, session.id, student.membershipId),
      );
      setManualModalVisible(false);
      setFeedback({
        tone: 'success',
        title: `${student.fullName} adicionado à lista de presentes.`,
      });
      await loadDetail();
    } catch (error) {
      Alert.alert(
        'Não foi possível adicionar',
        error instanceof ApiError ? error.message : 'Tente novamente.',
      );
    } finally {
      setAddingStudentId(null);
    }
  };

  const openEditModal = async () => {
    if (!activeAcademyId || !session) {
      return;
    }
    setEditTitle(session.title);
    setEditCategory(session.category);
    setEditInstructorId(session.instructorMembershipId);
    setEditDate(formatIsoDateToBr(session.sessionDate));
    setEditStartTime(formatTimeShort(session.startTime));
    setEditEndTime(formatTimeShort(session.endTime));
    setEditNotes(session.notes ?? '');
    setEditModalVisible(true);

    try {
      const insts = await withAuth((token) => studentService.listInstructors(token, activeAcademyId));
      setInstructors(insts);
    } catch {
      // ignore
    }
  };

  const handleSaveEdit = async () => {
    if (!activeAcademyId || !session || !editInstructorId) {
      return;
    }
    const isoDate = parseBirthDateToIso(editDate);
    if (!isoDate || !isValidTimeString(editStartTime) || !isValidTimeString(editEndTime)) {
      Alert.alert('Dados inválidos', 'Verifique data (DD/MM/AAAA) e horários (HH:MM).');
      return;
    }
    setSavingEdit(true);
    try {
      await withAuth((token) =>
        classSessionService.update(token, activeAcademyId, session.id, {
          title: editTitle.trim(),
          category: editCategory,
          instructorMembershipId: editInstructorId,
          sessionDate: isoDate,
          startTime: editStartTime,
          endTime: editEndTime,
          notes: editNotes.trim() || null,
        }),
      );
      setEditModalVisible(false);
      setFeedback({ tone: 'success', title: 'Aula atualizada!' });
      await loadDetail();
    } catch (error) {
      Alert.alert('Erro', error instanceof ApiError ? error.message : 'Não foi possível salvar.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancelSession = () => {
    if (!activeAcademyId || !session) {
      return;
    }
    Alert.alert(
      'Cancelar esta aula',
      'Deseja cancelar apenas esta ocorrência? A grade recorrente dos outros dias continuará intacta.',
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Cancelar aula',
          style: 'destructive',
          onPress: async () => {
            setActionBusy(true);
            try {
              await withAuth((token) =>
                classSessionService.cancel(token, activeAcademyId, session.id),
              );
              setFeedback({ tone: 'warning', title: 'Esta sessão de aula foi cancelada.' });
              await loadDetail();
            } catch (error) {
              setFeedback({
                tone: 'danger',
                title: error instanceof ApiError ? error.message : 'Erro ao cancelar aula.',
              });
            } finally {
              setActionBusy(false);
            }
          },
        },
      ],
    );
  };

  const filteredManualStudents = useMemo(() => {
    const presentIds = new Set(confirmedCheckIns.map((c) => c.studentMembershipId));
    const q = studentSearch.trim().toLowerCase();
    return academyStudents
      .filter((s) => !presentIds.has(s.membershipId))
      .filter((s) => !q || s.fullName.toLowerCase().includes(q));
  }, [academyStudents, confirmedCheckIns, studentSearch]);

  const myStatus = session?.myCheckIn?.status ?? null;
  const myConfirmed = myStatus === 'CONFIRMED' || myStatus === 'APPROVED';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title={session?.title ?? 'Detalhe da Aula'}
          subtitle={
            session
              ? `${formatIsoDateToBr(session.sessionDate)} • ${formatTimeShort(session.startTime)} – ${formatTimeShort(session.endTime)}`
              : undefined
          }
        />

        {feedback ? (
          <StatusBanner tone={feedback.tone} title={feedback.title} message={feedback.message} />
        ) : null}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : errorMessage || !session ? (
          <Card>
            <StatusBanner
              tone="danger"
              title="Não foi possível carregar a aula"
              message={errorMessage ?? 'Aula não encontrada.'}
            />
            <Button label="Tentar novamente" variant="secondary" onPress={loadDetail} />
          </Card>
        ) : (
          <>
            <Card>
              <View style={styles.metaRow}>
                <Text style={[styles.instructor, { color: colors.textPrimary }]}>
                  Prof. {session.instructorName}
                </Text>
                <View style={[styles.pill, { backgroundColor: colors.surfaceElevated }]}>
                  <Text style={[styles.pillText, { color: colors.textSecondary }]}>
                    {formatCategoryLabel(session.category)}
                  </Text>
                </View>
              </View>

              {session.adhoc ? (
                <Text style={[styles.metaHint, { color: colors.info }]}>
                  Aula esporádica / reposição
                </Text>
              ) : null}

              {session.status === 'CANCELLED' ? (
                <StatusBanner
                  tone="danger"
                  title="Aula cancelada"
                  message="Esta aula foi cancelada e não aceita novos check-ins."
                />
              ) : null}

              {session.notes ? (
                <Text style={[styles.notes, { color: colors.textSecondary }]}>{session.notes}</Text>
              ) : null}

              {/* Check-in CTA para aluno / responsável */}
              {(!isStaff || effectiveStudentId !== null) && session.status !== 'CANCELLED' ? (
                <View style={styles.checkInBox}>
                  {myConfirmed ? (
                    <StatusBanner tone="success" title="Presença confirmada! Bom treino, Oss!" />
                  ) : myStatus === 'PENDING_APPROVAL' ? (
                    <StatusBanner
                      tone="warning"
                      title="Aguardando aprovação do professor"
                      message="Sua solicitação de presença foi enviada."
                    />
                  ) : myStatus === 'REJECTED' ? (
                    <StatusBanner
                      tone="danger"
                      title="Solicitação recusada"
                      message="Converse com o professor se houver algum engano."
                    />
                  ) : session.checkinState === 'OPEN' ? (
                    <Button
                      label="Fazer check-in"
                      loading={actionBusy}
                      onPress={handleDirectCheckIn}
                    />
                  ) : session.checkinState === 'RETROACTIVE_ALLOWED' ? (
                    <Button
                      label="Solicitar presença"
                      variant="secondary"
                      loading={actionBusy}
                      onPress={handleRetroactiveRequest}
                    />
                  ) : (
                    <Text style={[styles.metaHint, { color: colors.textMuted }]}>
                      {session.checkinState === 'UPCOMING'
                        ? 'O check-in abre 15 minutos antes do início da aula.'
                        : 'Janela de check-in encerrada.'}
                    </Text>
                  )}
                </View>
              ) : null}

              {/* Ações de gestão para professor/dono */}
              {isStaff && session.status !== 'CANCELLED' ? (
                <View style={styles.staffActions}>
                  <Button
                    label="Editar aula"
                    variant="secondary"
                    fullWidth={false}
                    onPress={openEditModal}
                    style={styles.flexBtn}
                  />
                  <Button
                    label="Cancelar aula"
                    variant="ghost"
                    fullWidth={false}
                    loading={actionBusy}
                    onPress={handleCancelSession}
                  />
                </View>
              ) : null}
            </Card>

            {/* Aprovações pendentes (Dono/Professor) */}
            {isStaff && pendingCheckIns.length > 0 ? (
              <Card>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Aprovações pendentes ({pendingCheckIns.length})
                </Text>
                {pendingCheckIns.map((item) => (
                  <View
                    key={item.id}
                    style={[styles.pendingRow, { borderColor: colors.borderSubtle }]}>
                    <View style={styles.pendingInfo}>
                      <Text style={[styles.studentName, { color: colors.textPrimary }]}>
                        {item.studentName}
                      </Text>
                      <Text style={[styles.smallMeta, { color: colors.textMuted }]}>
                        Solicitado por {item.requestedByName}
                      </Text>
                    </View>
                    <View style={styles.reviewBtns}>
                      <Button
                        label="Recusar"
                        variant="ghost"
                        fullWidth={false}
                        loading={reviewingId === item.id}
                        onPress={() => handleReview(item, false)}
                      />
                      <Button
                        label="Aprovar"
                        fullWidth={false}
                        loading={reviewingId === item.id}
                        onPress={() => handleReview(item, true)}
                      />
                    </View>
                  </View>
                ))}
              </Card>
            ) : null}

            {/* Lista de presentes (Dono/Professor) */}
            {isStaff ? (
              <Card>
                <View style={styles.listHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                    Lista de presentes ({confirmedCheckIns.length})
                  </Text>
                  {session.status !== 'CANCELLED' ? (
                    <Pressable onPress={openManualModal} style={styles.addLink}>
                      <Ionicons name="add-circle-outline" size={18} color={colors.brandPrimary} />
                      <Text style={[styles.addLinkText, { color: colors.brandPrimary }]}>
                        Adicionar
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {confirmedCheckIns.length === 0 ? (
                  <Text style={[styles.metaHint, { color: colors.textMuted }]}>
                    Nenhum aluno confirmado nesta aula ainda.
                  </Text>
                ) : (
                  confirmedCheckIns.map((item) => (
                    <View
                      key={item.id}
                      style={[styles.attendeeRow, { borderColor: colors.borderSubtle }]}>
                      <View style={styles.attendeeInfo}>
                        <Text style={[styles.studentName, { color: colors.textPrimary }]}>
                          {item.studentName}
                        </Text>
                        {item.studentBelt ? (
                          <BeltBadge
                            name={item.studentBelt.name}
                            baseColor={item.studentBelt.baseColor}
                            variation={item.studentBelt.variation}
                            stripes={item.studentBelt.stripes}
                            compact
                          />
                        ) : null}
                        <Text style={[styles.smallMeta, { color: colors.textMuted }]}>
                          {formatCheckInMethodLabel(item.method)} •{' '}
                          {formatCheckInStatusLabel(item.status)}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityLabel="Remover presença"
                        hitSlop={8}
                        disabled={removingId === item.id}
                        onPress={() => handleRemoveCheckIn(item)}>
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  ))
                )}
              </Card>
            ) : null}

            {/* Placeholder Fase 4: Mídias da Aula */}
            <Card>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Fotos & Vídeos da Aula
              </Text>
              <Text style={[styles.metaHint, { color: colors.textSecondary }]}>
                Na Fase 4 professores poderão publicar a foto da equipe e vídeos da posição do dia
                com compressão automática.
              </Text>
            </Card>
          </>
        )}
      </ScrollView>

      {/* Modal: Adicionar presença manual */}
      <Modal
        visible={manualModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setManualModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setManualModalVisible(false)}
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
                  Adicionar aluno presente
                </Text>
                <Pressable onPress={() => setManualModalVisible(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </Pressable>
              </View>

              <TextInput
                value={studentSearch}
                onChangeText={setStudentSearch}
                placeholder="Buscar aluno pelo nome..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderSubtle,
                    color: colors.textPrimary,
                  },
                ]}
              />

              <ScrollView style={styles.studentPickerList} keyboardShouldPersistTaps="handled">
                {filteredManualStudents.length === 0 ? (
                  <Text style={[styles.metaHint, { color: colors.textMuted }]}>
                    Nenhum aluno disponível para adicionar.
                  </Text>
                ) : (
                  filteredManualStudents.map((st) => (
                    <Pressable
                      key={st.membershipId}
                      disabled={addingStudentId === st.membershipId}
                      onPress={() => handleManualAdd(st)}
                      style={[styles.pickerRow, { borderColor: colors.borderSubtle }]}>
                      <View style={styles.attendeeInfo}>
                        <Text style={[styles.studentName, { color: colors.textPrimary }]}>
                          {st.fullName}
                        </Text>
                        {st.belt ? (
                          <Text style={[styles.smallMeta, { color: colors.textMuted }]}>
                            {st.belt.name}
                          </Text>
                        ) : null}
                      </View>
                      {addingStudentId === st.membershipId ? (
                        <ActivityIndicator size="small" color={colors.brandPrimary} />
                      ) : (
                        <Ionicons name="add-circle" size={22} color={colors.brandPrimary} />
                      )}
                    </Pressable>
                  ))
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Modal: Editar sessão individual */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !savingEdit && setEditModalVisible(false)}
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
                  Editar esta sessão
                </Text>
                <Pressable onPress={() => !savingEdit && setEditModalVisible(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </Pressable>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.editBody}>
                <TextField label="Título" value={editTitle} onChangeText={setEditTitle} />
                <View style={styles.chipRow}>
                  {CATEGORIES.map((cat) => (
                    <Chip
                      key={cat}
                      label={formatCategoryLabel(cat)}
                      selected={editCategory === cat}
                      onPress={() => setEditCategory(cat)}
                    />
                  ))}
                </View>
                {instructors.length > 0 ? (
                  <View style={styles.chipRow}>
                    {instructors.map((inst) => (
                      <Chip
                        key={inst.membershipId}
                        label={inst.fullName}
                        selected={editInstructorId === inst.membershipId}
                        onPress={() => setEditInstructorId(inst.membershipId)}
                      />
                    ))}
                  </View>
                ) : null}
                <TextField
                  label="Data"
                  value={editDate}
                  onChangeText={(txt) => setEditDate(maskBirthDate(txt))}
                  keyboardType="number-pad"
                  maxLength={10}
                />
                <View style={styles.timeGrid}>
                  <View style={styles.timeCol}>
                    <TextField
                      label="Início"
                      value={editStartTime}
                      onChangeText={(txt) => setEditStartTime(maskTimeInput(txt))}
                      keyboardType="number-pad"
                      maxLength={5}
                    />
                  </View>
                  <View style={styles.timeCol}>
                    <TextField
                      label="Término"
                      value={editEndTime}
                      onChangeText={(txt) => setEditEndTime(maskTimeInput(txt))}
                      keyboardType="number-pad"
                      maxLength={5}
                    />
                  </View>
                </View>
                <TextField
                  label="Observação"
                  value={editNotes}
                  onChangeText={setEditNotes}
                  maxLength={500}
                />
                <Button label="Salvar alterações" loading={savingEdit} onPress={handleSaveEdit} />
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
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
  loadingWrap: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  instructor: {
    fontSize: 16,
    fontWeight: '600',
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
  metaHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
  },
  checkInBox: {
    marginTop: Spacing.xs,
  },
  staffActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  flexBtn: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  addLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  addLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pendingRow: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  pendingInfo: {
    gap: 2,
  },
  reviewBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
  attendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  attendeeInfo: {
    flex: 1,
    gap: 4,
  },
  studentName: {
    fontSize: 15,
    fontWeight: '600',
  },
  smallMeta: {
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalKeyboard: {
    maxHeight: '88%',
  },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  searchInput: {
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
  },
  studentPickerList: {
    maxHeight: 340,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  editBody: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  timeGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  timeCol: {
    flex: 1,
  },
});
