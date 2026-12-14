import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ValenceLogoProps {
  /** Container size in pixels (default 36, matching Web size-9). */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Valence brand mark: nested geometric V chevrons inside an accent badge,
 * matching frontend/src/components/ui/ValenceLogo.tsx.
 */
export function ValenceLogo({ size = 36, style }: ValenceLogoProps) {
  const theme = useTheme();
  const scale = size / 36;

  return (
    <View
      accessible={false}
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Radii.lg,
          backgroundColor: theme.accent,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.mark,
          { width: 20 * scale, height: 16 * scale },
        ]}
      >
        {/* Outer V */}
        <View
          style={[
            styles.bar,
            {
              width: 2.2 * scale,
              height: 15 * scale,
              backgroundColor: theme.onAccent,
              left: 5.2 * scale,
              top: 0.5 * scale,
              transform: [{ rotate: '-26deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.bar,
            {
              width: 2.2 * scale,
              height: 15 * scale,
              backgroundColor: theme.onAccent,
              right: 5.2 * scale,
              top: 0.5 * scale,
              transform: [{ rotate: '26deg' }],
            },
          ]}
        />
        {/* Inner nested V (#93C5FD matching Web SVG) */}
        <View
          style={[
            styles.bar,
            {
              width: 2 * scale,
              height: 8.5 * scale,
              backgroundColor: '#93C5FD',
              left: 7.4 * scale,
              top: 0.5 * scale,
              transform: [{ rotate: '-26deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.bar,
            {
              width: 2 * scale,
              height: 8.5 * scale,
              backgroundColor: '#93C5FD',
              right: 7.4 * scale,
              top: 0.5 * scale,
              transform: [{ rotate: '26deg' }],
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#09090B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  mark: {
    position: 'relative',
  },
  bar: {
    position: 'absolute',
    borderRadius: 999,
  },
});
