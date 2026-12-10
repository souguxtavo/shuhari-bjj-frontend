import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MediaViewerModal } from '@/components/media-viewer-modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import {
  type MediaPickSource,
  type PreparedClassMedia,
  pickAndPrepareClassMedia,
} from '@/services/media-picker';
import { classMediaService } from '@/services/media-service';
import {
  MAX_CAPTION_LENGTH,
  formatFileSize,
  formatMediaDuration,
} from '@/services/phase4-helpers';
import { useSession } from '@/stores/session-context';
import type { ClassMediaItem, ClassMediaType } from '@/types/api';

interface ClassMediaSectionProps {
  academyId: number;
  sessionId: number;
  canPublish: boolean;
}

export function ClassMediaSection({ academyId, sessionId, canPublish }: ClassMediaSectionProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { withAuth } = useSession();

  const [items, setItems] = useState<ClassMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewerItem, setViewerItem] = useState<ClassMediaItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Upload sheet state
  const [uploadSheetVisible, setUploadSheetVisible] = useState(false);
  const [preparingMedia, setPreparingMedia] = useState(false);
  const [prepared, setPrepared] = useState<PreparedClassMedia | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const list = await withAuth((token) =>
        classMediaService.listBySession(token, academyId, sessionId),
      );
      setItems(list);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não foi possível carregar as mídias da aula.',
      );
    } finally {
      setLoading(false);
    }
  }, [academyId, sessionId, withAuth]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  const openUploadSheet = () => {
    setPrepared(null);
    setCaption('');
    setUploadError(null);
    setUploadSheetVisible(true);
  };

  const closeUploadSheet = () => {
    if (uploading || preparingMedia) {
      return;
    }
    setUploadSheetVisible(false);
  };

  const handleSelectMedia = async (kind: ClassMediaType, source: MediaPickSource) => {
    setPreparingMedia(true);
    setUploadError(null);
    try {
      const outcome = await pickAndPrepareClassMedia(kind, source);
      if (outcome.status === 'error') {
        setUploadError(outcome.errorMessage ?? 'Não foi possível preparar o arquivo.');
      } else if (outcome.status === 'picked' && outcome.media) {
        setPrepared(outcome.media);
      }
    } catch {
      setUploadError('Erro ao processar a mídia selecionada. Tente novamente.');
    } finally {
      setPreparingMedia(false);
    }
  };

  const handleUpload = async () => {
    if (!prepared || uploading) {
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const created = await withAuth((token) =>
        classMediaService.upload(token, academyId, sessionId, {
          file: prepared.file,
          thumbnail: prepared.thumbnail,
          caption: caption.trim() || null,
          durationSeconds: prepared.durationSeconds,
        }),
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setItems((prev) => [created, ...prev]);
      setUploadSheetVisible(false);
      setPrepared(null);
      setCaption('');
    } catch (error) {
      setUploadError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível publicar a mídia. Verifique sua conexão.',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMedia = async (item: ClassMediaItem) => {
    setDeleting(true);
    try {
      await withAuth((token) =>
        classMediaService.remove(token, academyId, sessionId, item.id),
      );
      await Haptics.selectionAsync().catch(() => {});
      setItems((prev) => prev.filter((m) => m.id !== item.id));
      setViewerItem(null);
    } catch (error) {
      Alert.alert(
        'Não foi possível excluir',
        error instanceof ApiError ? error.message : 'Tente novamente.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Card>
        <View style={styles.headerRow}>
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Fotos & Vídeos da Aula ({items.length})
            </Text>
            <Text style={[styles.sectionSub, { color: colors.textMuted }]}>
              Foto da equipe e vídeos da posição do dia
            </Text>
          </View>
          {canPublish ? (
            <Pressable
              onPress={openUploadSheet}
              style={[styles.publishChip, { backgroundColor: colors.brandPrimary }]}>
              <Ionicons name="add" size={16} color={Colors.dark.textPrimary} />
              <Text style={[styles.publishChipText, { color: Colors.dark.textPrimary }]}>
                Publicar
              </Text>
            </Pressable>
          ) : null}
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : errorMessage ? (
          <StatusBanner tone="danger" title="Erro ao carregar mídias" message={errorMessage} />
        ) : items.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: colors.surfaceElevated }]}>
            <Ionicons name="images-outline" size={26} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {canPublish
                ? 'Nenhuma mídia publicada nesta aula ainda. Toque em Publicar para enviar a foto da equipe ou vídeo da técnica.'
                : 'O professor ainda não publicou fotos ou vídeos para esta aula.'}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {items.map((item) => {
              const previewSource = item.mediaType === 'VIDEO' ? item.thumbnailUrl : item.url;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setViewerItem(item)}
                  style={[
                    styles.tile,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.borderSubtle,
                    },
                  ]}>
                  {previewSource ? (
                    <Image
                      source={{ uri: previewSource }}
                      style={styles.tileImage}
                      contentFit="cover"
                      transition={150}
                    />
                  ) : (
                    <View
                      style={[
                        styles.videoFallback,
                        { backgroundColor: Colors.dark.surfaceElevated },
                      ]}>
                      <Ionicons name="videocam" size={26} color={Colors.dark.textPrimary} />
                    </View>
                  )}

                  {item.mediaType === 'VIDEO' ? (
                    <>
                      <View style={styles.playOverlay}>
                        <Ionicons name="play" size={18} color="#FFFFFF" />
                      </View>
                      {item.durationSeconds ? (
                        <View style={styles.durationPill}>
                          <Text style={styles.durationText}>
                            {formatMediaDuration(item.durationSeconds)}
                          </Text>
                        </View>
                      ) : null}
                    </>
                  ) : null}

                  {item.caption ? (
                    <View style={styles.tileCaptionBar}>
                      <Text style={styles.tileCaptionText} numberOfLines={1}>
                        {item.caption}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {/* Fullscreen Viewer */}
      <MediaViewerModal
        item={viewerItem}
        deleting={deleting}
        onClose={() => setViewerItem(null)}
        onDelete={handleDeleteMedia}
      />

      {/* Upload Bottom Sheet */}
      <Modal
        visible={uploadSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={closeUploadSheet}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={closeUploadSheet} />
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
                  Publicar mídia da aula
                </Text>
                <Pressable onPress={closeUploadSheet} hitSlop={8}>
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </Pressable>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.sheetBody}>
                {uploadError ? (
                  <StatusBanner tone="danger" title="Atenção" message={uploadError} />
                ) : null}

                {preparingMedia ? (
                  <View style={[styles.preparingBox, { backgroundColor: colors.surfaceElevated }]}>
                    <ActivityIndicator color={colors.brandPrimary} />
                    <Text style={[styles.preparingText, { color: colors.textSecondary }]}>
                      Otimizando e comprimindo mídia...
                    </Text>
                  </View>
                ) : !prepared ? (
                  <View style={styles.pickOptions}>
                    <Text style={[styles.pickHint, { color: colors.textSecondary }]}>
                      Fotos são comprimidas automaticamente (até 1920px). Vídeos têm limite de 50 MB
                      e miniatura gerada no envio.
                    </Text>

                    <View style={styles.pickRow}>
                      <Pressable
                        onPress={() => handleSelectMedia('IMAGE', 'library')}
                        style={[
                          styles.pickCard,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.borderSubtle,
                          },
                        ]}>
                        <Ionicons name="image-outline" size={26} color={colors.brandPrimary} />
                        <Text style={[styles.pickTitle, { color: colors.textPrimary }]}>
                          Foto da galeria
                        </Text>
                        <Text style={[styles.pickSub, { color: colors.textMuted }]}>
                          Foto da equipe
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleSelectMedia('IMAGE', 'camera')}
                        style={[
                          styles.pickCard,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.borderSubtle,
                          },
                        ]}>
                        <Ionicons name="camera-outline" size={26} color={colors.brandPrimary} />
                        <Text style={[styles.pickTitle, { color: colors.textPrimary }]}>
                          Tirar foto
                        </Text>
                        <Text style={[styles.pickSub, { color: colors.textMuted }]}>
                          Câmera agora
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.pickRow}>
                      <Pressable
                        onPress={() => handleSelectMedia('VIDEO', 'library')}
                        style={[
                          styles.pickCard,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.borderSubtle,
                          },
                        ]}>
                        <Ionicons name="videocam-outline" size={26} color={colors.info} />
                        <Text style={[styles.pickTitle, { color: colors.textPrimary }]}>
                          Vídeo da galeria
                        </Text>
                        <Text style={[styles.pickSub, { color: colors.textMuted }]}>
                          Posição do dia
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleSelectMedia('VIDEO', 'camera')}
                        style={[
                          styles.pickCard,
                          {
                            backgroundColor: colors.surfaceElevated,
                            borderColor: colors.borderSubtle,
                          },
                        ]}>
                        <Ionicons name="film-outline" size={26} color={colors.info} />
                        <Text style={[styles.pickTitle, { color: colors.textPrimary }]}>
                          Gravar vídeo
                        </Text>
                        <Text style={[styles.pickSub, { color: colors.textMuted }]}>
                          Até 3 min
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.previewWrap}>
                    <View
                      style={[
                        styles.previewBox,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: colors.borderSubtle,
                        },
                      ]}>
                      {prepared.mediaType === 'IMAGE' || prepared.thumbnail ? (
                        <Image
                          source={{ uri: prepared.previewUri }}
                          style={styles.previewImage}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.previewVideoFallback,
                            { backgroundColor: Colors.dark.surfaceElevated },
                          ]}>
                          <Ionicons name="videocam" size={32} color={Colors.dark.textPrimary} />
                          <Text
                            style={[
                              styles.previewVideoText,
                              { color: Colors.dark.textPrimary },
                            ]}>
                            Vídeo pronto para envio
                          </Text>
                        </View>
                      )}
                      <View style={styles.previewBadge}>
                        <Text style={styles.previewBadgeText}>
                          {prepared.mediaType === 'VIDEO' ? 'Vídeo' : 'Foto comprimida'}
                          {prepared.durationSeconds
                            ? ` • ${formatMediaDuration(prepared.durationSeconds)}`
                            : ''}
                          {prepared.fileSizeBytes
                            ? ` • ${formatFileSize(prepared.fileSizeBytes)}`
                            : ''}
                        </Text>
                      </View>
                    </View>

                    {prepared.warning ? (
                      <StatusBanner tone="warning" title="Dica" message={prepared.warning} />
                    ) : null}

                    <TextField
                      label="Legenda (opcional)"
                      placeholder="Ex.: Foto da equipe ou passagem de guarda toreando"
                      value={caption}
                      onChangeText={setCaption}
                      maxLength={MAX_CAPTION_LENGTH}
                    />

                    <View style={styles.uploadActions}>
                      <Button
                        label="Trocar arquivo"
                        variant="secondary"
                        disabled={uploading}
                        onPress={() => {
                          setPrepared(null);
                          setUploadError(null);
                        }}
                        fullWidth={false}
                        style={styles.flexBtn}
                      />
                      <Button
                        label={uploading ? 'Enviando...' : 'Publicar na aula'}
                        loading={uploading}
                        onPress={handleUpload}
                        fullWidth={false}
                        style={styles.flexBtn}
                      />
                    </View>
                  </View>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerTitleWrap: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSub: {
    fontSize: 12,
  },
  publishChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  publishChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  centerBox: {
    paddingVertical: Spacing.lg,
    alignItems: 'center',
  },
  emptyBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  tile: {
    width: '31.5%',
    aspectRatio: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  videoFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 34,
    height: 34,
    marginTop: -17,
    marginLeft: -17,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(0,0,0,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  durationPill: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  tileCaptionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  tileCaptionText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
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
    padding: Spacing.md,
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
  preparingBox: {
    borderRadius: Radius.md,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  preparingText: {
    fontSize: 14,
    fontWeight: '600',
  },
  pickOptions: {
    gap: Spacing.sm,
  },
  pickHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  pickRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  pickCard: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  pickTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  pickSub: {
    fontSize: 12,
  },
  previewWrap: {
    gap: Spacing.md,
  },
  previewBox: {
    width: '100%',
    height: 200,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewVideoFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  previewVideoText: {
    color: '#F9FAFB',
    fontSize: 13,
    fontWeight: '600',
  },
  previewBadge: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(0,0,0,0.72)',
  },
  previewBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  uploadActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
