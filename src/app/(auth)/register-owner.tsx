import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { BeltPicker } from '@/components/ui/belt-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { KeyboardScreen } from '@/components/ui/keyboard-screen';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService } from '@/services/api';
import {
  isValidDocumentLength,
  isValidPhoneLength,
  maskBirthDate,
  maskDocument,
  maskPhone,
} from '@/services/masks';
import { filterBeltsForRole, parseBirthDateToIso } from '@/services/phase1-helpers';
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

  const [allAdultBelts, setAllAdultBelts] = useState<BeltDefinition[]>([]);
  const [selectedBeltId, setSelectedBeltId] = useState<number | null>(null);
  const [stripes, setStripes] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const instructorBelts = useMemo(
    () => filterBeltsForRole(allAdultBelts, 'OWNER'),
    [allAdultBelts],
  );

  useEffect(() => {
    beltService
      .list('ADULT')
      .then((list) => {
        setAllAdultBelts(list);
        const allowed = filterBeltsForRole(list, 'OWNER');
        const blackBelt = allowed.find((b) => b.baseColor === 'BLACK') ?? allowed[0];
        if (blackBelt) {
          setSelectedBeltId(blackBelt.id);
        }
      })
      .catch(() => {
        // Catálogo pode ser recarregado depois
      });
  }, []);

  const handleChangeDocumentType = (nextType: DocumentType) => {
    setDocumentType(nextType);
    setDocumentNumber((prev) => maskDocument(prev, nextType));
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    const isoBirthDate = parseBirthDateToIso(birthDate);

    if (!academyName.trim()) {
      setErrorMessage('Informe o nome da academia.');
      return;
    }
    if (!isValidDocumentLength(documentNumber, documentType)) {
      setErrorMessage(
        documentType === 'CNPJ'
          ? 'Informe um CNPJ válido com 14 dígitos.'
          : 'Informe um CPF válido com 11 dígitos.',
      );
      return;
    }
    if (!isValidPhoneLength(academyPhone)) {
      setErrorMessage('Informe um celular/WhatsApp da academia com DDD (10 ou 11 dígitos).');
      return;
    }
    if (!fullName.trim() || !email.trim()) {
      setErrorMessage('Preencha seu nome completo e e-mail de acesso.');
      return;
    }
    if (!isValidPhoneLength(phone)) {
      setErrorMessage('Informe seu celular com DDD (10 ou 11 dígitos).');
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
    <KeyboardScreen>
          <ScreenHeader
            title="Cadastrar academia"
            subtitle="Crie sua academia e gere convites em segundos."
          />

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
                  onPress={() => handleChangeDocumentType('CNPJ')}
                />
                <Chip
                  label="CPF"
                  selected={documentType === 'CPF'}
                  onPress={() => handleChangeDocumentType('CPF')}
                />
              </View>
            </View>

            <TextField
              label={documentType}
              placeholder={documentType === 'CNPJ' ? '00.000.000/0001-00' : '000.000.000-00'}
              value={documentNumber}
              onChangeText={(text) => setDocumentNumber(maskDocument(text, documentType))}
              keyboardType="number-pad"
              maxLength={documentType === 'CNPJ' ? 18 : 14}
            />
            <TextField
              label="Celular / WhatsApp da academia"
              placeholder="(11) 99999-9999"
              value={academyPhone}
              onChangeText={(text) => setAcademyPhone(maskPhone(text))}
              keyboardType="phone-pad"
              maxLength={15}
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
              onChangeText={(text) => setPhone(maskPhone(text))}
              keyboardType="phone-pad"
              maxLength={15}
            />
            <TextField
              label="Data de nascimento"
              placeholder="DD/MM/AAAA"
              value={birthDate}
              onChangeText={(text) => setBirthDate(maskBirthDate(text))}
              keyboardType="number-pad"
              maxLength={10}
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
                thumbColor="#FFFFFF"
              />
            </View>

            {isInstructor && instructorBelts.length > 0 ? (
              <BeltPicker
                label="Sua faixa (mínimo Marrom)"
                helperText="Para atuar como professor/dono no tatame, a faixa mínima é Marrom."
                belts={instructorBelts}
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
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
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
