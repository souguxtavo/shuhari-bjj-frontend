import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MediaViewerModal } from '@/components/media-viewer-modal';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { classMediaService } from '@/services/media-service';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import { formatFileSize, formatMediaDuration } from '@/services/phase4-helpers';
import { useSession } from '@/stores/session-context';
import type { ClassMediaItem, ClassMediaType } from '@/types/api';

type MediaFilter = 'ALL' | ClassMediaType;

const FILTER_OPTIONS: { value: MediaFilter; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 'VIDEO', label: 'Vídeos (Posições)' },
  { value: 'IMAGE', label: 'Fotos' },
];

export default function AcademyMediaFeedScreen() {
  const { colors } = useTheme();
  const { activeAcademyId, activeMembership, withAuth } = useSession();

  const [filter, setFilter] = useState<MediaFilter>('ALL');
  const [items, setItems] = useState<ClassMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewerItem, setViewerItem] = useState<ClassMediaItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFeed = useCallback(
    async (isRefresh = false) => {
      if (!activeAcademyId) {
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
          classMediaService.listFeed(token, activeAcademyId, {
            type: filter === 'ALL' ? undefined : filter,
            limit: 60,
          }),
        );
        setItems(list);
      } catch (error) {
        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar as mídias da academia.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeAcademyId, filter, withAuth],
  );

  useFocusEffect(
    useCallback(() => {
      loadFeed(false);
    }, [loadFeed]),
  );

  const handleDelete = async (item: ClassMediaItem) => {
    if (!activeAcademyId) {
      return;
    }
    setDeleting(true);
    try {
      await withAuth((token) =>
        classMediaService.remove(token, activeAcademyId, item.classSessionId, item.id),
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
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadFeed(true)}
            tintColor={colors.brandPrimary}
          />
        }>
        <ScreenHeader
          title="Posições & Fotos"
          subtitle={activeMembership?.academyName ?? 'Biblioteca de mídias das aulas'}
        />

        <View style={styles.filterRow}>
          {FILTER_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              selected={filter === opt.value}
              onPress={() => setFilter(opt.value)}
            />
          ))}
        </View>

        {errorMessage ? (
          <StatusBanner tone="danger" title="Erro ao carregar mídias" message={errorMessage} />
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : items.length === 0 ? (
          <Card>
            <View style={styles.emptyBox}>
              <Ionicons name="film-outline" size={32} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                Nenhuma mídia encontrada
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Quando os professores publicarem fotos da equipe ou vídeos da posição do dia dentro
                de uma aula, eles aparecerão aqui para consulta rápida.
              </Text>
            </View>
          </Card>
        ) : (
          <View style={styles.list}>
            {items.map((item) => {
              const previewSource = item.mediaType === 'VIDEO' ? item.thumbnailUrl : item.url;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setViewerItem(item)}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.borderSubtle,
                    },
                  ]}>
                  <View
                    style={[
                      styles.mediaBox,
                      { backgroundColor: Colors.dark.surfaceElevated },
                    ]}>
                    {previewSource ? (
                      <Image
                        source={{ uri: previewSource }}
                        style={styles.mediaImage}
                        contentFit="cover"
                        transition={150}
                      />
                    ) : (
                      <View style={styles.videoFallback}>
                        <Ionicons name="videocam" size={36} color={Colors.dark.textPrimary} />
                      </View>
                    )}

                    {item.mediaType === 'VIDEO' ? (
                      <>
                        <View style={styles.playOverlay}>
                          <Ionicons name="play" size={24} color="#FFFFFF" />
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
                  </View>

                  <View style={styles.cardBody}>
                    <View style={styles.cardHeaderRow}>
                      <Text
                        style={[styles.sessionTitle, { color: colors.textPrimary }]}
                        numberOfLines={1}>
                        {item.sessionTitle}
                      </Text>
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatIsoDateToBr(item.sessionDate)}
                      </Text>
                    </View>

                    {item.caption ? (
                      <Text
                        style={[styles.caption, { color: colors.textSecondary }]}
                        numberOfLines={2}>
                        {item.caption}
                      </Text>
                    ) : null}

                    <View style={styles.cardFooter}>
                      <Text style={[styles.metaText, { color: colors.textMuted }]}>
                        {item.uploadedByName} • {formatFileSize(item.fileSizeBytes)}
                      </Text>
                      <Pressable
                        hitSlop={8}
                        onPress={() =>
                          router.push({
                            pathname: '/class/[id]',
                            params: { id: String(item.classSessionId) },
                          })
                        }>
                        <Text style={[styles.sessionLink, { color: colors.brandPrimary }]}>
                          Ver aula
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <MediaViewerModal
        item={viewerItem}
        deleting={deleting}
        onClose={() => setViewerItem(null)}
        onDelete={handleDelete}
        onOpenSession={(sessionId) =>
          router.push({ pathname: '/class/[id]', params: { id: String(sessionId) } })
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  centerBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  list: {
    gap: Spacing.md,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mediaBox: {
    width: '100%',
    height: 196,
    position: 'relative',
  },
  mediaImage: {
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
    width: 48,
    height: 48,
    marginTop: -24,
    marginLeft: -24,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(0,0,0,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  durationPill: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(0,0,0,0.74)',
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cardBody: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sessionTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
  },
  caption: {
    fontSize: 13,
    lineHeight: 19,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
  },
  sessionLink: {
    fontSize: 13,
    fontWeight: '700',
  },
});
