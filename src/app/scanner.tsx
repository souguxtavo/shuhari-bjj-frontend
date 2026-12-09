import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { checkInService } from '@/services/class-service';
import { formatTimeShort } from '@/services/phase3-helpers';
import { useSession } from '@/stores/session-context';
import type { ClassSessionSummary } from '@/types/api';

export default function QrScannerScreen() {
  const { colors } = useTheme();
  const {
    activeAcademyId,
    activeMembership,
    activeAcademyDependents,
    activeDependentMembershipId,
    setActiveDependentMembershipId,
    withAuth,
  } = useSession();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannedSecret, setScannedSecret] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [matchingSessions, setMatchingSessions] = useState<ClassSessionSummary[]>([]);
  const [resultBanner, setResultBanner] = useState<{
    tone: 'success' | 'danger' | 'info';
    title: string;
    message?: string;
  } | null>(null);

  const isGuardianOnly = activeMembership?.role === 'GUARDIAN';
  const effectiveStudentId =
    activeDependentMembershipId ??
    (isGuardianOnly && activeAcademyDependents.length === 1
      ? activeAcademyDependents[0].membershipId
      : null);

  const submitQrCheckIn = async (qrPayload: string, classSessionId?: number) => {
    if (!activeAcademyId) {
      return;
    }
    if (isGuardianOnly && !effectiveStudentId) {
      setResultBanner({
        tone: 'danger',
        title: 'Selecione o dependente',
        message: 'Escolha acima qual filho está treinando antes de confirmar o check-in.',
      });
      return;
    }

    setSubmitting(true);
    setResultBanner(null);
    try {
      const response = await withAuth((token) =>
        checkInService.direct(token, activeAcademyId, {
          qrSecret: qrPayload,
          classSessionId: classSessionId ?? null,
          studentMembershipId: effectiveStudentId,
        }),
      );

      if (response.outcome === 'MULTIPLE_SESSIONS') {
        setMatchingSessions(response.matchingSessions);
        setResultBanner({
          tone: 'info',
          title: 'Mais de uma aula aberta agora',
          message: 'Toque na aula em que você está treinando para confirmar.',
        });
        return;
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMatchingSessions([]);
      setResultBanner({
        tone: 'success',
        title: 'Presença confirmada! Bom treino, Oss!',
        message: response.checkIn
          ? `${response.checkIn.studentName} • ${response.checkIn.sessionTitle} (${formatTimeShort(response.checkIn.sessionStartTime)})`
          : undefined,
      });
    } catch (error) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setResultBanner({
        tone: 'danger',
        title: 'Não foi possível confirmar',
        message:
          error instanceof ApiError ? error.message : 'Tente aproximar novamente do QR Code.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBarcodeScanned = (event: BarcodeScanningResult) => {
    if (submitting || scannedSecret || !event.data) {
      return;
    }
    setScannedSecret(event.data);
    submitQrCheckIn(event.data);
  };

  const handleResetScan = () => {
    setScannedSecret(null);
    setMatchingSessions([]);
    setResultBanner(null);
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Fechar leitor"
          onPress={() => router.back()}
          style={[
            styles.closeBtn,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}>
          <Ionicons name="close" size={20} color={colors.textPrimary} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Ler QR do Tatame</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Aponte a câmera para o QR Code fixo da academia
          </Text>
        </View>
      </View>

      {activeAcademyDependents.length > 0 ? (
        <View style={styles.dependentBar}>
          <Text style={[styles.dependentLabel, { color: colors.textSecondary }]}>
            Check-in para:
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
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
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.body}>
        {!permission ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : !permission.granted ? (
          <Card>
            <Text style={[styles.permTitle, { color: colors.textPrimary }]}>
              Precisamos acessar sua câmera
            </Text>
            <Text style={[styles.permBody, { color: colors.textSecondary }]}>
              A câmera é usada apenas para ler o QR Code fixo na parede da academia e confirmar sua
              presença rapidamente.
            </Text>
            <Button label="Permitir câmera" onPress={requestPermission} />
          </Card>
        ) : resultBanner?.tone === 'success' ? (
          <Card style={styles.resultCard}>
            <Ionicons name="checkmark-circle" size={56} color={colors.success} />
            <Text style={[styles.resultTitle, { color: colors.textPrimary }]}>
              {resultBanner.title}
            </Text>
            {resultBanner.message ? (
              <Text style={[styles.resultSubtitle, { color: colors.textSecondary }]}>
                {resultBanner.message}
              </Text>
            ) : null}
            <Button label="Voltar ao início" onPress={() => router.back()} />
          </Card>
        ) : matchingSessions.length > 0 && scannedSecret ? (
          <ScrollView contentContainerStyle={styles.multiContainer}>
            {resultBanner ? (
              <StatusBanner
                tone={resultBanner.tone}
                title={resultBanner.title}
                message={resultBanner.message}
              />
            ) : null}
            {matchingSessions.map((session) => (
              <Card key={session.id}>
                <Text style={[styles.sessionTime, { color: colors.brandPrimary }]}>
                  {formatTimeShort(session.startTime)} – {formatTimeShort(session.endTime)}
                </Text>
                <Text style={[styles.sessionTitle, { color: colors.textPrimary }]}>
                  {session.title}
                </Text>
                <Text style={[styles.sessionInst, { color: colors.textSecondary }]}>
                  Prof. {session.instructorName}
                </Text>
                <Button
                  label="Confirmar nesta aula"
                  loading={submitting}
                  onPress={() => submitQrCheckIn(scannedSecret, session.id)}
                />
              </Card>
            ))}
            <Button label="Ler novamente" variant="ghost" onPress={handleResetScan} />
          </ScrollView>
        ) : (
          <View style={styles.cameraContainer}>
            <View style={[styles.cameraFrame, { borderColor: colors.borderSubtle }]}>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={scannedSecret ? undefined : handleBarcodeScanned}
              />
              <View pointerEvents="none" style={styles.reticleOverlay}>
                <View style={[styles.reticleBox, { borderColor: colors.brandPrimary }]} />
              </View>
            </View>

            {submitting ? (
              <View style={styles.statusRow}>
                <ActivityIndicator color={colors.brandPrimary} />
                <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                  Validando QR Code...
                </Text>
              </View>
            ) : resultBanner ? (
              <View style={styles.errorActions}>
                <StatusBanner
                  tone={resultBanner.tone}
                  title={resultBanner.title}
                  message={resultBanner.message}
                />
                <Button label="Tentar ler novamente" variant="secondary" onPress={handleResetScan} />
              </View>
            ) : (
              <Text style={[styles.helper, { color: colors.textMuted }]}>
                Enquadre o QR Code do tatame dentro da moldura acima.
              </Text>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
  },
  dependentBar: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  dependentLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  permBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  cameraContainer: {
    flex: 1,
    gap: Spacing.md,
  },
  cameraFrame: {
    flex: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
    minHeight: 320,
  },
  camera: {
    flex: 1,
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleBox: {
    width: 220,
    height: 220,
    borderRadius: Radius.lg,
    borderWidth: 3,
    backgroundColor: 'transparent',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  errorActions: {
    gap: Spacing.sm,
  },
  helper: {
    fontSize: 13,
    textAlign: 'center',
  },
  resultCard: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  resultSubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  multiContainer: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  sessionTime: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  sessionInst: {
    fontSize: 13,
  },
});
