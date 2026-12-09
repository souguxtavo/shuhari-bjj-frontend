import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { KeyboardScreen } from '@/components/ui/keyboard-screen';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { classScheduleService, classSessionService } from '@/services/class-service';
import { maskBirthDate } from '@/services/masks';
import { formatIsoDateToBr, parseBirthDateToIso } from '@/services/phase1-helpers';
import { canManageStudents } from '@/services/phase2-helpers';
import {
  DAY_OF_WEEK_OPTIONS,
  formatCategoryLabel,
  formatDaysOfWeekSummary,
  formatTimeShort,
  isValidTimeString,
  maskTimeInput,
  toLocalIsoDate,
} from '@/services/phase3-helpers';
import { studentService } from '@/services/student-service';
import { useSession } from '@/stores/session-context';
import type {
  ClassCategory,
  ClassSchedule,
  DayOfWeek,
  InstructorSummary,
} from '@/types/api';

type FormMode = 'RECURRING' | 'ADHOC';

const CATEGORIES: ClassCategory[] = ['ALL', 'ADULT', 'KIDS'];

export default function ScheduleFormScreen() {
  const { colors } = useTheme();
  const { activeAcademyId, activeMembership, withAuth } = useSession();
  const hasPermission = canManageStudents(activeMembership);

  const [mode, setMode] = useState<FormMode>('RECURRING');
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [scrollToTopSignal, setScrollToTopSignal] = useState(0);
  const editPulseAnim = useRef(new Animated.Value(1)).current;

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ClassCategory>('ALL');
  const [instructorId, setInstructorId] = useState<number | null>(null);
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([
    'MONDAY',
    'WEDNESDAY',
    'FRIDAY',
  ]);
  const [sessionDateInput, setSessionDateInput] = useState(formatIsoDateToBr(toLocalIsoDate()));
  const [startTime, setStartTime] = useState('20:00');
  const [endTime, setEndTime] = useState('21:30');
  const [notes, setNotes] = useState('');

  const [instructors, setInstructors] = useState<InstructorSummary[]>([]);
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info';
    title: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!activeAcademyId || !hasPermission) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [instructorList, scheduleList] = await Promise.all([
        withAuth((token) => studentService.listInstructors(token, activeAcademyId)),
        withAuth((token) => classScheduleService.list(token, activeAcademyId, false)),
      ]);
      setInstructors(instructorList);
      setSchedules(scheduleList);
      if (instructorList.length > 0) {
        const own = instructorList.find((i) => i.membershipId === activeMembership?.membershipId);
        setInstructorId((prev) => prev ?? own?.membershipId ?? instructorList[0].membershipId);
      }
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Erro ao carregar dados da grade.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeAcademyId, activeMembership?.membershipId, hasPermission, withAuth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day],
    );
  };

  const resetForm = () => {
    setEditingScheduleId(null);
    setTitle('');
    setCategory('ALL');
    setStartTime('20:00');
    setEndTime('21:30');
    setNotes('');
    setSessionDateInput(formatIsoDateToBr(toLocalIsoDate()));
  };

  const handleEditSchedule = (schedule: ClassSchedule) => {
    setMode('RECURRING');
    setEditingScheduleId(schedule.id);
    setTitle(schedule.title);
    setCategory(schedule.category);
    setInstructorId(schedule.instructorMembershipId);
    setSelectedDays(schedule.daysOfWeek);
    setStartTime(formatTimeShort(schedule.startTime));
    setEndTime(formatTimeShort(schedule.endTime));
    setFeedback({
      tone: 'info',
      title: `Editando grade "${schedule.title}". Altere os campos acima e salve.`,
    });
    setScrollToTopSignal((n) => n + 1);
    Haptics.selectionAsync().catch(() => {});

    editPulseAnim.setValue(0.96);
    Animated.spring(editPulseAnim, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  };

  const handleSubmit = async () => {
    if (!activeAcademyId) {
      return;
    }
    setFeedback(null);

    if (!title.trim()) {
      setFeedback({ tone: 'danger', title: 'Informe o título da aula (ex.: Jiu-Jitsu Adulto Gi).' });
      return;
    }
    if (!instructorId) {
      setFeedback({ tone: 'danger', title: 'Selecione o professor responsável pela aula.' });
      return;
    }
    if (!isValidTimeString(startTime) || !isValidTimeString(endTime)) {
      setFeedback({ tone: 'danger', title: 'Informe horários válidos no formato HH:MM.' });
      return;
    }
    if (endTime <= startTime) {
      setFeedback({
        tone: 'danger',
        title: 'O horário de término deve ser posterior ao início.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'RECURRING') {
        if (selectedDays.length === 0) {
          setFeedback({ tone: 'danger', title: 'Selecione pelo menos um dia da semana.' });
          setSubmitting(false);
          return;
        }
        const payload = {
          title: title.trim(),
          category,
          instructorMembershipId: instructorId,
          daysOfWeek: selectedDays,
          startTime,
          endTime,
        };

        if (editingScheduleId) {
          const updated = await withAuth((token) =>
            classScheduleService.update(token, activeAcademyId, editingScheduleId, payload),
          );
          setSchedules((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          setFeedback({ tone: 'success', title: `Grade "${updated.title}" atualizada!` });
        } else {
          const created = await withAuth((token) =>
            classScheduleService.create(token, activeAcademyId, payload),
          );
          setSchedules((prev) => [...prev, created]);
          setFeedback({
            tone: 'success',
            title: `Grade "${created.title}" criada! Próximas 4 semanas geradas.`,
          });
        }
        resetForm();
      } else {
        const isoDate = parseBirthDateToIso(sessionDateInput);
        if (!isoDate) {
          setFeedback({
            tone: 'danger',
            title: 'Informe uma data válida no formato DD/MM/AAAA.',
          });
          setSubmitting(false);
          return;
        }
        const created = await withAuth((token) =>
          classSessionService.createAdhoc(token, activeAcademyId, {
            title: title.trim(),
            category,
            instructorMembershipId: instructorId,
            sessionDate: isoDate,
            startTime,
            endTime,
            notes: notes.trim() || null,
          }),
        );
        setFeedback({
          tone: 'success',
          title: `Aula extra "${created.title}" agendada para ${formatIsoDateToBr(created.sessionDate)}!`,
        });
        resetForm();
      }
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Não foi possível salvar a aula.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivateSchedule = (schedule: ClassSchedule) => {
    if (!activeAcademyId) {
      return;
    }
    Alert.alert(
      'Desativar grade recorrente',
      `Deseja desativar "${schedule.title}"? Aulas futuras sem check-in serão removidas, mantendo o histórico anterior.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desativar',
          style: 'destructive',
          onPress: async () => {
            setDeactivatingId(schedule.id);
            setFeedback(null);
            try {
              await withAuth((token) =>
                classScheduleService.deactivate(token, activeAcademyId, schedule.id),
              );
              setSchedules((prev) => prev.filter((item) => item.id !== schedule.id));
              if (editingScheduleId === schedule.id) {
                resetForm();
              }
              setFeedback({ tone: 'info', title: `Grade "${schedule.title}" desativada.` });
            } catch (error) {
              setFeedback({
                tone: 'danger',
                title:
                  error instanceof ApiError
                    ? error.message
                    : 'Não foi possível desativar a grade.',
              });
            } finally {
              setDeactivatingId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <KeyboardScreen scrollToTopSignal={scrollToTopSignal}>
      <ScreenHeader
        title="Agendar Aulas"
        subtitle="Crie grades fixas semanais ou aulas extras de reposição"
      />

      {feedback ? <StatusBanner tone={feedback.tone} title={feedback.title} /> : null}

      {!hasPermission ? (
        <StatusBanner
          tone="warning"
          title="Acesso restrito"
          message="Apenas donos e professores podem criar ou editar aulas."
        />
      ) : loading ? (
        <ActivityIndicator color={colors.brandPrimary} />
      ) : (
        <>
          <Animated.View style={{ transform: [{ scale: editPulseAnim }] }}>
            <Card
              style={
                editingScheduleId
                  ? { borderColor: colors.brandPrimary, borderWidth: 1.5 }
                  : undefined
              }>
              {editingScheduleId ? (
                <View
                  style={[
                    styles.editingBadge,
                    { backgroundColor: `${colors.brandPrimary}18` },
                  ]}>
                  <Ionicons name="create-outline" size={16} color={colors.brandPrimary} />
                  <Text style={[styles.editingBadgeText, { color: colors.brandPrimary }]}>
                    Modo de edição ativo
                  </Text>
                </View>
              ) : null}

              <View style={styles.modeRow}>
              <Chip
                label="Grade recorrente"
                selected={mode === 'RECURRING'}
                onPress={() => setMode('RECURRING')}
              />
              <Chip
                label="Aula esporádica / extra"
                selected={mode === 'ADHOC'}
                onPress={() => {
                  setEditingScheduleId(null);
                  setMode('ADHOC');
                }}
              />
            </View>

            <TextField
              label="Título da aula"
              placeholder="Ex.: Jiu-Jitsu Adulto Gi, Kids, No-Gi"
              value={title}
              onChangeText={setTitle}
              maxLength={100}
            />

            <View style={styles.group}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Categoria</Text>
              <View style={styles.chipRow}>
                {CATEGORIES.map((cat) => (
                  <Chip
                    key={cat}
                    label={formatCategoryLabel(cat)}
                    selected={category === cat}
                    onPress={() => setCategory(cat)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.group}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Professor</Text>
              {instructors.length === 0 ? (
                <Text style={[styles.helper, { color: colors.warning }]}>
                  Nenhum professor ativo encontrado. Habilite "Também atuo como professor" ou
                  convide um professor.
                </Text>
              ) : (
                <View style={styles.chipRow}>
                  {instructors.map((inst) => (
                    <Chip
                      key={inst.membershipId}
                      label={inst.fullName}
                      selected={instructorId === inst.membershipId}
                      onPress={() => setInstructorId(inst.membershipId)}
                    />
                  ))}
                </View>
              )}
            </View>

            {mode === 'RECURRING' ? (
              <View style={styles.group}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Dias da semana</Text>
                <View style={styles.chipRow}>
                  {DAY_OF_WEEK_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.value}
                      label={opt.short}
                      selected={selectedDays.includes(opt.value)}
                      onPress={() => toggleDay(opt.value)}
                    />
                  ))}
                </View>
              </View>
            ) : (
              <TextField
                label="Data da aula extra"
                placeholder="DD/MM/AAAA"
                value={sessionDateInput}
                onChangeText={(txt) => setSessionDateInput(maskBirthDate(txt))}
                keyboardType="number-pad"
                maxLength={10}
              />
            )}

            <View style={styles.timeGrid}>
              <View style={styles.timeCol}>
                <TextField
                  label="Início"
                  placeholder="20:00"
                  value={startTime}
                  onChangeText={(txt) => setStartTime(maskTimeInput(txt))}
                  keyboardType="number-pad"
                  maxLength={5}
                />
              </View>
              <View style={styles.timeCol}>
                <TextField
                  label="Término"
                  placeholder="21:30"
                  value={endTime}
                  onChangeText={(txt) => setEndTime(maskTimeInput(txt))}
                  keyboardType="number-pad"
                  maxLength={5}
                />
              </View>
            </View>

            {mode === 'ADHOC' ? (
              <TextField
                label="Observação (opcional)"
                placeholder="Ex.: Reposição do feriado de segunda"
                value={notes}
                onChangeText={setNotes}
                maxLength={500}
              />
            ) : null}

            <Button
              label={
                mode === 'RECURRING'
                  ? editingScheduleId
                    ? 'Salvar alterações da grade'
                    : 'Criar grade recorrente'
                  : 'Agendar aula esporádica'
              }
              loading={submitting}
              onPress={handleSubmit}
            />

            {editingScheduleId ? (
              <Button label="Cancelar edição" variant="ghost" onPress={resetForm} />
            ) : null}
          </Card>
          </Animated.View>

          <View style={styles.listHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Grades recorrentes ativas ({schedules.length})
            </Text>
          </View>

          {schedules.length === 0 ? (
            <Card>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Nenhuma grade recorrente cadastrada ainda. Crie a primeira acima!
              </Text>
            </Card>
          ) : (
            schedules.map((schedule) => (
              <Card key={schedule.id}>
                <View style={styles.scheduleTop}>
                  <Text style={[styles.scheduleTitle, { color: colors.textPrimary }]}>
                    {schedule.title}
                  </Text>
                  <Text style={[styles.scheduleTime, { color: colors.brandPrimary }]}>
                    {formatTimeShort(schedule.startTime)} – {formatTimeShort(schedule.endTime)}
                  </Text>
                </View>
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                  {formatDaysOfWeekSummary(schedule.daysOfWeek)} • Prof. {schedule.instructorName} •{' '}
                  {formatCategoryLabel(schedule.category)}
                </Text>
                <View style={styles.actionRow}>
                  <Button
                    label="Editar"
                    variant="secondary"
                    fullWidth={false}
                    onPress={() => handleEditSchedule(schedule)}
                    style={styles.flexBtn}
                  />
                  <Button
                    label="Desativar"
                    variant="ghost"
                    fullWidth={false}
                    loading={deactivatingId === schedule.id}
                    onPress={() => handleDeactivateSchedule(schedule)}
                  />
                </View>
              </Card>
            ))
          )}
        </>
      )}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  editingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  editingBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  group: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  helper: {
    fontSize: 12,
    lineHeight: 17,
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
  listHeader: {
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  scheduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  scheduleTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  scheduleTime: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metaText: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  flexBtn: {
    flex: 1,
  },
});
