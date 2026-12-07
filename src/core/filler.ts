import type { FillableElement, ScannedField } from './matcher';

export interface UndoEntry {
  element: FillableElement;
  previousValue: string;
  previousChecked?: boolean;
  isContentEditable: boolean;
}

let lastUndoBatch: UndoEntry[] = [];

function setNativeInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
}

function setNativeChecked(el: HTMLInputElement, checked: boolean): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked');
  if (descriptor?.set) {
    descriptor.set.call(el, checked);
  } else {
    el.checked = checked;
  }
}

function setNativeSelectValue(el: HTMLSelectElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
}

function dispatchFormEvents(el: HTMLElement): void {
  el.dispatchEvent(new Event('focus', { bubbles: true }));
  el.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
  el.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
}

function highlightElement(el: HTMLElement): void {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const prevTransition = el.style.transition;
  const prevBoxShadow = el.style.boxShadow;
  el.style.transition = 'box-shadow 220ms ease';
  el.style.boxShadow = '0 0 0 3px rgba(91, 70, 232, 0.35)';

  setTimeout(() => {
    el.style.boxShadow = prevBoxShadow;
    setTimeout(() => {
      el.style.transition = prevTransition;
    }, 240);
  }, 1200);
}

/**
 * Safely sets a value on an input, textarea, select, radio, checkbox, or contenteditable
 * element in a way that React, Vue, and Angular controlled components detect.
 * Security: uses textContent (never innerHTML) for contenteditable elements.
 */
export function fillSingleElement(el: FillableElement, value: string): UndoEntry | null {
  const isContentEditable =
    el.getAttribute('contenteditable') === 'true' ||
    el.getAttribute('contenteditable') === '';

  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase();
    if (type === 'checkbox' || type === 'radio') {
      const prevChecked = el.checked;
      const shouldCheck =
        type === 'radio'
          ? true
          : ['true', '1', 'yes', 'on', 'checked'].includes(value.toLowerCase());
      setNativeChecked(el, shouldCheck);
      dispatchFormEvents(el);
      highlightElement(el);
      return {
        element: el,
        previousValue: el.value,
        previousChecked: prevChecked,
        isContentEditable: false,
      };
    }

    const prevValue = el.value;
    setNativeInputValue(el, value);
    dispatchFormEvents(el);
    highlightElement(el);
    return { element: el, previousValue: prevValue, isContentEditable: false };
  }

  if (el instanceof HTMLTextAreaElement) {
    const prevValue = el.value;
    setNativeInputValue(el, value);
    dispatchFormEvents(el);
    highlightElement(el);
    return { element: el, previousValue: prevValue, isContentEditable: false };
  }

  if (el instanceof HTMLSelectElement) {
    const prevValue = el.value;
    setNativeSelectValue(el, value);
    dispatchFormEvents(el);
    highlightElement(el);
    return { element: el, previousValue: prevValue, isContentEditable: false };
  }

  if (isContentEditable) {
    const prevValue = el.textContent ?? '';
    el.textContent = value;
    dispatchFormEvents(el);
    highlightElement(el);
    return { element: el, previousValue: prevValue, isContentEditable: true };
  }

  // Custom combobox fallback
  if (el.getAttribute('role') === 'combobox') {
    const prevValue = el.textContent ?? '';
    const innerInput = el.querySelector('input');
    if (innerInput) {
      return fillSingleElement(innerInput, value);
    }
    el.textContent = value;
    dispatchFormEvents(el);
    highlightElement(el);
    return { element: el, previousValue: prevValue, isContentEditable: true };
  }

  return null;
}

export function fillScannedFields(fields: ScannedField[]): number {
  const undoEntries: UndoEntry[] = [];
  let filledCount = 0;

  for (const field of fields) {
    if (!field.enabled || field.suggestedValue === null || field.suggestedValue === '') {
      continue;
    }
    const entry = fillSingleElement(field.element, field.suggestedValue);
    if (entry) {
      undoEntries.push(entry);
      filledCount++;
    }
  }

  if (undoEntries.length > 0) {
    lastUndoBatch = undoEntries;
  }

  return filledCount;
}

export function canUndoFill(): boolean {
  return lastUndoBatch.length > 0;
}

export function undoLastFill(): number {
  if (lastUndoBatch.length === 0) return 0;
  let restored = 0;

  for (const entry of lastUndoBatch) {
    const { element, previousValue, previousChecked, isContentEditable } = entry;
    if (element instanceof HTMLInputElement) {
      const type = (element.type || 'text').toLowerCase();
      if ((type === 'checkbox' || type === 'radio') && previousChecked !== undefined) {
        setNativeChecked(element, previousChecked);
      } else {
        setNativeInputValue(element, previousValue);
      }
      dispatchFormEvents(element);
      restored++;
    } else if (element instanceof HTMLTextAreaElement) {
      setNativeInputValue(element, previousValue);
      dispatchFormEvents(element);
      restored++;
    } else if (element instanceof HTMLSelectElement) {
      setNativeSelectValue(element, previousValue);
      dispatchFormEvents(element);
      restored++;
    } else if (isContentEditable) {
      element.textContent = previousValue;
      dispatchFormEvents(element);
      restored++;
    }
  }

  lastUndoBatch = [];
  return restored;
}

export function clearUndoHistory(): void {
  lastUndoBatch = [];
}
