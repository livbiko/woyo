import type { ReactNode } from 'react';
import { Platform, SafeAreaView as IOSSafeAreaView, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// React Native's SafeAreaView does nothing on Android, where pages now start
// under the clock. Keep it on iPhone; add the space ourselves on Android.
export function SafeAreaView({ style, ...props }: ViewProps & { children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  if (Platform.OS === 'ios') return <IOSSafeAreaView style={style} {...props} />;
  return <View style={[style, { paddingTop: top }]} {...props} />;
}
