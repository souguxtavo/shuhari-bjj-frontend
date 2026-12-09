import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { inviteService } from '@/services/auth-service';
import {
  canManageInvites,
  formatRoleLabel,
  getAllowedInviteRoles,
} from '@/services/phase1-helpers';
import { useSession } from '@/stores/session-context';
import type { AcademyRole, InviteResponse } from '@/types/api';

const EXPIRATION_OPTIONS = [
  { label: '1 dia', days: 1 },
  { label: '7 dias', days: 7 },
  { label: '30 dias', days: 30 },
];

export default function InvitesScreen() {
  const { colors } = useTheme();
  const { activeAcademyId, activeMembership, withAuth } = useSession();

  const allowedRoles = getAllowedInviteRoles(activeMembership);
  const hasPermission = canManageInvites(activeMembership);

  const [targetRole, setTargetRole] = useState<AcademyRole>(allowedRoles[0] ?? 'STUDENT');
  const [expiresInDays, setExpiresInDays] = useState<number>(7);
  const [maxUsesInput, setMaxUsesInput] = useState('');

  const [invites, setInvites] = useState<InviteResponse[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(
    null,
  );

  const loadInvites = useCallback(async () => {
    if (!activeAcademyId || !hasPermission) {
      setLoadingList(false);
      return;
    }
    setLoadingList(true);
    try {
      const list = await withAuth((token) => inviteService.list(token, activeAcademyId));
      setInvites(list);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Erro ao carregar convites.',
      });
    } finally {
      setLoadingList(false);
    }
  }, [activeAcademyId, hasPermission, withAuth]);

  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  const handleCreate = async () => {
    if (!activeAcademyId) {
      return;
    }
    setFeedback(null);

    let parsedMaxUses: number | null = null;
    if (maxUsesInput.trim().length > 0) {
      const n = Number(maxUsesInput.trim());
      if (!Number.isInteger(n) || n < 1 || n > 500) {
        setFeedback({ tone: 'danger', text: 'Limite de usos deve ser um número entre 1 e 500.' });
        return;
      }
      parsedMaxUses = n;
    }

    setCreating(true);
    try {
      const created = await withAuth((token) =>
        inviteService.create(token, activeAcademyId, {
          targetRole,
          expiresInDays,
          maxUses: parsedMaxUses,
        }),
      );
      setInvites((prev) => [created, ...prev]);
      setMaxUsesInput('');
      setFeedback({
        tone: 'success',
        text: `Convite ${created.code} criado para ${formatRoleLabel(created.targetRole)}.`,
      });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Não foi possível gerar o convite.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (invite: InviteResponse) => {
    await Clipboard.setStringAsync(invite.code);
    setFeedback({ tone: 'info', text: `Código ${invite.code} copiado.` });
  };

  const handleShare = async (invite: InviteResponse) => {
    const roleLabel = formatRoleLabel(invite.targetRole);
    const message =
      `Olá! Você foi convidado como ${roleLabel} na academia ${invite.academyName} pelo app Shuhari BJJ.\n\n` +
      `Código de convite: ${invite.code}\n` +
      `Link direto: ${invite.deepLink}`;
    await Share.share({ message });
  };

  const handleRevoke = async (invite: InviteResponse) => {
    if (!activeAcademyId) {
      return;
    }
    setRevokingId(invite.id);
    setFeedback(null);
    try {
      await withAuth((token) => inviteService.revoke(token, activeAcademyId, invite.id));
      setInvites((prev) =>
        prev.map((item) =>
          item.id === invite.id
            ? { ...item, usable: false, revokedAt: new Date().toISOString() }
            : item,
        ),
      );
      setFeedback({ tone: 'info', text: `Convite ${invite.code} revogado.` });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Não foi possível revogar o convite.',
      });
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Button label="Voltar" variant="ghost" fullWidth={false} onPress={() => router.back()} />
        </View>

        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Convites Expiráveis</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {activeMembership?.academyName ?? 'Academia'} • compartilhe o código para autocadastro
            rápido.
          </Text>
        </View>

        {feedback ? (
          <StatusBanner tone={feedback.tone} title={feedback.text} />
        ) : null}

        {!hasPermission ? (
          <StatusBanner
            tone="warning"
            title="Acesso restrito"
            message="Apenas donos e professores podem gerar códigos de convite."
          />
        ) : (
          <>
            <Card>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Gerar novo convite
              </Text>

              <View style={styles.group}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Quem vai entrar com este convite?
                </Text>
                <View style={styles.chipRow}>
                  {allowedRoles.map((role) => (
                    <Chip
                      key={role}
                      label={formatRoleLabel(role)}
                      selected={targetRole === role}
                      onPress={() => setTargetRole(role)}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.group}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Validade</Text>
                <View style={styles.chipRow}>
                  {EXPIRATION_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.days}
                      label={opt.label}
                      selected={expiresInDays === opt.days}
                      onPress={() => setExpiresInDays(opt.days)}
                    />
                  ))}
                </View>
              </View>

              <TextField
                label="Limite de usos (opcional)"
                placeholder="Deixe vazio para ilimitado até expirar"
                value={maxUsesInput}
                onChangeText={setMaxUsesInput}
                keyboardType="number-pad"
              />

              <Button
                label="Gerar código de convite"
                loading={creating}
                onPress={handleCreate}
              />
            </Card>

            <View style={styles.listHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Convites gerados ({invites.length})
              </Text>
            </View>

            {loadingList ? (
              <ActivityIndicator color={colors.brandPrimary} />
            ) : invites.length === 0 ? (
              <Card>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Nenhum convite gerado ainda. Crie o primeiro acima e envie no WhatsApp da equipe.
                </Text>
              </Card>
            ) : (
              invites.map((invite) => (
                <Card key={invite.id}>
                  <View style={styles.inviteTop}>
                    <View style={styles.inviteTitleBlock}>
                      <Text style={[styles.codeText, { color: colors.textPrimary }]}>
                        {invite.code}
                      </Text>
                      <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                        {formatRoleLabel(invite.targetRole)} • por {invite.createdByName}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: invite.usable
                            ? `${colors.success}22`
                            : `${colors.textMuted}22`,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.statusText,
                          { color: invite.usable ? colors.success : colors.textMuted },
                        ]}>
                        {invite.usable ? 'Ativo' : invite.revokedAt ? 'Revogado' : 'Expirado'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.metaText, { color: colors.textMuted }]}>
                    Usos: {invite.usedCount}
                    {invite.maxUses ? ` / ${invite.maxUses}` : ' (ilimitado)'} • Expira em{' '}
                    {new Date(invite.expiresAt).toLocaleDateString('pt-BR')}
                  </Text>

                  {invite.usable ? (
                    <View style={styles.actionRow}>
                      <Button
                        label="Copiar"
                        variant="secondary"
                        fullWidth={false}
                        onPress={() => handleCopy(invite)}
                        style={styles.flexBtn}
                      />
                      <Button
                        label="Compartilhar"
                        variant="primary"
                        fullWidth={false}
                        onPress={() => handleShare(invite)}
                        style={styles.flexBtn}
                      />
                      <Button
                        label="Revogar"
                        variant="ghost"
                        fullWidth={false}
                        loading={revokingId === invite.id}
                        onPress={() => handleRevoke(invite)}
                      />
                    </View>
                  ) : null}
                </Card>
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
  topBar: {
    alignItems: 'flex-start',
  },
  header: {
    gap: Spacing.xs,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  group: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  listHeader: {
    marginTop: Spacing.xs,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  inviteTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  inviteTitleBlock: {
    flex: 1,
    gap: 2,
  },
  codeText: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 1,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 18,
  },
  statusPill: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
