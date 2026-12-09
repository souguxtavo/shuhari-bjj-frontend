import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BeltBadge } from '@/components/ui/belt-badge';
import { Chip } from '@/components/ui/chip';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BeltDefinition } from '@/types/api';

export interface BeltPickerProps {
  label?: string;
  belts: BeltDefinition[];
  selectedBeltId: number | null;
  stripes: number;
  onSelectBelt: (beltId: number) => void;
  onSelectStripes: (stripes: number) => void;
  helperText?: string;
}

export function BeltPicker({
  label = 'Faixa e grau atuais',
  belts,
  selectedBeltId,
  stripes,
  onSelectBelt,
  onSelectStripes,
  helperText,
}: BeltPickerProps) {
  const { colors } = useTheme();
  const selectedBelt = belts.find((b) => b.id === selectedBeltId) ?? belts[0] ?? null;
  const maxStripes = Math.min(selectedBelt?.maxStripes ?? 4, 6);

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      {helperText ? (
        <Text style={[styles.helper, { color: colors.textMuted }]}>{helperText}</Text>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.beltRow}>
        {belts.map((belt) => {
          const isSelected = belt.id === selectedBelt?.id;
          return (
            <Pressable
              key={belt.id}
              onPress={() => {
                onSelectBelt(belt.id);
                if (stripes > belt.maxStripes) {
                  onSelectStripes(0);
                }
              }}
              style={[
                styles.beltOption,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: isSelected ? colors.brandPrimary : colors.borderSubtle,
                  borderWidth: isSelected ? 2 : 1,
                },
              ]}>
              <BeltBadge
                name={belt.name}
                baseColor={belt.baseColor}
                variation={belt.variation}
                compact
              />
              <Text
                numberOfLines={1}
                style={[styles.beltName, { color: colors.textPrimary }]}>
                {belt.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {selectedBelt ? (
        <View style={styles.stripesSection}>
          <Text style={[styles.stripesLabel, { color: colors.textSecondary }]}>
            Grau na faixa {selectedBelt.name}
          </Text>
          <View style={styles.stripesRow}>
            {Array.from({ length: maxStripes + 1 }).map((_, idx) => (
              <Chip
                key={idx}
                label={idx === 0 ? 'Sem grau' : `${idx}º`}
                selected={stripes === idx}
                onPress={() => onSelectStripes(idx)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  helper: {
    fontSize: 12,
    lineHeight: 16,
  },
  beltRow: {
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  beltOption: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    gap: Spacing.xs,
    minWidth: 112,
  },
  beltName: {
    fontSize: 12,
    fontWeight: '600',
  },
  stripesSection: {
    gap: Spacing.xs,
  },
  stripesLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  stripesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
});
