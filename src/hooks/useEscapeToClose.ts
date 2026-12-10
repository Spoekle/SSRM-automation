/**
 * Close the top-most open panel/modal with the Escape key.
 *
 * Every open overlay registers itself on a shared stack; only the most recently
 * opened one reacts, so Esc on a confirmation dialog doesn't also close the
 * settings panel underneath it. While any overlay is open, Cmd/Ctrl+Enter
 * submits the form that has focus.
 */

import { useEffect, useRef } from 'react';

type Entry = { current: () => void };

const stack: Entry[] = [];
let listening = false;

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || stack.length === 0) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    stack[stack.length - 1].current();
    return;
  }

  // Cmd/Ctrl+Enter submits the form the user is currently typing in
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    const form = (document.activeElement as HTMLElement | null)?.closest('form');
    if (form) {
      event.preventDefault();
      form.requestSubmit();
    }
  }
}

export function useEscapeToClose(onClose: () => void, enabled = true) {
  // Keep the latest handler without re-registering (which would reorder the stack)
  const handlerRef = useRef(onClose);
  handlerRef.current = onClose;

  useEffect(() => {
    if (!enabled) return;
    const entry: Entry = { current: () => handlerRef.current() };
    stack.push(entry);
    if (!listening) {
      window.addEventListener('keydown', onKeyDown);
      listening = true;
    }
    return () => {
      const index = stack.indexOf(entry);
      if (index !== -1) stack.splice(index, 1);
      if (stack.length === 0 && listening) {
        window.removeEventListener('keydown', onKeyDown);
        listening = false;
      }
    };
  }, [enabled]);
}
