import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BeltPicker } from '@/components/ui/belt-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService } from '@/services/api';
import { inviteService } from '@/services/auth-service';
import {
  calculateAgeYears,
  extractInviteCode,
  formatRoleLabel,
  parseBirthDateToIso,
  resolveBeltCategoryByAge,
} from '@/services/phase1-helpers';
import { useSession } from '@/stores/session-context';
import type { BeltDefinition, InvitePreviewResponse } from '@/types/api';

export default function JoinInviteScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ code?: string }>();
  const { isAuthenticated, user, registerWithInvite, joinAcademyWithInvite } = useSession();

  const [codeInput, setCodeInput] = useState(params.code ? extractInviteCode(params.code) : '');
  const [preview, setPreview] = useState<InvitePreviewResponse | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');

  const [allBelts, setAllBelts] = useState<BeltDefinition[]>([]);
  const [selectedBeltId, setSelectedBeltId] = useState<number | null>(null);
  const [stripes, setStripes] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    beltService
      .list()
      .then((list) => setAllBelts(list))
      .catch(() => {
        // Sem bloqueio imediato
      });
  }, []);

  const validateCode = useCallback(async (rawCode: string) => {
    const normalized = extractInviteCode(rawCode);
    if (!normalized) {
      setErrorMessage('Digite ou cole o código de convite recebido.');
      return;
    }

    setErrorMessage(null);
    setCheckingCode(true);
    try {
      const result = await inviteService.preview(normalized);
      setCodeInput(result.code);
      setPreview(result);
      if (!result.usable) {
        setErrorMessage('Este convite expirou, foi revogado ou atingiu o limite de usos.');
      }
    } catch (error) {
      setPreview(null);
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Código de convite não encontrado.';
      setErrorMessage(msg);
    } finally {
      setCheckingCode(false);
    }
  }, []);

  useEffect(() => {
    if (params.code) {
      const normalized = extractInviteCode(params.code);
      setCodeInput(normalized);
      validateCode(normalized);
    }
  }, [params.code, validateCode]);

  const effectiveBirthDate = isAuthenticated ? user?.birthDate ?? '' : birthDate;
  const computedAge = useMemo(
    () => (effectiveBirthDate ? calculateAgeYears(effectiveBirthDate) : null),
    [effectiveBirthDate],
  );
  const beltCategory = computedAge !== null ? resolveBeltCategoryByAge(computedAge) : 'ADULT';

  const filteredBelts = useMemo(
    () => allBelts.filter((b) => b.category === beltCategory),
    [allBelts, beltCategory],
  );

  useEffect(() => {
    if (filteredBelts.length > 0 && !filteredBelts.some((b) => b.id === selectedBeltId)) {
      setSelectedBeltId(filteredBelts[0].id);
      setStripes(0);
    }
  }, [filteredBelts, selectedBeltId]);

  const needsBeltSelection =
    preview?.targetRole === 'STUDENT' || preview?.targetRole === 'INSTRUCTOR';
  const isMinorStudentBlocked =
    preview?.targetRole === 'STUDENT' && computedAge !== null && computedAge < 16;

  const handleSubmit = async () => {
    if (!preview || !preview.usable) {
      setErrorMessage('Valide um código de convite ativo antes de continuar.');
      return;
    }
    setErrorMessage(null);

    if (isAuthenticated) {
      setSubmitting(true);
      try {
        await joinAcademyWithInvite({
          inviteCode: preview.code,
          initialBeltId: needsBeltSelection ? selectedBeltId : null,
          initialStripes: needsBeltSelection ? stripes : null,
        });
        router.replace('/(tabs)');
      } catch (error) {
        setErrorMessage(
          error instanceof ApiError ? error.message : 'Não foi possível entrar nesta academia.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const isoBirthDate = parseBirthDateToIso(birthDate);
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setErrorMessage('Preencha nome, e-mail e celular.');
      return;
    }
    if (!isoBirthDate) {
      setErrorMessage('Informe uma data de nascimento válida no formato DD/MM/AAAA.');
      return;
    }
    if (isMinorStudentBlocked) {
      setErrorMessage(
        'Alunos menores de 16 anos devem ser cadastrados por um Responsável Legal usando um convite de Responsável.',
      );
      return;
    }
    if (password.length < 6) {
      setErrorMessage('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithInvite({
        inviteCode: preview.code,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        birthDate: isoBirthDate,
        password,
        initialBeltId: needsBeltSelection ? selectedBeltId : null,
        initialStripes: needsBeltSelection ? stripes : null,
      });
      router.replace('/(tabs)');
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não foi possível concluir seu cadastro.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <Button
              label="Voltar"
              variant="ghost"
              fullWidth={false}
              onPress={() => router.back()}
            />
          </View>

          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Entrar com convite
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Cole o código ou link enviado pelo dono ou professor da sua academia.
            </Text>
          </View>

          {errorMessage ? (
            <StatusBanner tone="danger" title="Atenção" message={errorMessage} />
          ) : null}

          <Card>
            <TextField
              label="Código ou link do convite"
              placeholder="SHU-XXXXXX"
              value={codeInput}
              onChangeText={(text) => setCodeInput(text)}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <Button
              label="Validar convite"
              variant={preview?.usable ? 'secondary' : 'primary'}
              loading={checkingCode}
              onPress={() => validateCode(codeInput)}
            />
          </Card>

          {preview ? (
            <Card>
              <StatusBanner
                tone={preview.usable ? 'success' : 'warning'}
                title={preview.academyName}
                message={`Convite para ${formatRoleLabel(preview.targetRole)} • enviado por ${preview.inviterName}`}
              />

              {preview.usable ? (
                isAuthenticated ? (
                  <>
                    <Text style={[styles.body, { color: colors.textSecondary }]}>
                      Você já está conectado como {user?.fullName}. Confirme abaixo para adicionar
                      o vínculo com {preview.academyName} à sua conta.
                    </Text>
                    {needsBeltSelection && filteredBelts.length > 0 ? (
                      <BeltPicker
                        label="Faixa nesta academia"
                        helperText="Seu professor poderá validar ou ajustar sua faixa depois."
                        belts={filteredBelts}
                        selectedBeltId={selectedBeltId}
                        stripes={stripes}
                        onSelectBelt={setSelectedBeltId}
                        onSelectStripes={setStripes}
                      />
                    ) : null}
                    <Button
                      label={`Entrar em ${preview.academyName}`}
                      loading={submitting}
                      onPress={handleSubmit}
                    />
                  </>
                ) : (
                  <>
                    <TextField
                      label="Nome completo"
                      placeholder="Seu nome"
                      value={fullName}
                      onChangeText={setFullName}
                    />
                    <TextField
                      label="E-mail"
                      placeholder="voce@email.com"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TextField
                      label="Celular / WhatsApp"
                      placeholder="(11) 99999-9999"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                    />
                    <TextField
                      label="Data de nascimento"
                      placeholder="DD/MM/AAAA"
                      value={birthDate}
                      onChangeText={setBirthDate}
                      keyboardType="numbers-and-punctuation"
                      helperText="Usada para definir automaticamente a categoria Infantil (< 16) ou Adulto (16+)."
                    />

                    {isMinorStudentBlocked ? (
                      <StatusBanner
                        tone="warning"
                        title="Cadastro com Responsável Legal"
                        message="Menores de 16 anos precisam ser cadastrados pela conta de um Responsável Legal. Peça ao professor um convite de Responsável."
                      />
                    ) : null}

                    <TextField
                      label="Senha"
                      placeholder="Mínimo 6 caracteres"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry
                    />

                    {needsBeltSelection && !isMinorStudentBlocked && filteredBelts.length > 0 ? (
                      <BeltPicker
                        label="Sua faixa e grau atuais"
                        helperText="Seu professor poderá validar ou ajustar depois no app."
                        belts={filteredBelts}
                        selectedBeltId={selectedBeltId}
                        stripes={stripes}
                        onSelectBelt={setSelectedBeltId}
                        onSelectStripes={setStripes}
                      />
                    ) : null}

                    <Button
                      label="Concluir cadastro"
                      loading={submitting}
                      disabled={isMinorStudentBlocked}
                      onPress={handleSubmit}
                    />
                  </>
                )
              ) : null}
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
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
    fontSize: 15,
    lineHeight: 22,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
});
