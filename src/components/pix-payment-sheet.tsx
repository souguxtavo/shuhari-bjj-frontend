import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { QrCodeView } from '@/components/ui/qr-code-view';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { invoiceService } from '@/services/finance-service';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import {
  formatCurrencyCents,
  formatPixKeyTypeLabel,
  formatReferenceMonthLabel,
} from '@/services/phase5-helpers';
import { type ReceiptSource, pickAndPrepareReceipt } from '@/services/receipt-picker';
import { useSession } from '@/stores/session-context';
import type { InvoiceSummary } from '@/types/api';

interface PixPaymentSheetProps {
  invoice: InvoiceSummary | null;
  onClose: () => void;
  onPaid: (updated: InvoiceSummary) => void;
}

export function PixPaymentSheet({ invoice, onClose, onPaid }: PixPaymentSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { withAuth } = useSession();

  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!invoice) {
    return null;
  }

  const handleClose = () => {
    if (uploading) {
      return;
    }
    setCopied(false);
    setErrorMessage(null);
    onClose();
  };

  const handleCopyPix = async () => {
    const codeToCopy = invoice.pixPayload ?? invoice.pixKey;
    if (!codeToCopy) {
      return;
    }
    await Clipboard.setStringAsync(codeToCopy);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);
  };

  const handleAttachReceipt = async (source: ReceiptSource) => {
    if (uploading) {
      return;
    }
    setErrorMessage(null);
    try {
      const outcome = await pickAndPrepareReceipt(source);
      if (outcome.status === 'cancelled') {
        return;
      }
      if (outcome.status === 'error' || !outcome.file) {
        setErrorMessage(outcome.errorMessage ?? 'Não foi possível ler o comprovante.');
        return;
      }

      const fileToSend = outcome.file;
      setUploading(true);
      const updated = await withAuth((token) =>
        invoiceService.uploadReceipt(token, invoice.academyId, invoice.id, {
          uri: fileToSend.uri,
          name: fileToSend.name,
          type: fileToSend.type,
        }),
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCopied(false);
      onPaid(updated);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível enviar o comprovante. Tente novamente.',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderSubtle,
              paddingBottom: Math.max(insets.bottom, Spacing.lg),
            },
          ]}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Pagar com Pix</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {invoice.planName} • {formatReferenceMonthLabel(invoice.referenceMonth)}
              </Text>
            </View>
            <Pressable onPress={handleClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Valor e vencimento */}
            <View style={[styles.amountBox, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>
                Valor da mensalidade
              </Text>
              <Text style={[styles.amountValue, { color: colors.textPrimary }]}>
                {formatCurrencyCents(invoice.amountCents)}
              </Text>
              <Text style={[styles.dueMeta, { color: colors.textMuted }]}>
                Vencimento: {formatIsoDateToBr(invoice.dueDate)} • {invoice.studentName}
              </Text>
            </View>

            {errorMessage ? (
              <StatusBanner tone="danger" title="Não foi possível enviar" message={errorMessage} />
            ) : null}

            {copied ? (
              <StatusBanner
                tone="success"
                title="Código Pix copiado!"
                message="Abra o app do seu banco para pagar e depois anexe o comprovante abaixo."
              />
            ) : null}

            {invoice.pixPayload ? (
              <>
                <QrCodeView value={invoice.pixPayload} size={196} />

                {invoice.pixKey ? (
                  <View style={styles.pixMeta}>
                    <Text style={[styles.pixMetaLine, { color: colors.textSecondary }]}>
                      Recebedor: {invoice.pixMerchantName ?? 'Academia'}
                    </Text>
                    <Text style={[styles.pixMetaLine, { color: colors.textMuted }]}>
                      Chave ({formatPixKeyTypeLabel(invoice.pixKeyType)}): {invoice.pixKey}
                    </Text>
                  </View>
                ) : null}

                <Button
                  label={copied ? 'Pix Copia e Cola copiado!' : 'Copiar Pix Copia e Cola'}
                  onPress={handleCopyPix}
                />
              </>
            ) : (
              <StatusBanner
                tone="warning"
                title="Chave Pix ainda não configurada"
                message="Peça ao dono da academia para cadastrar a chave Pix em Gestão > Financeiro. Você ainda pode anexar um comprovante se já realizou o pagamento."
              />
            )}

            {/* Anexar comprovante -> baixa imediata */}
            <View style={[styles.receiptSection, { borderColor: colors.borderSubtle }]}>
              <Text style={[styles.receiptTitle, { color: colors.textPrimary }]}>
                Já pagou? Anexe o comprovante
              </Text>
              <Text style={[styles.receiptHint, { color: colors.textSecondary }]}>
                Assim que o comprovante for enviado, sua mensalidade já consta como paga
                imediatamente.
              </Text>

              {uploading ? (
                <View style={[styles.uploadingBox, { backgroundColor: colors.surfaceElevated }]}>
                  <ActivityIndicator color={colors.brandPrimary} />
                  <Text style={[styles.uploadingText, { color: colors.textPrimary }]}>
                    Enviando comprovante...
                  </Text>
                </View>
              ) : (
                <View style={styles.attachRow}>
                  <Pressable
                    onPress={() => handleAttachReceipt('library')}
                    style={[
                      styles.attachCard,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}>
                    <Ionicons name="image-outline" size={22} color={colors.brandPrimary} />
                    <Text style={[styles.attachLabel, { color: colors.textPrimary }]}>Galeria</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleAttachReceipt('camera')}
                    style={[
                      styles.attachCard,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}>
                    <Ionicons name="camera-outline" size={22} color={colors.brandPrimary} />
                    <Text style={[styles.attachLabel, { color: colors.textPrimary }]}>Câmera</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleAttachReceipt('pdf')}
                    style={[
                      styles.attachCard,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}>
                    <Ionicons name="document-text-outline" size={22} color={colors.info} />
                    <Text style={[styles.attachLabel, { color: colors.textPrimary }]}>PDF</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
  },
  body: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  amountBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  amountLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  amountValue: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  dueMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  pixMeta: {
    alignItems: 'center',
    gap: 2,
  },
  pixMetaLine: {
    fontSize: 12,
    textAlign: 'center',
  },
  receiptSection: {
    borderTopWidth: 1,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  receiptTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  receiptHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  uploadingBox: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  uploadingText: {
    fontSize: 14,
    fontWeight: '600',
  },
  attachRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  attachCard: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  attachLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
});
