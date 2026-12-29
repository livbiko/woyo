import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View } from 'react-native';

// The keypad's frame, or undefined while it is closed. It can already be open when
// a page appears (typing an email, then the code), and no event tells that page.
function useKeyboardFrame() {
  const [frame, setFrame] = useState(() => (Keyboard.isVisible() ? Keyboard.metrics() : undefined));
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', (e) => setFrame(e.endCoordinates)),
      Keyboard.addListener('keyboardDidHide', () => setFrame(undefined)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return frame;
}

export const useKeyboardOpen = () => !!useKeyboardFrame();

// Android pages now go behind the keypad, like on iPhone.
function AndroidAboveKeyboard({ children }: { children: ReactNode }) {
  const keyboard = useKeyboardFrame();
  const [bottom, setBottom] = useState(0);
  const covered = keyboard ? Math.max(0, bottom - keyboard.screenY) : 0;
  return (
    <View
      style={{ flex: 1, paddingBottom: covered }}
      onLayout={({ nativeEvent: { layout } }) => setBottom(layout.y + layout.height)}
    >
      {children}
    </View>
  );
}

// Keeps the page above the keypad.
export default function AboveKeyboard({ children }: { children: ReactNode }) {
  if (Platform.OS === 'android') return <AndroidAboveKeyboard>{children}</AndroidAboveKeyboard>;
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>{children}</KeyboardAvoidingView>;
}
