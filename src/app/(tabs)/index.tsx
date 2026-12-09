import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BeltBadge } from '@/components/ui/belt-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { canManageInvites, formatRoleLabel } from '@/services/phase1-helpers';
import { useSession } from '@/stores/session-context';

export default function HomeTabScreen() {
  const { colors } = useTheme();
  const {
    user,
    activeMembership,
    activeAcademyDependents,
    activeDependent,
    activeDependentMembershipId,
    setActiveDependentMembershipId,
  } = useSession();

  const initials = (user?.fullName ?? 'SB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const displayBelt = activeDependent?.belt ?? activeMembership?.belt ?? null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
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

        {activeAcademyDependents.length > 0 ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Contexto de aluno
            </Text>
            <View style={styles.chipRow}>
              <Chip
                label="Você"
                selected={activeDependentMembershipId === null}
                onPress={() => setActiveDependentMembershipId(null)}
              />
              {activeAcademyDependents.map((dep) => (
                <Chip
                  key={dep.membershipId}
                  label={dep.fullName.split(' ')[0]}
                  selected={activeDependentMembershipId === dep.membershipId}
                  onPress={() => setActiveDependentMembershipId(dep.membershipId)}
                />
              ))}
            </View>
          </Card>
        ) : null}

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

        <Card>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Próxima aula & Check-in
          </Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            Na Fase 3 esta seção exibirá automaticamente a aula ativa de hoje com check-in em 1
            toque, leitor de QR Code do tatame e pendências de aprovação.
          </Text>
        </Card>

        {canManageInvites(activeMembership) ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Atalhos do professor
            </Text>
            <Button
              label="Alunos e graduações"
              onPress={() => router.push('/students')}
            />
            <Button
              label="Gerar convite para alunos"
              variant="secondary"
              onPress={() => router.push('/invites')}
            />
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  helperText: {
    fontSize: 12,
  },
});
