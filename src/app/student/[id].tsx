import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BeltBadge } from '@/components/ui/belt-badge';
import { BeltPicker } from '@/components/ui/belt-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService } from '@/services/api';
import { maskBirthDate, maskPhone } from '@/services/masks';
import { formatIsoDateToBr, parseBirthDateToIso } from '@/services/phase1-helpers';
import {
  canManageStudents,
  canReassignInstructor,
  computeGraduationAdvisories,
  formatBeltDuration,
  formatBeltReferenceHint,
  getInitials,
} from '@/services/phase2-helpers';
import { studentService } from '@/services/student-service';
import { useSession } from '@/stores/session-context';
import type {
  BeltCategory,
  BeltDefinition,
  InstructorSummary,
  StudentDetail,
} from '@/types/api';

function todayBrString(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export default function StudentDetailScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const { activeAcademyId, activeMembership, withAuth } = useSession();

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const membershipId = rawId ? Number(rawId) : NaN;

  const hasPermission = canManageStudents(activeMembership);
  const isOwner = canReassignInstructor(activeMembership);

  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [belts, setBelts] = useState<BeltDefinition[]>([]);
  const [instructors, setInstructors] = useState<InstructorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'danger' | 'info';
    title: string;
    message?: string;
  } | null>(null);

  // Instructor assignment state (OWNER only)
  const [draftInstructorId, setDraftInstructorId] = useState<number | null>(null);
  const [savingInstructor, setSavingInstructor] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Graduation Bottom Sheet state
  const [gradModalVisible, setGradModalVisible] = useState(false);
  const [gradCategory, setGradCategory] = useState<BeltCategory>('ADULT');
  const [selectedBeltId, setSelectedBeltId] = useState<number | null>(null);
  const [selectedStripes, setSelectedStripes] = useState<number>(0);
  const [gradDateInput, setGradDateInput] = useState(todayBrString());
  const [gradNotes, setGradNotes] = useState('');
  const [savingGraduation, setSavingGraduation] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!activeAcademyId || !hasPermission || !Number.isFinite(membershipId)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const [detail, beltList, instructorList] = await Promise.all([
        withAuth((token) => studentService.getStudentDetail(token, activeAcademyId, membershipId)),
        beltService.list(),
        withAuth((token) => studentService.listInstructors(token, activeAcademyId)),
      ]);
      setStudent(detail);
      setBelts(beltList);
      setInstructors(instructorList);
      setDraftInstructorId(detail.assignedInstructorMembershipId);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não foi possível carregar os dados do aluno.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeAcademyId, hasPermission, membershipId, withAuth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentBeltDef = useMemo(() => {
    if (!student?.belt) {
      return null;
    }
    return belts.find((b) => b.id === student.belt?.id) ?? null;
  }, [belts, student]);

  const modalBelts = useMemo(
    () => belts.filter((b) => b.category === gradCategory),
    [belts, gradCategory],
  );

  const selectedBeltDef = useMemo(
    () => modalBelts.find((b) => b.id === selectedBeltId) ?? modalBelts[0] ?? null,
    [modalBelts, selectedBeltId],
  );

  const liveAdvisories = useMemo(() => {
    if (!student || !selectedBeltDef) {
      return [];
    }
    return computeGraduationAdvisories({
      ageYears: student.ageYears,
      currentBelt: currentBeltDef,
      monthsInCurrentBelt: student.monthsInCurrentBelt,
      targetBelt: selectedBeltDef,
    });
  }, [student, currentBeltDef, selectedBeltDef]);

  const openGraduationModal = () => {
    if (!student) {
      return;
    }
    const initialCategory: BeltCategory = student.belt?.category ?? student.ageCategory;
    const categoryBelts = belts.filter((b) => b.category === initialCategory);
    const defaultBeltId = student.belt?.id ?? categoryBelts[0]?.id ?? null;

    setGradCategory(initialCategory);
    setSelectedBeltId(defaultBeltId);
    setSelectedStripes(student.belt?.stripes ?? 0);
    setGradDateInput(todayBrString());
    setGradNotes('');
    setModalError(null);
    setGradModalVisible(true);
  };

  const handleSwitchGradCategory = (nextCat: BeltCategory) => {
    setGradCategory(nextCat);
    const nextBelts = belts.filter((b) => b.category === nextCat);
    if (nextBelts.length > 0) {
      setSelectedBeltId(nextBelts[0].id);
      setSelectedStripes(0);
    }
  };

  const handleConfirmGraduation = async () => {
    if (!activeAcademyId || !student || !selectedBeltDef) {
      return;
    }
    setModalError(null);

    const isoDate = parseBirthDateToIso(gradDateInput);
    if (!isoDate) {
      setModalError('Informe uma data válida no formato DD/MM/AAAA.');
      return;
    }

    setSavingGraduation(true);
    try {
      const response = await withAuth((token) =>
        studentService.graduateStudent(token, activeAcademyId, student.membershipId, {
          beltId: selectedBeltDef.id,
          stripes: selectedStripes,
          graduatedAt: isoDate,
          notes: gradNotes.trim() || null,
        }),
      );
      setStudent(response.student);
      setGradModalVisible(false);
      setFeedback({
        tone: response.advisories.length > 0 ? 'warning' : 'success',
        title: `Faixa atualizada para ${selectedBeltDef.name}${selectedStripes > 0 ? ` (${selectedStripes}º grau)` : ''}!`,
        message:
          response.advisories.length > 0
            ? response.advisories.join(' ')
            : 'Graduação salva no histórico do aluno.',
      });
    } catch (error) {
      setModalError(
        error instanceof ApiError ? error.message : 'Não foi possível registrar a graduação.',
      );
    } finally {
      setSavingGraduation(false);
    }
  };

  const handleSaveInstructor = async () => {
    if (!activeAcademyId || !student) {
      return;
    }
    setSavingInstructor(true);
    setFeedback(null);
    try {
      const updated = await withAuth((token) =>
        studentService.assignInstructor(token, activeAcademyId, student.membershipId, {
          instructorMembershipId: draftInstructorId,
        }),
      );
      setStudent(updated);
      setDraftInstructorId(updated.assignedInstructorMembershipId);
      setFeedback({
        tone: 'success',
        title: updated.assignedInstructorName
          ? `Professor alterado para ${updated.assignedInstructorName}.`
          : 'Professor desvinculado do aluno.',
      });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Erro ao atualizar professor',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setSavingInstructor(false);
    }
  };

  const handleToggleStatus = () => {
    if (!activeAcademyId || !student) {
      return;
    }
    const nextStatus = student.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const actionLabel = nextStatus === 'INACTIVE' ? 'inativar' : 'reativar';

    Alert.alert(
      nextStatus === 'INACTIVE' ? 'Inativar matrícula' : 'Reativar matrícula',
      `Deseja ${actionLabel} a matrícula de ${student.fullName} nesta academia?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: nextStatus === 'INACTIVE' ? 'Inativar' : 'Reativar',
          style: nextStatus === 'INACTIVE' ? 'destructive' : 'default',
          onPress: async () => {
            setUpdatingStatus(true);
            setFeedback(null);
            try {
              const updated = await withAuth((token) =>
                studentService.updateStudentStatus(token, activeAcademyId, student.membershipId, {
                  status: nextStatus,
                }),
              );
              setStudent(updated);
              setFeedback({
                tone: 'info',
                title:
                  nextStatus === 'INACTIVE'
                    ? 'Matrícula marcada como inativa.'
                    : 'Matrícula reativada com sucesso.',
              });
            } catch (error) {
              setFeedback({
                tone: 'danger',
                title: 'Não foi possível alterar o status',
                message: error instanceof ApiError ? error.message : 'Tente novamente.',
              });
            } finally {
              setUpdatingStatus(false);
            }
          },
        },
      ],
    );
  };

  const isSameBeltValidationOnly =
    Boolean(student?.belt) &&
    !student?.belt?.verifiedByInstructor &&
    selectedBeltDef?.id === student?.belt?.id &&
    selectedStripes === student?.belt?.stripes;

  const instructorChanged = student !== null && draftInstructorId !== student.assignedInstructorMembershipId;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title={student?.fullName ?? 'Ficha do Aluno'}
          subtitle={
            student
              ? `${student.ageYears} anos • ${student.ageCategory === 'KIDS' ? 'Infantil' : 'Adulto'}`
              : activeMembership?.academyName ?? 'Academia'
          }
        />

        {!hasPermission ? (
          <StatusBanner
            tone="warning"
            title="Acesso restrito"
            message="Apenas donos e professores podem visualizar e graduar alunos."
          />
        ) : loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : errorMessage || !student ? (
          <Card>
            <StatusBanner
              tone="danger"
              title="Não foi possível abrir o aluno"
              message={errorMessage ?? 'Aluno não encontrado.'}
            />
            <Button label="Tentar novamente" variant="secondary" onPress={loadData} />
          </Card>
        ) : (
          <>
            {feedback ? (
              <StatusBanner
                tone={feedback.tone}
                title={feedback.title}
                message={feedback.message}
              />
            ) : null}

            {/* Card Principal: Perfil + Faixa + CTA Graduar */}
            <Card>
              <View style={styles.profileTop}>
                <View
                  style={[
                    styles.avatarLg,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.borderSubtle,
                    },
                  ]}>
                  {student.avatarUrl ? (
                    <Image
                      source={{ uri: student.avatarUrl }}
                      style={styles.avatarImg}
                      contentFit="cover"
                    />
                  ) : (
                    <Text style={[styles.avatarInitialsLg, { color: colors.textPrimary }]}>
                      {getInitials(student.fullName)}
                    </Text>
                  )}
                </View>

                <View style={styles.profileMeta}>
                  <View style={styles.pillRow}>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor:
                            student.status === 'ACTIVE'
                              ? `${colors.success}22`
                              : `${colors.textMuted}22`,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.statusPillText,
                          {
                            color:
                              student.status === 'ACTIVE' ? colors.success : colors.textMuted,
                          },
                        ]}>
                        {student.status === 'ACTIVE' ? 'Ativo' : 'Inativo'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: `${colors.info}1E` },
                      ]}>
                      <Text style={[styles.statusPillText, { color: colors.info }]}>
                        {student.ageCategory === 'KIDS' ? 'Infantil' : 'Adulto'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                    Nascimento: {formatIsoDateToBr(student.birthDate)} ({student.ageYears} anos)
                  </Text>
                  {student.phone ? (
                    <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                      Celular: {maskPhone(student.phone)}
                    </Text>
                  ) : null}
                  {student.email ? (
                    <Text style={[styles.metaLine, { color: colors.textMuted }]}>
                      {student.email}
                    </Text>
                  ) : !student.canLogin ? (
                    <Text style={[styles.metaLine, { color: colors.textMuted }]}>
                      Acesso exclusivo pelo responsável
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

              <View style={styles.beltBlock}>
                <View style={styles.beltHeaderRow}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                    Faixa atual
                  </Text>
                  {student.belt ? (
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: student.belt.verifiedByInstructor
                            ? `${colors.success}22`
                            : `${colors.warning}22`,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.statusPillText,
                          {
                            color: student.belt.verifiedByInstructor
                              ? colors.success
                              : colors.warning,
                          },
                        ]}>
                        {student.belt.verifiedByInstructor
                          ? 'Verificada'
                          : 'Aguardando validação'}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {student.belt ? (
                  <BeltBadge
                    name={student.belt.name}
                    baseColor={student.belt.baseColor}
                    variation={student.belt.variation}
                    stripes={student.belt.stripes}
                  />
                ) : (
                  <Text style={[styles.metaLine, { color: colors.textMuted }]}>
                    Nenhuma faixa registrada ainda.
                  </Text>
                )}

                <Text style={[styles.metaLine, { color: colors.textMuted }]}>
                  Na faixa atual há {formatBeltDuration(student.monthsInCurrentBelt)} (desde{' '}
                  {formatIsoDateToBr(student.currentBeltSince)})
                </Text>

                <Button
                  label={
                    student.belt && !student.belt.verifiedByInstructor
                      ? 'Validar ou graduar faixa'
                      : 'Graduar ou ajustar faixa'
                  }
                  onPress={openGraduationModal}
                />
              </View>
            </Card>

            {/* Responsáveis Legais (para dependentes/menores) */}
            {student.guardians.length > 0 ? (
              <Card>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Responsável legal
                </Text>
                {student.guardians.map((g) => (
                  <View key={g.userId} style={styles.guardianRow}>
                    <Ionicons name="shield-checkmark-outline" size={18} color={colors.brandPrimary} />
                    <View style={styles.guardianInfo}>
                      <Text style={[styles.guardianName, { color: colors.textPrimary }]}>
                        {g.fullName} ({g.relationship})
                      </Text>
                      {g.phone ? (
                        <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                          {maskPhone(g.phone)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </Card>
            ) : null}

            {/* Professor Vinculado */}
            <Card>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Professor vinculado
              </Text>
              <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                Atual:{' '}
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
                  {student.assignedInstructorName ?? 'Sem professor definido'}
                </Text>
              </Text>

              {isOwner ? (
                <>
                  <View style={styles.chipRow}>
                    <Chip
                      label="Sem professor"
                      selected={draftInstructorId === null}
                      onPress={() => setDraftInstructorId(null)}
                    />
                    {instructors.map((inst) => (
                      <Chip
                        key={inst.membershipId}
                        label={inst.fullName}
                        selected={draftInstructorId === inst.membershipId}
                        onPress={() => setDraftInstructorId(inst.membershipId)}
                      />
                    ))}
                  </View>
                  <Button
                    label="Salvar professor vinculado"
                    variant="secondary"
                    disabled={!instructorChanged}
                    loading={savingInstructor}
                    onPress={handleSaveInstructor}
                  />
                </>
              ) : (
                <Text style={[styles.helperText, { color: colors.textMuted }]}>
                  Apenas o dono da academia pode alterar o professor vinculado.
                </Text>
              )}
            </Card>

            {/* Histórico de Graduações */}
            <Card>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Histórico de graduações ({student.graduationHistory.length})
              </Text>
              {student.graduationHistory.length === 0 ? (
                <Text style={[styles.metaLine, { color: colors.textMuted }]}>
                  Nenhum registro no histórico ainda.
                </Text>
              ) : (
                <View style={styles.timeline}>
                  {student.graduationHistory.map((item, idx) => (
                    <View
                      key={item.id}
                      style={[
                        styles.timelineItem,
                        idx < student.graduationHistory.length - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: colors.borderSubtle,
                          paddingBottom: Spacing.md,
                        },
                      ]}>
                      <View style={styles.timelineTop}>
                        <BeltBadge
                          name={item.beltName}
                          baseColor={item.beltBaseColor}
                          variation={item.beltVariation}
                          stripes={item.stripes}
                        />
                        <Text style={[styles.timelineDate, { color: colors.textMuted }]}>
                          {formatIsoDateToBr(item.graduatedAt)}
                        </Text>
                      </View>
                      <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                        {item.promotedByName
                          ? `Registrado por ${item.promotedByName}`
                          : 'Informado no cadastro'}
                      </Text>
                      {item.notes ? (
                        <Text style={[styles.notesText, { color: colors.textMuted }]}>
                          “{item.notes}”
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
            </Card>

            {/* Status da matrícula (somente Dono) */}
            {isOwner ? (
              <Card>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Situação da matrícula
                </Text>
                <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                  {student.status === 'ACTIVE'
                    ? 'O aluno está ativo na academia. Você pode inativar caso ele tenha pausado os treinos.'
                    : 'Este aluno está inativo e oculto da listagem padrão.'}
                </Text>
                <Button
                  label={
                    student.status === 'ACTIVE' ? 'Inativar matrícula' : 'Reativar matrícula'
                  }
                  variant={student.status === 'ACTIVE' ? 'danger' : 'secondary'}
                  loading={updatingStatus}
                  onPress={handleToggleStatus}
                />
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Bottom Sheet / Modal de Graduação */}
      <Modal
        visible={gradModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setGradModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => !savingGraduation && setGradModalVisible(false)}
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
                <View style={styles.sheetTitleWrap}>
                  <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                    Graduar ou ajustar faixa
                  </Text>
                  <Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>
                    {student?.fullName} • {student?.ageYears} anos
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Fechar"
                  hitSlop={8}
                  disabled={savingGraduation}
                  onPress={() => setGradModalVisible(false)}
                  style={[
                    styles.closeBtn,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.borderSubtle },
                  ]}>
                  <Ionicons name="close" size={18} color={colors.textPrimary} />
                </Pressable>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.sheetBody}>
                {modalError ? (
                  <StatusBanner tone="danger" title="Verifique os dados" message={modalError} />
                ) : null}

                <View style={styles.sheetGroup}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>
                    Categoria de faixas
                  </Text>
                  <View style={styles.chipRow}>
                    <Chip
                      label="Infantil (< 16)"
                      selected={gradCategory === 'KIDS'}
                      onPress={() => handleSwitchGradCategory('KIDS')}
                    />
                    <Chip
                      label="Adulto (16+)"
                      selected={gradCategory === 'ADULT'}
                      onPress={() => handleSwitchGradCategory('ADULT')}
                    />
                  </View>
                </View>

                <BeltPicker
                  label="Selecione a faixa e o grau"
                  belts={modalBelts}
                  selectedBeltId={selectedBeltDef?.id ?? null}
                  stripes={selectedStripes}
                  onSelectBelt={(id) => setSelectedBeltId(id)}
                  onSelectStripes={setSelectedStripes}
                />

                {selectedBeltDef ? (
                  <View
                    style={[
                      styles.refBox,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}>
                    <Text style={[styles.refTitle, { color: colors.textPrimary }]}>
                      Critérios informativos — {selectedBeltDef.name}
                    </Text>
                    <Text style={[styles.refText, { color: colors.textSecondary }]}>
                      {formatBeltReferenceHint(selectedBeltDef)}
                    </Text>
                  </View>
                ) : null}

                {liveAdvisories.length > 0 ? (
                  <StatusBanner
                    tone="warning"
                    title="Aviso informativo (não bloqueia)"
                    message={`${liveAdvisories.join(' ')} Você tem autonomia total para confirmar.`}
                  />
                ) : null}

                <TextField
                  label="Data da graduação"
                  placeholder="DD/MM/AAAA"
                  value={gradDateInput}
                  onChangeText={(txt) => setGradDateInput(maskBirthDate(txt))}
                  keyboardType="number-pad"
                  maxLength={10}
                />

                <TextField
                  label="Observação (opcional)"
                  placeholder="Ex.: Exame de fim de ano, evolução técnica"
                  value={gradNotes}
                  onChangeText={setGradNotes}
                  maxLength={255}
                />

                <Button
                  label={
                    isSameBeltValidationOnly
                      ? 'Confirmar e validar faixa atual'
                      : 'Confirmar graduação'
                  }
                  loading={savingGraduation}
                  onPress={handleConfirmGraduation}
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
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarLg: {
    width: 64,
    height: 64,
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
  avatarInitialsLg: {
    fontSize: 22,
    fontWeight: '700',
  },
  profileMeta: {
    flex: 1,
    gap: 4,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: 2,
  },
  statusPill: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaLine: {
    fontSize: 13,
    lineHeight: 18,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.xs,
  },
  beltBlock: {
    gap: Spacing.sm,
  },
  beltHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  guardianRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  guardianInfo: {
    flex: 1,
    gap: 2,
  },
  guardianName: {
    fontSize: 14,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  timeline: {
    gap: Spacing.md,
  },
  timelineItem: {
    gap: 4,
  },
  timelineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  timelineDate: {
    fontSize: 12,
    fontWeight: '600',
  },
  notesText: {
    fontSize: 13,
    fontStyle: 'italic',
    lineHeight: 18,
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalKeyboard: {
    maxHeight: '90%',
  },
  sheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    maxHeight: '100%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  sheetSubtitle: {
    fontSize: 13,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  sheetGroup: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  refBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 4,
  },
  refTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  refText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
