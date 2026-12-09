import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type MeasurableTarget = ComponentRef<typeof View>;
type ScrollViewRef = ComponentRef<typeof ScrollView>;

interface KeyboardScreenContextValue {
  scrollToTarget: (node: MeasurableTarget | null) => void;
}

const KeyboardScreenContext = createContext<KeyboardScreenContextValue | null>(null);

export function useKeyboardScreen(): KeyboardScreenContextValue | null {
  return useContext(KeyboardScreenContext);
}

export interface KeyboardScreenProps {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  centered?: boolean;
  scrollToTopSignal?: number;
}

export function KeyboardScreen({
  children,
  contentContainerStyle,
  centered = false,
  scrollToTopSignal,
}: KeyboardScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewRef>(null);
  const scrollOffsetRef = useRef(0);
  const keyboardHeightRef = useRef(0);
  const pendingTargetRef = useRef<MeasurableTarget | null>(null);

  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const performScrollToTarget = useCallback((node: MeasurableTarget | null, kbHeight: number) => {
    if (!node || !scrollRef.current) {
      return;
    }
    const windowHeight = Dimensions.get('window').height;
    const effectiveKb = kbHeight > 0 ? kbHeight : Math.round(windowHeight * 0.36);
    const visibleBottom = windowHeight - effectiveKb - 28;

    node.measureInWindow((_x: number, y: number, _width: number, height: number) => {
      if (!Number.isFinite(y) || !Number.isFinite(height)) {
        return;
      }
      const fieldBottom = y + height;
      if (fieldBottom > visibleBottom) {
        const delta = fieldBottom - visibleBottom + 16;
        scrollRef.current?.scrollTo({
          y: Math.max(0, scrollOffsetRef.current + delta),
          animated: true,
        });
      }
    });
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const height = event.endCoordinates?.height ?? 0;
      keyboardHeightRef.current = height;
      setKeyboardHeight(height);

      if (pendingTargetRef.current) {
        const target = pendingTargetRef.current;
        setTimeout(() => performScrollToTarget(target, height), 60);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardHeightRef.current = 0;
      pendingTargetRef.current = null;
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [performScrollToTarget]);

  useEffect(() => {
    if (scrollToTopSignal && scrollToTopSignal > 0) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [scrollToTopSignal]);

  const scrollToTarget = useCallback(
    (node: MeasurableTarget | null) => {
      pendingTargetRef.current = node;
      if (!node) {
        return;
      }
      setTimeout(() => {
        performScrollToTarget(node, keyboardHeightRef.current);
      }, Platform.OS === 'ios' ? 80 : 160);
    },
    [performScrollToTarget],
  );

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
  }, []);

  const contextValue = useMemo<KeyboardScreenContextValue>(
    () => ({ scrollToTarget }),
    [scrollToTarget],
  );

  const baseBottomPadding = Math.max(insets.bottom, Spacing.lg) + Spacing.xl;
  const extraKeyboardBottom =
    keyboardHeight > 0 ? Math.max(Spacing.xxl, Math.round(keyboardHeight * 0.45)) : 0;

  return (
    <KeyboardScreenContext.Provider value={contextValue}>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          enabled={Platform.OS === 'ios' || keyboardHeight > 0}>
          <ScrollView
            ref={scrollRef}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              centered && styles.centered,
              { paddingBottom: baseBottomPadding + extraKeyboardBottom },
              contentContainerStyle,
            ]}>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </KeyboardScreenContext.Provider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  centered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
});
