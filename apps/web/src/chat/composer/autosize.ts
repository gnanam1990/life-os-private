/**
 * Portions copyright (c) 2025 Bytedance, Inc. and its affiliates.
 * From UI-TARS Desktop (https://github.com/bytedance/UI-TARS-desktop),
 * multimodal/tarko/agent-ui/src/standalone/chat/MessageInput/ChatInput.tsx, commit 3ac2cb8d. Licensed under the Apache License 2.0;
 * see third_party/ui-tars-desktop/LICENSE.
 * Modified by Life OS contributors, 2026: the inline height logic extracted into a function with a floor and a ceiling.
 * SPDX-License-Identifier: Apache-2.0
 */

export const COMPOSER_MIN_HEIGHT = 24;
export const COMPOSER_MAX_HEIGHT = 200;

/** Grows the field with its text up to the ceiling, then it scrolls. */
export function autosize(target: HTMLTextAreaElement | null, max = COMPOSER_MAX_HEIGHT, min = COMPOSER_MIN_HEIGHT): void {
  if (target === null) return;
  target.style.height = 'auto';
  target.style.height = `${Math.max(min, Math.min(target.scrollHeight, max))}px`;
  target.style.overflowY = target.scrollHeight > max ? 'auto' : 'hidden';
}
