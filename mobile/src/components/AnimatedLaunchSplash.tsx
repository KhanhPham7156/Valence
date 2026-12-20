import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const BRAND_BLUE = '#1D4ED8';
const INTRO_HOLD_MS = 2200;
const EXIT_DURATION_MS = 520;

interface AnimatedLaunchSplashProps {
  /** Whether app state (theme + auth) has finished hydrating. */
  isReady: boolean;
}

export function AnimatedLaunchSplash({ isReady }: AnimatedLaunchSplashProps) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  const logoScale = useSharedValue(reducedMotion ? 1 : 0.78);
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const logoTranslateY = useSharedValue(reducedMotion ? 0 : 10);

  const ringScale = useSharedValue(0.72);
  const ringOpacity = useSharedValue(reducedMotion ? 0 : 0.34);

  const wordmarkOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const wordmarkTranslateY = useSharedValue(reducedMotion ? 0 : 10);

  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);

  useEffect(() => {
    if (!reducedMotion) {
      logoOpacity.value = withTiming(1, {
        duration: 500,
        easing: Easing.out(Easing.cubic),
      });
      logoScale.value = withSpring(1, {
        damping: 14,
        stiffness: 120,
        mass: 0.95,
      });
      logoTranslateY.value = withSpring(0, {
        damping: 15,
        stiffness: 115,
      });

      ringScale.value = withDelay(
        180,
        withTiming(1.7, {
          duration: 1200,
          easing: Easing.out(Easing.cubic),
        }),
      );
      ringOpacity.value = withDelay(
        180,
        withTiming(0, {
          duration: 1200,
          easing: Easing.out(Easing.quad),
        }),
      );

      wordmarkOpacity.value = withDelay(
        380,
        withTiming(1, {
          duration: 520,
          easing: Easing.out(Easing.cubic),
        }),
      );
      wordmarkTranslateY.value = withDelay(
        380,
        withTiming(0, {
          duration: 520,
          easing: Easing.out(Easing.cubic),
        }),
      );
    }

    const timer = setTimeout(
      () => setIntroDone(true),
      reducedMotion ? 260 : INTRO_HOLD_MS,
    );
    return () => clearTimeout(timer);
  }, [
    logoOpacity,
    logoScale,
    logoTranslateY,
    reducedMotion,
    ringOpacity,
    ringScale,
    wordmarkOpacity,
    wordmarkTranslateY,
  ]);

  useEffect(() => {
    if (!isReady || !introDone) {
      return;
    }

    const exitDuration = reducedMotion ? 200 : EXIT_DURATION_MS;
    containerOpacity.value = withTiming(0, {
      duration: exitDuration,
      easing: Easing.inOut(Easing.cubic),
    });
    if (!reducedMotion) {
      containerScale.value = withTiming(1.06, {
        duration: exitDuration,
        easing: Easing.out(Easing.cubic),
      });
    }

    const hideTimer = setTimeout(() => setVisible(false), exitDuration + 40);
    return () => clearTimeout(hideTimer);
  }, [containerOpacity, containerScale, introDone, isReady, reducedMotion]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [
      { translateY: logoTranslateY.value },
      { scale: logoScale.value },
    ],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOpacity.value,
    transform: [{ translateY: wordmarkTranslateY.value }],
  }));

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.overlay, containerStyle]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.center}>
        <Animated.View style={[styles.pulseRing, ringStyle]} />
        <Animated.View style={logoStyle}>
          <Image
            source={require('../../assets/images/splash-icon.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </Animated.View>
        <Animated.View style={[styles.wordmarkGroup, wordmarkStyle]}>
          <Text style={styles.title}>Valence</Text>
          <Text style={styles.subtitle}>Personal Finance</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: BRAND_BLUE,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 144,
    height: 144,
    borderRadius: 72,
    borderWidth: 2,
    borderColor: '#93C5FD',
    top: -12,
  },
  logo: {
    width: 120,
    height: 120,
  },
  wordmarkGroup: {
    marginTop: 12,
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    color: '#BFDBFE',
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginTop: 4,
  },
});
