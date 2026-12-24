import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, NativeScrollEvent, NativeSyntheticEvent, Platform,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import Button from './Button';
import { T } from '../theme';

// iOS number pads have no key to close them, and the keyboard covers whatever
// sits below the fields. While typing, this floats a bar just above the
// keyboard with the screen's main action and a "Terminé" button, and keeps the
// focused field visible. Android keyboards can already be closed by the user,
// so Android keeps its default behaviour.
const IS_IOS = Platform.OS === 'ios';
const GAP = 16;

type Scroller = {
  scrollTo?: (o: { y: number; animated?: boolean }) => void;
  scrollToOffset?: (o: { offset: number; animated?: boolean }) => void;
};

export function useKeyboardForm() {
  const [typing, setTyping] = useState(false);
  const scroller = useRef<any>(null);
  const bar = useRef<View>(null);
  const offset = useRef(0);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    if (!input || !bar.current) return;
    bar.current.measureInWindow((_bx, barTop) => {
      input.measureInWindow((_x, y, _w, h) => {
        const hidden = y + h + GAP - barTop;
        if (hidden <= 0) return;
        const to = offset.current + hidden;
        const s = scroller.current as Scroller | null;
        if (s?.scrollTo) s.scrollTo({ y: to, animated: true });
        else s?.scrollToOffset?.({ offset: to, animated: true });
      });
    });
  }, []);

  useEffect(() => {
    if (!IS_IOS) return;
    const subs = [
      Keyboard.addListener('keyboardWillShow', () => setTyping(true)),
      Keyboard.addListener('keyboardDidShow', () => setTimeout(reveal, 50)),
      Keyboard.addListener('keyboardWillHide', () => setTyping(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [reveal]);

  return {
    typing,
    bar,
    // Moving between fields with the keyboard already open fires no keyboard event.
    onFocus: () => { if (IS_IOS) setTimeout(reveal, 50); },
    scrollProps: {
      ref: scroller,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = e.nativeEvent.contentOffset.y; },
      scrollEventThrottle: 16,
      keyboardShouldPersistTaps: 'handled' as const,
    },
  };
}

interface Props {
  form: ReturnType<typeof useKeyboardForm>;
  children: React.ReactNode;
  action?: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean };
  androidBehavior?: 'height';
}

export default function KeyboardForm({ form, children, action, androidBehavior }: Props) {
  return (
    <KeyboardAvoidingView behavior={IS_IOS ? 'padding' : androidBehavior} style={styles.flex}>
      <View style={styles.flex} onFocus={form.onFocus}>{children}</View>
      {form.typing && (
        <View ref={form.bar} style={styles.bar} collapsable={false}>
          {action ? (
            <Button
              label={action.label}
              loading={action.loading}
              disabled={action.disabled}
              onPress={() => { Keyboard.dismiss(); action.onPress(); }}
              style={styles.action}
            />
          ) : <View style={styles.flex} />}
          <TouchableOpacity onPress={Keyboard.dismiss} style={styles.done} accessibilityRole="button" accessibilityLabel="Terminé">
            <Text style={styles.doneText}>Terminé</Text>
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:     { flex: 1 },
  bar:      { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 6, paddingVertical: 8, backgroundColor: T.surface, borderTopWidth: 1, borderTopColor: T.border },
  action:   { flex: 1, height: 46, paddingHorizontal: 12 },
  done:     { minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: T.teal, fontSize: 15, fontWeight: T.bold },
});
