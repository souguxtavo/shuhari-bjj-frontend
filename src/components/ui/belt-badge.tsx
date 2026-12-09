import { StyleSheet, Text, View } from 'react-native';

import { BeltColors, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BeltVariation } from '@/types/api';

export interface BeltBadgeProps {
  name: string;
  baseColor: string;
  variation?: BeltVariation;
  stripes?: number;
  compact?: boolean;
}

function resolveBaseHex(baseColor: string): string {
  switch (baseColor.toUpperCase()) {
    case 'WHITE':
      return BeltColors.white;
    case 'GRAY':
      return BeltColors.gray;
    case 'YELLOW':
      return BeltColors.yellow;
    case 'ORANGE':
      return BeltColors.orange;
    case 'GREEN':
      return BeltColors.green;
    case 'BLUE':
      return BeltColors.blue;
    case 'PURPLE':
      return BeltColors.purple;
    case 'BROWN':
      return BeltColors.brown;
    case 'BLACK':
      return BeltColors.black;
    case 'CORAL':
      return BeltColors.coralRed;
    default:
      return BeltColors.white;
  }
}

export function BeltBadge({
  name,
  baseColor,
  variation = 'SOLID',
  stripes = 0,
  compact = false,
}: BeltBadgeProps) {
  const { colors } = useTheme();
  const normalized = baseColor.toUpperCase();
  const beltHex = resolveBaseHex(normalized);
  const isCoral = normalized === 'CORAL';
  const isBlackOrCoral = normalized === 'BLACK' || isCoral;
  const tipHex = isBlackOrCoral ? BeltColors.coralRed : BeltColors.black;
  const clampedStripes = Math.max(0, Math.min(stripes, 8));
  const coralAltHex = variation === 'WHITE_STRIPE' ? BeltColors.white : BeltColors.black;
  const visualStripes = Math.min(clampedStripes, 6);

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.bar,
          compact && styles.barCompact,
          {
            backgroundColor: beltHex,
            borderColor: normalized === 'WHITE' ? '#CBD5E1' : colors.borderSubtle,
          },
        ]}>
        {isCoral ? (
          <View style={styles.coralPattern}>
            <View style={[styles.coralBlock, { backgroundColor: BeltColors.coralRed }]} />
            <View style={[styles.coralBlock, { backgroundColor: coralAltHex }]} />
            <View style={[styles.coralBlock, { backgroundColor: BeltColors.coralRed }]} />
            <View style={[styles.coralBlock, { backgroundColor: coralAltHex }]} />
          </View>
        ) : variation !== 'SOLID' ? (
          <View
            style={[
              styles.centerStripe,
              {
                backgroundColor:
                  variation === 'WHITE_STRIPE' ? BeltColors.white : BeltColors.black,
              },
            ]}
          />
        ) : null}
        <View style={[styles.tip, compact && styles.tipCompact, { backgroundColor: tipHex }]}>
          {Array.from({ length: visualStripes }).map((_, idx) => (
            <View key={idx} style={styles.degreeMark} />
          ))}
        </View>
      </View>
      {!compact && (
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          {name}
          {clampedStripes > 0 ? ` • ${clampedStripes}º grau` : ''}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  bar: {
    width: 64,
    height: 18,
    borderRadius: Radius.sm / 2,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  barCompact: {
    width: 44,
    height: 14,
  },
  coralPattern: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 20,
    flexDirection: 'row',
  },
  coralBlock: {
    flex: 1,
    height: '100%',
  },
  centerStripe: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 5,
  },
  tip: {
    width: 24,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1.5,
    paddingHorizontal: 2,
    zIndex: 1,
  },
  tipCompact: {
    width: 16,
  },
  degreeMark: {
    width: 2,
    height: '100%',
    backgroundColor: '#F8FAFC',
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
});
