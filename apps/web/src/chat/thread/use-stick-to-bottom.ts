/**
 * Portions copyright (c) 2025 Bytedance, Inc. and its affiliates.
 * From UI-TARS Desktop (https://github.com/bytedance/UI-TARS-desktop),
 * multimodal/tarko/agent-ui/src/standalone/chat/hooks/useScrollToBottom.ts, commit 3ac2cb8d. Licensed under the Apache License 2.0;
 * see third_party/ui-tars-desktop/LICENSE.
 * Modified by Life OS contributors, 2026: dropped replay mode and jotai; owner sends are signalled by a counter; reduced motion respected.
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const SCROLL_CHECK_DELAY = 100; // ms - delay for DOM updates

interface UseStickToBottomOptions {
  /** Distance from the bottom that still counts as "at the bottom". */
  threshold?: number;
  /** Changes when new content arrives (e.g. the last message seq and part count). */
  contentKey?: string | number;
  /** Thread id: switching resets the state. */
  sessionId?: string | null;
  /** Increments each time the owner sends; only that scrolls automatically. */
  ownerSendCount?: number;
}

interface UseStickToBottomReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  showJumpToLatest: boolean;
  scrollToBottom: (smooth?: boolean) => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Shows "Jump to latest" when the owner has scrolled up, scrolls on the owner's own new
 * message only, and resets when the thread changes.
 */
export function useStickToBottom({ threshold = 50, contentKey, sessionId, ownerSendCount = 0 }: UseStickToBottomOptions = {}): UseStickToBottomReturn {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const lastSessionIdRef = useRef<string | null | undefined>(sessionId);
  const lastSendRef = useRef(ownerSendCount);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const atBottom = distanceFromBottom <= threshold;
    const hasScrollableContent = scrollHeight > clientHeight + 10;
    setShowJumpToLatest(!atBottom && hasScrollableContent);
  }, [threshold]);

  const scrollToBottom = useCallback((smooth = true) => {
    const container = containerRef.current;
    if (!container) return;
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top: container.scrollHeight, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, []);

  // Reset when the thread changes, then land at the end once its content loads.
  useEffect(() => {
    if (sessionId !== lastSessionIdRef.current) {
      lastSessionIdRef.current = sessionId;
      setShowJumpToLatest(false);
      const timer = setTimeout(() => {
        scrollToBottom(false);
        handleScroll();
      }, SCROLL_CHECK_DELAY * 2);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [sessionId, handleScroll, scrollToBottom]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    container.addEventListener('scroll', handleScroll, { passive: true });
    const timer = setTimeout(handleScroll, SCROLL_CHECK_DELAY);
    return () => {
      container.removeEventListener('scroll', handleScroll);
      clearTimeout(timer);
    };
  }, [handleScroll]);

  // Re-check when content changes; never scroll for app content.
  useEffect(() => {
    const timer = setTimeout(handleScroll, SCROLL_CHECK_DELAY);
    return () => clearTimeout(timer);
  }, [handleScroll, contentKey]);

  // Auto-scroll only for the owner's own new message.
  useEffect(() => {
    if (ownerSendCount === lastSendRef.current) return undefined;
    lastSendRef.current = ownerSendCount;
    const timer = setTimeout(() => scrollToBottom(), SCROLL_CHECK_DELAY);
    return () => clearTimeout(timer);
  }, [ownerSendCount, scrollToBottom]);

  return { containerRef, showJumpToLatest, scrollToBottom };
}
