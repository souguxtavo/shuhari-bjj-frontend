import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function JoinInviteScreen() {
  const { colors } = useTheme();
  const { code } = useLocalSearchParams<{ code?: string }>();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Entrar com Convite</Text>
        <Card>
          <TextField
            label="Código de convite"
            defaultValue={code ?? ''}
            placeholder="SHU-XXXXXX"
            autoCapitalize="characters"
            helperText="Peça o código ao seu professor ou dono da academia."
          />
          <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: Spacing.lg, gap: Spacing.lg },
  title: { fontSize: 26, fontWeight: '700' },
});
