import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Print from 'expo-print';
import { router, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { QrCodeView } from '@/components/ui/qr-code-view';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { academyQrService } from '@/services/class-service';
import { canManageStudents, getInitials } from '@/services/phase2-helpers';
import { buildQrPosterHtml } from '@/services/qr-poster-html';
import { useSession } from '@/stores/session-context';
import type { AcademyQrInfo } from '@/types/api';

async function resolveLogoDataUri(url: string | null | undefined): Promise<string | null> {
  if (!url) {
    return null;
  }
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return url;
    }
    const blob = await response.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : url);
      };
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

export default function AcademyQrScreen() {
  const { colors } = useTheme();
  const { activeAcademyId, activeMembership, withAuth } = useSession();

  const hasPermission = canManageStudents(activeMembership);

  const [qrInfo, setQrInfo] = useState<AcademyQrInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [sharingPdf, setSharingPdf] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info';
    title: string;
  } | null>(null);

  const loadQr = useCallback(async () => {
    if (!activeAcademyId || !hasPermission) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const info = await withAuth((token) => academyQrService.get(token, activeAcademyId));
      setQrInfo(info);
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Erro ao carregar o QR Code.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeAcademyId, hasPermission, withAuth]);

  useFocusEffect(
    useCallback(() => {
      loadQr();
    }, [loadQr]),
  );

  const buildPosterHtml = async (info: AcademyQrInfo) => {
    const logoSrc = await resolveLogoDataUri(info.academyLogoUrl);
    return buildQrPosterHtml({
      academyName: info.academyName,
      academyLogoSrc: logoSrc,
      qrPayload: info.qrPayload,
      windowBeforeMin: info.checkinWindowBeforeMin,
      windowAfterMin: info.checkinWindowAfterMin,
    });
  };

  const handlePrintPdf = async () => {
    if (!qrInfo) {
      return;
    }
    setPrinting(true);
    setFeedback(null);
    try {
      const html = await buildPosterHtml(qrInfo);
      await Print.printAsync({ html });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.toLowerCase().includes('cancel')) {
        setFeedback({
          tone: 'danger',
          title: 'Não foi possível abrir a impressão. Tente compartilhar o PDF.',
        });
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleSharePdf = async () => {
    if (!qrInfo) {
      return;
    }
    setSharingPdf(true);
    setFeedback(null);
    try {
      const html = await buildPosterHtml(qrInfo);
      const { uri } = await Print.printToFileAsync({ html });
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        setFeedback({
          tone: 'info',
          title: 'PDF gerado no dispositivo, mas o compartilhamento não está disponível.',
        });
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Cartaz QR Code — ${qrInfo.academyName}`,
        UTI: 'com.adobe.pdf',
      });
    } catch {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível gerar ou compartilhar o PDF.',
      });
    } finally {
      setSharingPdf(false);
    }
  };

  const handleCopy = async () => {
    if (!qrInfo) {
      return;
    }
    await Clipboard.setStringAsync(qrInfo.qrPayload);
    setFeedback({ tone: 'info', title: 'Código do QR copiado para a área de transferência.' });
  };

  const handleRegenerate = () => {
    if (!activeAcademyId || !qrInfo?.canRegenerate) {
      return;
    }
    Alert.alert(
      'Regenerar QR Code do tatame',
      'O QR Code atual será invalidado imediatamente e você precisará substituir o cartaz impresso no tatame. Deseja continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Regenerar',
          style: 'destructive',
          onPress: async () => {
            setRegenerating(true);
            setFeedback(null);
            try {
              const updated = await withAuth((token) =>
                academyQrService.regenerate(token, activeAcademyId),
              );
              setQrInfo(updated);
              setFeedback({
                tone: 'success',
                title: 'Novo QR Code gerado! O código anterior não é mais aceito.',
              });
            } catch (error) {
              setFeedback({
                tone: 'danger',
                title:
                  error instanceof ApiError
                    ? error.message
                    : 'Não foi possível regenerar o QR Code.',
              });
            } finally {
              setRegenerating(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title="QR Code do Tatame"
          subtitle="Imprima o cartaz em PDF com a logo da academia"
        />

        {feedback ? <StatusBanner tone={feedback.tone} title={feedback.title} /> : null}

        {!hasPermission ? (
          <StatusBanner
            tone="warning"
            title="Acesso restrito"
            message="Apenas donos e professores podem visualizar o QR Code administrativo da academia."
          />
        ) : loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : qrInfo ? (
          <>
            <Card style={styles.qrCard}>
              <View
                style={[
                  styles.logoPreview,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderSubtle,
                  },
                ]}>
                {qrInfo.academyLogoUrl ? (
                  <Image
                    source={{ uri: qrInfo.academyLogoUrl }}
                    style={styles.logoImg}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={[styles.logoInitials, { color: colors.textPrimary }]}>
                    {getInitials(qrInfo.academyName)}
                  </Text>
                )}
              </View>

              <Text style={[styles.academyName, { color: colors.textPrimary }]}>
                {qrInfo.academyName}
              </Text>

              {!qrInfo.academyLogoUrl && qrInfo.canRegenerate ? (
                <Pressable
                  onPress={() => router.push('/academy-profile')}
                  style={[styles.logoLink, { backgroundColor: `${colors.brandPrimary}16` }]}>
                  <Ionicons name="image-outline" size={15} color={colors.brandPrimary} />
                  <Text style={[styles.logoLinkText, { color: colors.brandPrimary }]}>
                    Adicionar logo da academia para o cartaz
                  </Text>
                </Pressable>
              ) : null}

              <Text style={[styles.instructions, { color: colors.textSecondary }]}>
                Gere o cartaz em PDF com a logo e o QR Code prontos para imprimir e fixar na entrada
                do tatame.
              </Text>

              <View style={styles.qrWrap}>
                <QrCodeView value={qrInfo.qrPayload} size={230} />
              </View>

              <Text style={[styles.windowInfo, { color: colors.textMuted }]}>
                Janela de check-in: {qrInfo.checkinWindowBeforeMin} min antes até{' '}
                {qrInfo.checkinWindowAfterMin} min após a aula.
              </Text>

              <Button
                label="Imprimir / Salvar PDF"
                loading={printing}
                onPress={handlePrintPdf}
              />

              <View style={styles.actionRow}>
                <Button
                  label="Compartilhar PDF"
                  variant="secondary"
                  fullWidth={false}
                  loading={sharingPdf}
                  onPress={handleSharePdf}
                  style={styles.flexBtn}
                />
                <Button
                  label="Copiar código"
                  variant="ghost"
                  fullWidth={false}
                  onPress={handleCopy}
                />
              </View>
            </Card>

            {qrInfo.canRegenerate ? (
              <Card>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                  Segurança do QR Code
                </Text>
                <Text style={[styles.body, { color: colors.textSecondary }]}>
                  Caso suspeite de uso indevido fora da academia, você pode gerar um novo QR Code e
                  invalidar o antigo.
                </Text>
                <Button
                  label="Regenerar QR Code"
                  variant="danger"
                  loading={regenerating}
                  onPress={handleRegenerate}
                />
              </Card>
            ) : null}
          </>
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
  loadingWrap: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  qrCard: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  logoPreview: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  logoInitials: {
    fontSize: 22,
    fontWeight: '800',
  },
  academyName: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  logoLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  logoLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  instructions: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  qrWrap: {
    marginVertical: Spacing.xs,
  },
  windowInfo: {
    fontSize: 12,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    alignItems: 'center',
  },
  flexBtn: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
});
