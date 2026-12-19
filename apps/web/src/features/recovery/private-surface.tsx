import { useEffect, useRef, type ReactNode } from 'react';
import { sanitizeSharedText } from './private-display.js';

const MASK = '•••';
const MARKED_SELECTOR = '[data-secret], [data-sensitive], [data-identifier], [data-private-link], [data-inbox-preview]';

function scrubElement(element: Element): void {
  if (element.textContent !== MASK) element.textContent = MASK;
}

function scrubInputs(root: ParentNode): void {
  for (const input of Array.from(root.querySelectorAll<HTMLInputElement>('input[data-secret], input[data-sensitive], textarea[data-secret], textarea[data-sensitive]'))) {
    if (input.value !== MASK) input.value = MASK;
  }
}

function scrubTextNodes(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const scrubbed = sanitizeSharedText(node.data);
    if (scrubbed !== node.data) node.data = scrubbed;
  }
}

function scrubAttributes(root: HTMLElement): void {
  for (const element of Array.from(root.querySelectorAll<HTMLElement>('[title], [aria-label], [alt]'))) {
    for (const attribute of ['title', 'aria-label', 'alt']) {
      const value = element.getAttribute(attribute);
      if (value !== null && sanitizeSharedText(value) !== value) element.setAttribute(attribute, sanitizeSharedText(value));
    }
  }
  for (const link of Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href^="http"]'))) {
    if (sanitizeSharedText(link.href) !== link.href) link.href = 'about:blank';
  }
  for (const media of Array.from(root.querySelectorAll('img[src^="http"], video[src^="http"], audio[src^="http"], source[src^="http"]'))) {
    const src = media.getAttribute('src');
    if (src !== null && sanitizeSharedText(src) !== src) media.removeAttribute('src');
  }
}

function scrubPrivateSurface(root: HTMLElement): void {
  for (const element of Array.from(root.querySelectorAll<Element>(MARKED_SELECTOR))) scrubElement(element);
  scrubInputs(root);
  scrubTextNodes(root);
  scrubAttributes(root);
}

export function PrivateSurface({ privateDisplay, children }: { privateDisplay: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = ref.current;
    if (!privateDisplay || root === null) return;
    scrubPrivateSurface(root);
    const observer = new MutationObserver(() => scrubPrivateSurface(root));
    observer.observe(root, { attributes: true, childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [privateDisplay]);

  return (
    <div key={privateDisplay ? 'private' : 'standard'} data-testid="private-surface" data-private-display={privateDisplay} ref={ref}>
      {children}
    </div>
  );
}
