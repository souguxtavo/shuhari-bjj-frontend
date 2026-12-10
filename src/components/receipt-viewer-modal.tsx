import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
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

import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';
import { invoiceService } from '@/services/finance-service';
import { formatIsoDateToBr } from '@/services/phase1-helpers';
import {
  formatCurrencyCents,
  formatReferenceMonthLabel,
  isPdfUrl,
} from '@/services/phase5-helpers';
import { useSession } from '@/stores/session-context';
import type { InvoiceSummary } from '@/types/api';

interface ReceiptViewerModalProps {
  invoice: InvoiceSummary | null;
  canReject?: boolean;
  onClose: () => void;
  onRejected?: (updated: InvoiceSummary) => void;
}

export function ReceiptViewerModal({
  invoice,
  canReject = false,
  onClose,
  onRejected,
}: ReceiptViewerModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { withAuth } = useSession();

  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!invoice) {
    return null;
  }

  const handleClose = () => {
    if (submitting) {
      return;
    }
    setRejectMode(false);
    setReason('');
    setErrorMessage(null);
    onClose();
  };

  const handleOpenExternal = async () => {
    if (!invoice.receiptUrl) {
      return;
    }
    await WebBrowser.openBrowserAsync(invoice.receiptUrl).catch(() => {});
  };

  const handleConfirmReject = async () => {
    if (!reason.trim()) {
      setErrorMessage('Informe o motivo da rejeição para avisar o aluno/responsável.');
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const updated = await withAuth((token) =>
        invoiceService.rejectReceipt(token, invoice.academyId, invoice.id, reason.trim()),
      );
      setRejectMode(false);
      setReason('');
      onRejected?.(updated);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não foi possível rejeitar o comprovante.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pdfReceipt = isPdfUrl(invoice.receiptUrl);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardWrap}>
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
                <Text style={[styles.title, { color: colors.textPrimary }]}>
                  Comprovante de Pagamento
                </Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                  {invoice.studentName} • {formatReferenceMonthLabel(invoice.referenceMonth)} •{' '}
                  {formatCurrencyCents(invoice.amountCents)}
                </Text>
              </View>
              <Pressable onPress={handleClose} hitSlop={8}>
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
              {errorMessage ? (
                <StatusBanner tone="danger" title="Atenção" message={errorMessage} />
              ) : null}

              <View style={[styles.metaCard, { backgroundColor: colors.surfaceElevated }]}>
                <Text style={[styles.metaLine, { color: colors.textPrimary }]}>
                  Plano: {invoice.planName}
                </Text>
                <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                  Vencimento: {formatIsoDateToBr(invoice.dueDate)}
                </Text>
                {invoice.receiptUploadedByName ? (
                  <Text style={[styles.metaLine, { color: colors.textMuted }]}>
                    Enviado por: {invoice.receiptUploadedByName}
                  </Text>
                ) : null}
              </View>

              {invoice.receiptUrl ? (
                pdfReceipt ? (
                  <View
                    style={[
                      styles.pdfBox,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}>
                    <Ionicons name="document-text" size={40} color={colors.info} />
                    <Text style={[styles.pdfTitle, { color: colors.textPrimary }]}>
                      Comprovante em PDF
                    </Text>
                    <Button
                      label="Abrir comprovante PDF"
                      variant="secondary"
                      onPress={handleOpenExternal}
                    />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.imageBox,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.borderSubtle,
                      },
                    ]}>
                    <Image
                      source={{ uri: invoice.receiptUrl }}
                      style={styles.receiptImage}
                      contentFit="contain"
                      transition={150}
                    />
                  </View>
                )
              ) : (
                <StatusBanner
                  tone="info"
                  title="Sem anexo"
                  message="Esta mensalidade consta como paga sem arquivo de comprovante (ex.: plano bolsista/gratuito)."
                />
              )}

              {canReject && invoice.status === 'PAID' ? (
                rejectMode ? (
                  <View style={[styles.rejectBox, { borderColor: colors.danger }]}>
                    <Text style={[styles.rejectTitle, { color: colors.danger }]}>
                      Rejeitar comprovante e reverter status
                    </Text>
                    <TextField
                      label="Motivo para o aluno/responsável"
                      placeholder="Ex.: Valor divergente ou imagem ilegível"
                      value={reason}
                      onChangeText={setReason}
                      maxLength={255}
                    />
                    <View style={styles.rejectActions}>
                      <Button
                        label="Cancelar"
                        variant="ghost"
                        fullWidth={false}
                        disabled={submitting}
                        onPress={() => {
                          setRejectMode(false);
                          setErrorMessage(null);
                        }}
                      />
                      <Button
                        label="Confirmar rejeição"
                        loading={submitting}
                        fullWidth={false}
                        onPress={handleConfirmReject}
                        style={styles.flexBtn}
                      />
                    </View>
                  </View>
                ) : (
                  <Button
                    label="Rejeitar comprovante (reverter para pendente)"
                    variant="secondary"
                    onPress={() => setRejectMode(true)}
                  />
                )
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
  keyboardWrap: {
    width: '100%',
    maxHeight: '90%',
  },
  sheet: {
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
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
  },
  body: {
    gap: Spacing.md,
  },
  metaCard: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 3,
  },
  metaLine: {
    fontSize: 13,
    fontWeight: '500',
  },
  imageBox: {
    width: '100%',
    height: 320,
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  receiptImage: {
    width: '100%',
    height: '100%',
  },
  pdfBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  pdfTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rejectBox: {
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  rejectTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rejectActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  flexBtn: {
    flex: 1,
  },
});
