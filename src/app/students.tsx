import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BeltBadge } from '@/components/ui/belt-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService } from '@/services/api';
import { canManageStudents, getInitials } from '@/services/phase2-helpers';
import { studentService } from '@/services/student-service';
import { useSession } from '@/stores/session-context';
import type {
  BeltCategory,
  BeltDefinition,
  InstructorSummary,
  StudentSummary,
} from '@/types/api';

type CategoryFilter = 'ALL' | BeltCategory;

export default function StudentsScreen() {
  const { colors } = useTheme();
  const { activeAcademyId, activeMembership, withAuth } = useSession();

  const hasPermission = canManageStudents(activeMembership);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [selectedBeltId, setSelectedBeltId] = useState<number | null>(null);
  const [selectedInstructorId, setSelectedInstructorId] = useState<number | null>(null);
  const [onlyPendingVerification, setOnlyPendingVerification] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [instructors, setInstructors] = useState<InstructorSummary[]>([]);
  const [belts, setBelts] = useState<BeltDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!activeAcademyId || !hasPermission) {
      return;
    }
    let mounted = true;
    Promise.all([
      beltService.list(),
      withAuth((token) => studentService.listInstructors(token, activeAcademyId)),
    ])
      .then(([beltList, instructorList]) => {
        if (!mounted) {
          return;
        }
        setBelts(beltList);
        setInstructors(instructorList);
      })
      .catch(() => {
        // Aux filters are non-critical
      });
    return () => {
      mounted = false;
    };
  }, [activeAcademyId, hasPermission, withAuth]);

  const loadStudents = useCallback(
    async (isRefresh = false) => {
      if (!activeAcademyId || !hasPermission) {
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
          studentService.listStudents(token, activeAcademyId, {
            search: debouncedSearch || undefined,
            category: categoryFilter === 'ALL' ? undefined : categoryFilter,
            beltId: selectedBeltId ?? undefined,
            instructorMembershipId: selectedInstructorId ?? undefined,
            pendingVerification: onlyPendingVerification ? true : undefined,
            includeInactive,
          }),
        );
        setStudents(list);
      } catch (error) {
        setErrorMessage(
          error instanceof ApiError ? error.message : 'Não foi possível carregar a lista de alunos.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      activeAcademyId,
      hasPermission,
      withAuth,
      debouncedSearch,
      categoryFilter,
      selectedBeltId,
      selectedInstructorId,
      onlyPendingVerification,
      includeInactive,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      loadStudents(false);
    }, [loadStudents]),
  );

  const visibleBeltsForFilter = useMemo(() => {
    if (categoryFilter === 'ALL') {
      return belts;
    }
    return belts.filter((b) => b.category === categoryFilter);
  }, [belts, categoryFilter]);

  const activeAdvancedFilterCount =
    (selectedBeltId !== null ? 1 : 0) +
    (selectedInstructorId !== null ? 1 : 0) +
    (includeInactive ? 1 : 0);

  const clearAllFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategoryFilter('ALL');
    setSelectedBeltId(null);
    setSelectedInstructorId(null);
    setOnlyPendingVerification(false);
    setIncludeInactive(false);
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStudents(true)}
            tintColor={colors.brandPrimary}
          />
        }>
        <ScreenHeader
          title="Alunos e Faixas"
          subtitle={`${activeMembership?.academyName ?? 'Academia'} • ${students.length} aluno(s)`}
        />

        {!hasPermission ? (
          <StatusBanner
            tone="warning"
            title="Acesso restrito"
            message="Apenas donos e professores podem gerenciar alunos e graduações."
          />
        ) : (
          <>
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderSubtle,
                },
              ]}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar aluno por nome ou e-mail..."
                placeholderTextColor={colors.textMuted}
                autoCorrect={false}
                returnKeyType="search"
                style={[styles.searchInput, { color: colors.textPrimary }]}
              />
              {search.length > 0 ? (
                <Pressable
                  accessibilityLabel="Limpar busca"
                  hitSlop={8}
                  onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}>
              <Chip
                label="Todos"
                selected={categoryFilter === 'ALL'}
                onPress={() => {
                  setCategoryFilter('ALL');
                  setSelectedBeltId(null);
                }}
              />
              <Chip
                label="Adulto (16+)"
                selected={categoryFilter === 'ADULT'}
                onPress={() => {
                  setCategoryFilter('ADULT');
                  setSelectedBeltId(null);
                }}
              />
              <Chip
                label="Infantil (<16)"
                selected={categoryFilter === 'KIDS'}
                onPress={() => {
                  setCategoryFilter('KIDS');
                  setSelectedBeltId(null);
                }}
              />
              <Chip
                label="Validar faixa"
                selected={onlyPendingVerification}
                onPress={() => setOnlyPendingVerification((v) => !v)}
              />
              <Chip
                label={
                  activeAdvancedFilterCount > 0
                    ? `Filtros (${activeAdvancedFilterCount})`
                    : 'Mais filtros'
                }
                selected={showAdvancedFilters || activeAdvancedFilterCount > 0}
                onPress={() => setShowAdvancedFilters((v) => !v)}
              />
            </ScrollView>

            {showAdvancedFilters ? (
              <Card>
                {instructors.length > 0 ? (
                  <View style={styles.filterSection}>
                    <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>
                      Professor vinculado
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.filterRow}>
                      <Chip
                        label="Todos"
                        selected={selectedInstructorId === null}
                        onPress={() => setSelectedInstructorId(null)}
                      />
                      {instructors.map((inst) => (
                        <Chip
                          key={inst.membershipId}
                          label={inst.fullName.split(' ')[0]}
                          selected={selectedInstructorId === inst.membershipId}
                          onPress={() => setSelectedInstructorId(inst.membershipId)}
                        />
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                {visibleBeltsForFilter.length > 0 ? (
                  <View style={styles.filterSection}>
                    <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>
                      Filtrar por faixa
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.filterRow}>
                      <Chip
                        label="Todas as faixas"
                        selected={selectedBeltId === null}
                        onPress={() => setSelectedBeltId(null)}
                      />
                      {visibleBeltsForFilter.map((belt) => (
                        <Chip
                          key={belt.id}
                          label={
                            categoryFilter === 'ALL'
                              ? `${belt.name} (${belt.category === 'KIDS' ? 'Kids' : 'Ad.'})`
                              : belt.name
                          }
                          selected={selectedBeltId === belt.id}
                          onPress={() => setSelectedBeltId(belt.id)}
                        />
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                <View style={styles.filterActionsRow}>
                  <Chip
                    label="Mostrar inativos"
                    selected={includeInactive}
                    onPress={() => setIncludeInactive((v) => !v)}
                  />
                  {activeAdvancedFilterCount > 0 ||
                  onlyPendingVerification ||
                  categoryFilter !== 'ALL' ||
                  search.length > 0 ? (
                    <Pressable onPress={clearAllFilters} style={styles.clearBtn}>
                      <Text style={[styles.clearText, { color: colors.brandPrimary }]}>
                        Limpar tudo
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            ) : null}

            {errorMessage ? (
              <StatusBanner tone="danger" title="Erro ao carregar alunos" message={errorMessage} />
            ) : null}

            {loading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={colors.brandPrimary} />
              </View>
            ) : students.length === 0 ? (
              <Card>
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  Nenhum aluno encontrado
                </Text>
                <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
                  {debouncedSearch ||
                  categoryFilter !== 'ALL' ||
                  selectedBeltId !== null ||
                  selectedInstructorId !== null ||
                  onlyPendingVerification
                    ? 'Tente ajustar os filtros ou limpar a busca.'
                    : 'Gere um código de convite e envie no WhatsApp para seus alunos se cadastrarem sozinhos.'}
                </Text>
                {debouncedSearch ||
                categoryFilter !== 'ALL' ||
                selectedBeltId !== null ||
                selectedInstructorId !== null ||
                onlyPendingVerification ? (
                  <Button label="Limpar filtros" variant="secondary" onPress={clearAllFilters} />
                ) : (
                  <Button label="Gerar convite de aluno" onPress={() => router.push('/invites')} />
                )}
              </Card>
            ) : (
              students.map((student) => (
                <Pressable
                  key={student.membershipId}
                  onPress={() =>
                    router.push({
                      pathname: '/student/[id]',
                      params: { id: String(student.membershipId) },
                    })
                  }
                  style={({ pressed }) => [pressed && styles.pressed]}>
                  <Card style={styles.studentCard}>
                    <View style={styles.studentTop}>
                      <View
                        style={[
                          styles.avatar,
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
                          <Text style={[styles.avatarInitials, { color: colors.textPrimary }]}>
                            {getInitials(student.fullName)}
                          </Text>
                        )}
                      </View>

                      <View style={styles.studentInfo}>
                        <View style={styles.nameRow}>
                          <Text
                            numberOfLines={1}
                            style={[styles.studentName, { color: colors.textPrimary }]}>
                            {student.fullName}
                          </Text>
                          {student.status === 'INACTIVE' ? (
                            <View
                              style={[
                                styles.miniPill,
                                { backgroundColor: `${colors.textMuted}22` },
                              ]}>
                              <Text style={[styles.miniPillText, { color: colors.textMuted }]}>
                                Inativo
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                          {student.ageYears} anos •{' '}
                          {student.ageCategory === 'KIDS' ? 'Infantil' : 'Adulto'}
                          {student.assignedInstructorName
                            ? ` • Prof. ${student.assignedInstructorName.split(' ')[0]}`
                            : ''}
                        </Text>

                        {student.guardians.length > 0 ? (
                          <Text
                            numberOfLines={1}
                            style={[styles.guardianText, { color: colors.textMuted }]}>
                            Resp.: {student.guardians[0].fullName}
                          </Text>
                        ) : null}
                      </View>

                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </View>

                    {student.belt ? (
                      <View style={styles.beltFooter}>
                        <BeltBadge
                          name={student.belt.name}
                          baseColor={student.belt.baseColor}
                          variation={student.belt.variation}
                          stripes={student.belt.stripes}
                        />
                        {!student.belt.verifiedByInstructor ? (
                          <View
                            style={[
                              styles.miniPill,
                              { backgroundColor: `${colors.warning}22` },
                            ]}>
                            <Text style={[styles.miniPillText, { color: colors.warning }]}>
                              Validar faixa
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </Card>
                </Pressable>
              ))
            )}
          </>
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
  searchBar: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: Spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  filterSection: {
    gap: Spacing.xs,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  clearBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '600',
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
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  studentCard: {
    gap: Spacing.sm,
  },
  studentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 46,
    height: 46,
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
    fontSize: 15,
    fontWeight: '700',
  },
  studentInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  studentName: {
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  metaText: {
    fontSize: 13,
  },
  guardianText: {
    fontSize: 12,
  },
  beltFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  miniPill: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  miniPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
