import QRCode from 'qrcode';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { Radius, Spacing } from '@/constants/theme';

export interface QrCodeViewProps {
  value: string;
  size?: number;
}

/**
 * Renders a crisp scannable QR Code on a pure white surface (#FFFFFF),
 * ensuring reliable scanning on both Light and Dark themes.
 */
export function QrCodeView({ value, size = 220 }: QrCodeViewProps) {
  const matrix = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const cells: { x: number; y: number }[] = [];
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.modules.get(row, col)) {
          cells.push({ x: col, y: row });
        }
      }
    }
    return { count, cells };
  }, [value]);

  const quietZone = 2;
  const viewBoxSize = matrix.count + quietZone * 2;

  return (
    <View style={styles.whiteFrame}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        accessibilityLabel="Código QR">
        <Rect x={0} y={0} width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
        {matrix.cells.map((cell) => (
          <Rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x + quietZone}
            y={cell.y + quietZone}
            width={1}
            height={1}
            fill="#11151C"
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  whiteFrame: {
    backgroundColor: '#FFFFFF',
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
});
