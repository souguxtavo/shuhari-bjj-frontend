import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import { formatFileSize, formatMediaDuration } from '@/services/phase4-helpers';
import type { ClassMediaItem } from '@/types/api';

interface MediaViewerModalProps {
  item: ClassMediaItem | null;
  deleting?: boolean;
  onClose: () => void;
  onDelete?: (item: ClassMediaItem) => void;
  onOpenSession?: (sessionId: number) => void;
}

function VideoStage({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
    instance.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.videoPlayer}
      contentFit="contain"
      nativeControls
      fullscreenOptions={{ enable: true }}
    />
  );
}

export function MediaViewerModal({
  item,
  deleting = false,
  onClose,
  onDelete,
  onOpenSession,
}: MediaViewerModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!item) {
    return null;
  }

  const handleConfirmDelete = () => {
    if (!onDelete) {
      return;
    }
    Alert.alert(
      'Excluir mídia',
      'Deseja remover esta mídia permanentemente da aula?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => onDelete(item),
        },
      ],
    );
  };

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: Colors.dark.canvas,
            paddingTop: Math.max(insets.top, Spacing.md),
            paddingBottom: Math.max(insets.bottom, Spacing.md),
          },
        ]}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel="Fechar visualização"
            hitSlop={10}
            onPress={onClose}
            style={styles.iconBtn}>
            <Ionicons name="close" size={24} color={Colors.dark.textPrimary} />
          </Pressable>

          <View style={styles.topMeta}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {item.sessionTitle}
            </Text>
            <Text style={styles.topSub} numberOfLines={1}>
              {formatIsoDateToBr(item.sessionDate)} • {item.uploadedByName}
            </Text>
          </View>

          {item.canDelete && onDelete ? (
            <Pressable
              accessibilityLabel="Excluir mídia"
              hitSlop={10}
              disabled={deleting}
              onPress={handleConfirmDelete}
              style={styles.iconBtn}>
              <Ionicons
                name="trash-outline"
                size={21}
                color={deleting ? Colors.dark.textSecondary : colors.danger}
              />
            </Pressable>
          ) : (
            <View style={styles.iconSpacer} />
          )}
        </View>

        {/* Media content */}
        <View style={styles.stage}>
          {item.mediaType === 'VIDEO' ? (
            <VideoStage key={item.id} uri={item.url} />
          ) : (
            <Image
              source={{ uri: item.url }}
              style={styles.imageViewer}
              contentFit="contain"
              transition={150}
            />
          )}
        </View>

        {/* Bottom metadata & actions */}
        <View style={styles.footer}>
          {item.caption ? <Text style={styles.caption}>{item.caption}</Text> : null}
          <View style={styles.metaLine}>
            <View style={styles.metaPill}>
              <Ionicons
                name={item.mediaType === 'VIDEO' ? 'videocam-outline' : 'image-outline'}
                size={14}
                color={Colors.dark.textSecondary}
              />
              <Text style={styles.metaPillText}>
                {item.mediaType === 'VIDEO' ? 'Vídeo' : 'Foto'}
                {item.durationSeconds ? ` • ${formatMediaDuration(item.durationSeconds)}` : ''}
                {` • ${formatFileSize(item.fileSizeBytes)}`}
              </Text>
            </View>
          </View>

          {onOpenSession ? (
            <Button
              label="Abrir detalhe da aula"
              variant="secondary"
              onPress={() => {
                onClose();
                onOpenSession(item.classSessionId);
              }}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSpacer: {
    width: 40,
    height: 40,
  },
  topMeta: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  topSub: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageViewer: {
    width: '100%',
    height: '100%',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  footer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  caption: {
    color: '#F9FAFB',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  metaPillText: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '600',
  },
});
