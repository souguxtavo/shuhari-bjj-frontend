import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { KeyboardScreen } from '@/components/ui/keyboard-screen';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { academySettingsService } from '@/services/class-service';
import { maskDocument, maskPhone } from '@/services/masks';
import { getInitials } from '@/services/phase2-helpers';
import { useSession } from '@/stores/session-context';
import type { AcademyDetail } from '@/types/api';

export default function AcademyProfileScreen() {
  const { colors } = useTheme();
  const { activeAcademyId, withAuth, refreshProfile } = useSession();

  const [academy, setAcademy] = useState<AcademyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [windowBefore, setWindowBefore] = useState('15');
  const [windowAfter, setWindowAfter] = useState('15');

  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger' | 'info';
    title: string;
    message?: string;
  } | null>(null);

  const loadAcademy = useCallback(async () => {
    if (!activeAcademyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const detail = await withAuth((token) =>
        academySettingsService.get(token, activeAcademyId),
      );
      setAcademy(detail);
      setName(detail.name);
      setPhone(maskPhone(detail.phone));
      setWindowBefore(String(detail.checkinWindowBeforeMin));
      setWindowAfter(String(detail.checkinWindowAfterMin));
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: error instanceof ApiError ? error.message : 'Erro ao carregar dados da academia.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeAcademyId, withAuth]);

  useEffect(() => {
    loadAcademy();
  }, [loadAcademy]);

  const handlePickLogo = async () => {
    if (!activeAcademyId || !academy?.canEdit || uploadingLogo) {
      return;
    }
    setFeedback(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFeedback({
        tone: 'danger',
        title: 'Permissão necessária',
        message: 'Permita o acesso à galeria para escolher a logo da academia.',
      });
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });

    if (picked.canceled || !picked.assets[0]) {
      return;
    }

    setUploadingLogo(true);
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        picked.assets[0].uri,
        [{ resize: { width: 512 } }],
        { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG },
      );

      const updated = await withAuth((token) =>
        academySettingsService.uploadLogo(token, activeAcademyId, {
          uri: manipulated.uri,
          name: 'academy-logo.jpg',
          type: 'image/jpeg',
        }),
      );
      setAcademy(updated);
      setFeedback({
        tone: 'success',
        title: 'Logo da academia atualizada!',
        message: 'Ela já aparece no cartaz de QR Code para impressão.',
      });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Erro ao enviar logo',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async () => {
    if (!activeAcademyId || !academy?.canEdit) {
      return;
    }
    setFeedback(null);

    if (!name.trim()) {
      setFeedback({ tone: 'danger', title: 'Informe o nome da academia.' });
      return;
    }
    const beforeNum = Number(windowBefore.trim());
    const afterNum = Number(windowAfter.trim());
    if (
      !Number.isInteger(beforeNum) ||
      beforeNum < 0 ||
      beforeNum > 60 ||
      !Number.isInteger(afterNum) ||
      afterNum < 0 ||
      afterNum > 60
    ) {
      setFeedback({
        tone: 'danger',
        title: 'Janela de check-in inválida',
        message: 'Informe valores entre 0 e 60 minutos.',
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await withAuth((token) =>
        academySettingsService.update(token, activeAcademyId, {
          name: name.trim(),
          phone: phone.trim(),
          checkinWindowBeforeMin: beforeNum,
          checkinWindowAfterMin: afterNum,
        }),
      );
      setAcademy(updated);
      await refreshProfile();
      setFeedback({ tone: 'success', title: 'Perfil da academia atualizado!' });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        title: 'Não foi possível salvar',
        message: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardScreen>
      <ScreenHeader
        title="Perfil da Academia"
        subtitle="Logo, dados de contato e janela de check-in"
      />

      {feedback ? (
        <StatusBanner tone={feedback.tone} title={feedback.title} message={feedback.message} />
      ) : null}

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.brandPrimary} />
        </View>
      ) : !academy ? (
        <StatusBanner tone="danger" title="Academia não encontrada." />
      ) : (
        <>
          <Card style={styles.logoCard}>
            <Pressable
              accessibilityLabel="Alterar logo da academia"
              disabled={!academy.canEdit || uploadingLogo}
              onPress={handlePickLogo}
              style={styles.logoPressable}>
              <View
                style={[
                  styles.logoBox,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderSubtle,
                  },
                ]}>
                {academy.logoUrl ? (
                  <Image
                    source={{ uri: academy.logoUrl }}
                    style={styles.logoImg}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={[styles.logoInitials, { color: colors.textPrimary }]}>
                    {getInitials(academy.name)}
                  </Text>
                )}
                {uploadingLogo ? (
                  <View style={styles.logoOverlay}>
                    <ActivityIndicator color="#FFFFFF" />
                  </View>
                ) : null}
              </View>

              {academy.canEdit ? (
                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: colors.brandPrimary,
                      borderColor: colors.surface,
                    },
                  ]}>
                  <Ionicons name="camera" size={16} color="#FFFFFF" />
                </View>
              ) : null}
            </Pressable>

            <Text style={[styles.academyName, { color: colors.textPrimary }]}>{academy.name}</Text>
            <Text style={[styles.docText, { color: colors.textSecondary }]}>
              {academy.documentType}: {maskDocument(academy.documentNumber, academy.documentType)}
            </Text>
            {academy.canEdit ? (
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Toque na logo acima para enviar ou trocar o escudo da academia (usado no PDF do QR
                Code).
              </Text>
            ) : null}
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Informações e check-in
            </Text>

            <TextField
              label="Nome da academia"
              value={name}
              onChangeText={setName}
              editable={academy.canEdit}
              maxLength={150}
            />

            <TextField
              label="Telefone / WhatsApp"
              value={phone}
              onChangeText={(txt) => setPhone(maskPhone(txt))}
              editable={academy.canEdit}
              keyboardType="phone-pad"
              maxLength={15}
            />

            <View style={styles.windowRow}>
              <View style={styles.windowCol}>
                <TextField
                  label="Abre antes (min)"
                  value={windowBefore}
                  onChangeText={(txt) => setWindowBefore(txt.replace(/\D/g, '').slice(0, 2))}
                  editable={academy.canEdit}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.windowCol}>
                <TextField
                  label="Fecha após (min)"
                  value={windowAfter}
                  onChangeText={(txt) => setWindowAfter(txt.replace(/\D/g, '').slice(0, 2))}
                  editable={academy.canEdit}
                  keyboardType="number-pad"
                />
              </View>
            </View>

            {academy.canEdit ? (
              <Button label="Salvar dados da academia" loading={saving} onPress={handleSave} />
            ) : (
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Apenas o dono da academia pode editar estas informações.
              </Text>
            )}
          </Card>
        </>
      )}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  logoCard: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  logoPressable: {
    position: 'relative',
    marginBottom: Spacing.xs,
  },
  logoBox: {
    width: 104,
    height: 104,
    borderRadius: Radius.lg,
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
    fontSize: 32,
    fontWeight: '800',
  },
  logoOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  academyName: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  docText: {
    fontSize: 13,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  windowRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  windowCol: {
    flex: 1,
  },
});
