import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { BeltBadge } from '@/components/ui/belt-badge';
import { BeltPicker } from '@/components/ui/belt-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { KeyboardScreen } from '@/components/ui/keyboard-screen';
import { ScreenHeader } from '@/components/ui/screen-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, beltService } from '@/services/api';
import { dependentService } from '@/services/auth-service';
import { isValidPhoneLength, maskBirthDate, maskPhone } from '@/services/masks';
import {
  calculateAgeYears,
  canDependentHaveOwnLogin,
  formatIsoDateToBr,
  formatRoleLabel,
  parseBirthDateToIso,
} from '@/services/phase1-helpers';
import { useSession } from '@/stores/session-context';
import type { BeltDefinition, ThemePreference } from '@/types/api';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'LIGHT', label: 'Claro' },
  { value: 'DARK', label: 'Escuro' },
  { value: 'SYSTEM', label: 'Sistema' },
];

export default function ProfileScreen() {
  const { colors } = useTheme();
  const {
    user,
    memberships,
    activeAcademyId,
    activeMembership,
    activeAcademyDependents,
    setActiveAcademyId,
    updateProfile,
    uploadAvatar,
    refreshProfile,
    withAuth,
    logout,
  } = useSession();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(maskPhone(user?.phone ?? ''));
  const [birthDate, setBirthDate] = useState(formatIsoDateToBr(user?.birthDate));
  const [themePref, setThemePref] = useState<ThemePreference>(user?.themePreference ?? 'LIGHT');

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger' | 'info'; text: string } | null>(
    null,
  );

  // Formulário de novo dependente (< 16 anos)
  const [showDependentForm, setShowDependentForm] = useState(false);
  const [kidsBelts, setKidsBelts] = useState<BeltDefinition[]>([]);
  const [depName, setDepName] = useState('');
  const [depBirthDate, setDepBirthDate] = useState('');
  const [depRelationship, setDepRelationship] = useState('Filho(a)');
  const [depBeltId, setDepBeltId] = useState<number | null>(null);
  const [depStripes, setDepStripes] = useState(0);
  const [depEnableLogin, setDepEnableLogin] = useState(false);
  const [depEmail, setDepEmail] = useState('');
  const [depPassword, setDepPassword] = useState('');
  const [savingDependent, setSavingDependent] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(maskPhone(user.phone ?? ''));
      setBirthDate(formatIsoDateToBr(user.birthDate));
      setThemePref(user.themePreference);
    }
  }, [user]);

  useEffect(() => {
    beltService
      .list('KIDS')
      .then((list) => {
        setKidsBelts(list);
        if (list.length > 0 && depBeltId === null) {
          setDepBeltId(list[0].id);
        }
      })
      .catch(() => {
        // Ignora erro silencioso
      });
  }, [depBeltId]);

  const depAge = useMemo(
    () => (depBirthDate ? calculateAgeYears(depBirthDate) : null),
    [depBirthDate],
  );
  const depCanHaveLogin = depAge !== null && canDependentHaveOwnLogin(depAge);

  useEffect(() => {
    if (!depCanHaveLogin && depEnableLogin) {
      setDepEnableLogin(false);
    }
  }, [depCanHaveLogin, depEnableLogin]);

  const handlePickAvatar = async () => {
    if (uploadingAvatar) {
      return;
    }
    setFeedback(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFeedback({
        tone: 'danger',
        text: 'Permita acesso à galeria para alterar sua foto de perfil.',
      });
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (picked.canceled || !picked.assets[0]) {
      return;
    }

    setUploadingAvatar(true);
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        picked.assets[0].uri,
        [{ resize: { width: 512 } }],
        { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG },
      );

      await uploadAvatar({
        uri: manipulated.uri,
        name: 'avatar.jpg',
        type: 'image/jpeg',
      });
      setFeedback({ tone: 'success', text: 'Foto de perfil atualizada.' });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Não foi possível enviar a foto.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    setFeedback(null);
    const isoBirth = parseBirthDateToIso(birthDate);
    if (!fullName.trim()) {
      setFeedback({ tone: 'danger', text: 'Informe seu nome completo.' });
      return;
    }
    if (phone.trim().length > 0 && !isValidPhoneLength(phone)) {
      setFeedback({ tone: 'danger', text: 'Informe um celular válido com DDD (10 ou 11 dígitos).' });
      return;
    }
    if (!isoBirth) {
      setFeedback({ tone: 'danger', text: 'Data de nascimento inválida (use DD/MM/AAAA).' });
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        birthDate: isoBirth,
        themePreference: themePref,
      });
      setFeedback({ tone: 'success', text: 'Perfil salvo com sucesso.' });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Erro ao atualizar perfil.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeSelect = async (nextTheme: ThemePreference) => {
    setThemePref(nextTheme);
    if (!user) {
      return;
    }
    try {
      await updateProfile({
        fullName: user.fullName,
        phone: user.phone,
        birthDate: user.birthDate,
        themePreference: nextTheme,
      });
    } catch {
      // Usuário pode salvar depois no botão principal
    }
  };

  const handleCreateDependent = async () => {
    if (!activeAcademyId) {
      return;
    }
    setFeedback(null);
    const isoBirth = parseBirthDateToIso(depBirthDate);
    if (!depName.trim() || !isoBirth) {
      setFeedback({
        tone: 'danger',
        text: 'Informe o nome e a data de nascimento (DD/MM/AAAA) do dependente.',
      });
      return;
    }
    if (depAge !== null && depAge >= 16) {
      setFeedback({
        tone: 'danger',
        text: 'Alunos com 16 anos ou mais devem criar conta própria via convite de aluno.',
      });
      return;
    }

    setSavingDependent(true);
    try {
      await withAuth((token) =>
        dependentService.create(token, activeAcademyId, {
          fullName: depName.trim(),
          birthDate: isoBirth,
          relationship: depRelationship.trim() || 'Responsável',
          initialBeltId: depBeltId,
          initialStripes: depStripes,
          enableOwnLogin: depCanHaveLogin && depEnableLogin,
          email: depCanHaveLogin && depEnableLogin ? depEmail.trim().toLowerCase() : undefined,
          password: depCanHaveLogin && depEnableLogin ? depPassword : undefined,
        }),
      );
      await refreshProfile();
      setDepName('');
      setDepBirthDate('');
      setDepEmail('');
      setDepPassword('');
      setDepEnableLogin(false);
      setShowDependentForm(false);
      setFeedback({ tone: 'success', text: 'Dependente cadastrado com sucesso.' });
    } catch (error) {
      setFeedback({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Erro ao cadastrar dependente.',
      });
    } finally {
      setSavingDependent(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  const initials = (user?.fullName ?? 'SB')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <KeyboardScreen>
          <ScreenHeader title="Meu Perfil" />

          {feedback ? <StatusBanner tone={feedback.tone} title={feedback.text} /> : null}

          <Card>
            <View style={styles.avatarRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Alterar foto de perfil"
                onPress={handlePickAvatar}
                style={({ pressed }) => [
                  styles.avatarTouchArea,
                  { opacity: pressed ? 0.85 : 1 },
                ]}>
                <View
                  style={[
                    styles.avatarBox,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: colors.borderSubtle,
                    },
                  ]}>
                  {user?.avatarUrl ? (
                    <Image
                      source={{ uri: user.avatarUrl }}
                      style={styles.avatarImg}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={[styles.avatarInitials, { color: colors.textPrimary }]}>
                        {initials}
                      </Text>
                    </View>
                  )}

                  {uploadingAvatar ? (
                    <View style={styles.avatarOverlay}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: colors.brandPrimary,
                      borderColor: colors.surface,
                    },
                  ]}>
                  <Ionicons name="camera" size={14} color="#FFFFFF" />
                </View>
              </Pressable>

              <View style={styles.avatarInfo}>
                <Text style={[styles.userName, { color: colors.textPrimary }]}>
                  {user?.fullName ?? 'Atleta'}
                </Text>
                <Text style={[styles.userMeta, { color: colors.textSecondary }]}>
                  {user?.email ?? ''}
                </Text>
                {activeMembership?.belt ? (
                  <BeltBadge
                    name={activeMembership.belt.name}
                    baseColor={activeMembership.belt.baseColor}
                    variation={activeMembership.belt.variation}
                    stripes={activeMembership.belt.stripes}
                  />
                ) : null}
              </View>
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Aparência do aplicativo
            </Text>
            <View style={styles.chipRow}>
              {THEME_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={themePref === opt.value}
                  onPress={() => handleThemeSelect(opt.value)}
                />
              ))}
            </View>
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Dados pessoais
            </Text>
            <TextField label="Nome completo" value={fullName} onChangeText={setFullName} />
            <TextField
              label="Celular / WhatsApp"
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
            <Button label="Salvar alterações" loading={savingProfile} onPress={handleSaveProfile} />
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Minhas Academias ({memberships.length})
            </Text>
            {memberships.map((m) => {
              const isActive = m.academyId === activeAcademyId;
              return (
                <Pressable
                  key={m.membershipId}
                  onPress={() => setActiveAcademyId(m.academyId)}
                  style={[
                    styles.itemBox,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: isActive ? colors.brandPrimary : colors.borderSubtle,
                    },
                  ]}>
                  <View style={styles.itemHeader}>
                    <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>
                      {m.academyName}
                    </Text>
                    {isActive ? (
                      <Text style={[styles.activeTag, { color: colors.brandPrimary }]}>Ativa</Text>
                    ) : null}
                  </View>
                  <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
                    {formatRoleLabel(m.role, m.isInstructor)}
                    {m.assignedInstructorName ? ` • Prof. ${m.assignedInstructorName}` : ''}
                  </Text>
                </Pressable>
              );
            })}
            <Button
              label="Entrar em outra academia com convite"
              variant="secondary"
              onPress={() => router.push('/(auth)/join-invite')}
            />
          </Card>

          <Card>
            <View style={styles.itemHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Dependentes ({activeAcademyDependents.length})
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowDependentForm((v) => !v)}
                style={[
                  styles.inlineAction,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderSubtle,
                  },
                ]}>
                <Ionicons
                  name={showDependentForm ? 'close' : 'add'}
                  size={16}
                  color={colors.textPrimary}
                />
                <Text style={[styles.inlineActionText, { color: colors.textPrimary }]}>
                  {showDependentForm ? 'Fechar' : 'Adicionar'}
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
              Cadastre filhos ou menores de 16 anos para fazer check-in e pagar mensalidades pela
              sua conta.
            </Text>

            {activeAcademyDependents.map((dep) => (
              <View
                key={dep.membershipId}
                style={[
                  styles.itemBox,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.borderSubtle,
                  },
                ]}>
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>
                  {dep.fullName}
                </Text>
                <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
                  {dep.relationship ?? 'Dependente'} •{' '}
                  {dep.canLogin ? 'Com login próprio' : 'Acesso pelo responsável'}
                  {dep.assignedInstructorName ? ` • Prof. ${dep.assignedInstructorName}` : ''}
                </Text>
                {dep.belt ? (
                  <BeltBadge
                    name={dep.belt.name}
                    baseColor={dep.belt.baseColor}
                    variation={dep.belt.variation}
                    stripes={dep.belt.stripes}
                  />
                ) : null}
              </View>
            ))}

            {showDependentForm ? (
              <View style={styles.depForm}>
                <TextField
                  label="Nome do dependente"
                  placeholder="Nome completo do aluno"
                  value={depName}
                  onChangeText={setDepName}
                />
                <TextField
                  label="Data de nascimento"
                  placeholder="DD/MM/AAAA"
                  value={depBirthDate}
                  onChangeText={(text) => setDepBirthDate(maskBirthDate(text))}
                  keyboardType="number-pad"
                  maxLength={10}
                />
                <TextField
                  label="Vínculo / Parentesco"
                  placeholder="Ex.: Filho, Filha, Sobrinho"
                  value={depRelationship}
                  onChangeText={setDepRelationship}
                />

                {kidsBelts.length > 0 ? (
                  <BeltPicker
                    label="Faixa infantil atual"
                    belts={kidsBelts}
                    selectedBeltId={depBeltId}
                    stripes={depStripes}
                    onSelectBelt={setDepBeltId}
                    onSelectStripes={setDepStripes}
                  />
                ) : null}

                {depAge !== null && depAge < 14 ? (
                  <StatusBanner
                    tone="info"
                    title="Sem login próprio (< 14 anos)"
                    message="Menores de 14 anos são gerenciados exclusivamente pela conta do responsável."
                  />
                ) : null}

                {depCanHaveLogin ? (
                  <View style={styles.switchRow}>
                    <View style={styles.flex}>
                      <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>
                        Habilitar login próprio (14–15 anos)
                      </Text>
                      <Text style={[styles.itemSub, { color: colors.textSecondary }]}>
                        Opcional: permite que o adolescente acesse o próprio app.
                      </Text>
                    </View>
                    <Switch
                      value={depEnableLogin}
                      onValueChange={setDepEnableLogin}
                      trackColor={{ false: colors.borderSubtle, true: colors.brandPrimary }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                ) : null}

                {depCanHaveLogin && depEnableLogin ? (
                  <>
                    <TextField
                      label="E-mail do dependente"
                      placeholder="aluno@email.com"
                      value={depEmail}
                      onChangeText={setDepEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                    <TextField
                      label="Senha do dependente"
                      placeholder="Mínimo 6 caracteres"
                      value={depPassword}
                      onChangeText={setDepPassword}
                      secureTextEntry
                    />
                  </>
                ) : null}

                <Button
                  label="Cadastrar dependente"
                  loading={savingDependent}
                  onPress={handleCreateDependent}
                />
              </View>
            ) : null}
          </Card>

          <Button label="Sair da conta" variant="danger" onPress={handleLogout} />
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarTouchArea: {
    position: 'relative',
    width: 78,
    height: 78,
  },
  avatarBox: {
    width: 78,
    height: 78,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 24,
    fontWeight: '700',
  },
  avatarInfo: {
    flex: 1,
    gap: 4,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
  },
  userMeta: {
    fontSize: 13,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  itemBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  itemSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  activeTag: {
    fontSize: 12,
    fontWeight: '700',
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  inlineActionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  depForm: {
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
