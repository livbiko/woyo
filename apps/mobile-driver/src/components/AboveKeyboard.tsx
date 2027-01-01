import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform } from 'react-native';

export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}

// Keeps the page above the keypad. Android pages now go behind it, like on iPhone.
// Android also reports a leftover height once it is closed, so only adjust while it is open.
export default function AboveKeyboard({ children }: { children: ReactNode }) {
  const open = useKeyboardOpen();
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'ios' || open} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}
