import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BeltPicker } from '@/components/ui/belt-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService } from '@/services/api';
import { parseBirthDateToIso } from '@/services/phase1-helpers';
import { useSession } from '@/stores/session-context';
import type { BeltDefinition, DocumentType } from '@/types/api';

export default function RegisterOwnerScreen() {
  const { colors } = useTheme();
  const { registerOwner } = useSession();

  const [academyName, setAcademyName] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('CNPJ');
  const [documentNumber, setDocumentNumber] = useState('');
  const [academyPhone, setAcademyPhone] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');
  const [isInstructor, setIsInstructor] = useState(true);

  const [adultBelts, setAdultBelts] = useState<BeltDefinition[]>([]);
  const [selectedBeltId, setSelectedBeltId] = useState<number | null>(null);
  const [stripes, setStripes] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    beltService
      .list('ADULT')
      .then((list) => {
        setAdultBelts(list);
        const blackBelt = list.find((b) => b.baseColor === 'BLACK') ?? list[0];
        if (blackBelt) {
          setSelectedBeltId(blackBelt.id);
        }
      })
      .catch(() => {
        // Catálogo pode ser carregado novamente ao tentar enviar
      });
  }, []);

  const handleSubmit = async () => {
    setErrorMessage(null);
    const isoBirthDate = parseBirthDateToIso(birthDate);

    if (!academyName.trim() || !documentNumber.trim() || !academyPhone.trim()) {
      setErrorMessage('Preencha o nome, documento (CPF/CNPJ) e celular da academia.');
      return;
    }
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setErrorMessage('Preencha seus dados pessoais de acesso.');
      return;
    }
    if (!isoBirthDate) {
      setErrorMessage('Informe uma data de nascimento válida no formato DD/MM/AAAA.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      await registerOwner({
        academyName: academyName.trim(),
        documentType,
        documentNumber: documentNumber.trim(),
        academyPhone: academyPhone.trim(),
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        birthDate: isoBirthDate,
        password,
        isInstructor,
        initialBeltId: isInstructor ? selectedBeltId : null,
        initialStripes: isInstructor ? stripes : null,
      });
      router.replace('/(tabs)');
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível concluir o cadastro da academia.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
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
              Cadastrar minha academia
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Crie sua academia e gere códigos de convite para professores e alunos em segundos.
            </Text>
          </View>

          {errorMessage ? (
            <StatusBanner tone="danger" title="Revise os dados" message={errorMessage} />
          ) : null}

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Dados da academia
            </Text>
            <TextField
              label="Nome da academia"
              placeholder="Ex.: Shuhari Jiu-Jitsu"
              value={academyName}
              onChangeText={setAcademyName}
            />

            <View style={styles.docTypeBlock}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Tipo de documento
              </Text>
              <View style={styles.row}>
                <Chip
                  label="CNPJ"
                  selected={documentType === 'CNPJ'}
                  onPress={() => setDocumentType('CNPJ')}
                />
                <Chip
                  label="CPF"
                  selected={documentType === 'CPF'}
                  onPress={() => setDocumentType('CPF')}
                />
              </View>
            </View>

            <TextField
              label={documentType}
              placeholder={documentType === 'CNPJ' ? '00.000.000/0001-00' : '000.000.000-00'}
              value={documentNumber}
              onChangeText={setDocumentNumber}
              keyboardType="numbers-and-punctuation"
            />
            <TextField
              label="Celular / WhatsApp da academia"
              placeholder="(11) 99999-9999"
              value={academyPhone}
              onChangeText={setAcademyPhone}
              keyboardType="phone-pad"
            />
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Seus dados (Dono / Administrador)
            </Text>
            <TextField
              label="Nome completo"
              placeholder="Seu nome"
              value={fullName}
              onChangeText={setFullName}
            />
            <TextField
              label="E-mail"
              placeholder="mestre@academia.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TextField
              label="Seu celular"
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
            />
            <TextField
              label="Senha"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={[styles.switchTitle, { color: colors.textPrimary }]}>
                  Também dou aulas (sou professor)
                </Text>
                <Text style={[styles.switchSub, { color: colors.textSecondary }]}>
                  Permite criar aulas em seu nome e vincular alunos aos seus convites.
                </Text>
              </View>
              <Switch
                value={isInstructor}
                onValueChange={setIsInstructor}
                trackColor={{ false: colors.borderSubtle, true: colors.brandPrimary }}
                thumbColor="#F5F7FA"
              />
            </View>

            {isInstructor && adultBelts.length > 0 ? (
              <BeltPicker
                label="Sua faixa (opcional)"
                belts={adultBelts}
                selectedBeltId={selectedBeltId}
                stripes={stripes}
                onSelectBelt={setSelectedBeltId}
                onSelectStripes={setStripes}
              />
            ) : null}

            <Button
              label="Criar academia e entrar"
              loading={loading}
              onPress={handleSubmit}
            />
          </Card>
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
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  docTypeBlock: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12,
    lineHeight: 17,
  },
});
