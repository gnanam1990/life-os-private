import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge must know the custom token names in styles/tokens.css, or it
// would treat `text-title` (a size) and `text-ink` (a colour) as the same
// group and drop one of them. Add a name here when you add a token.
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['title', 'title-sm', 'section', 'figure', 'card-title', 'body', 'small', 'caption', 'code'],
      radius: ['tag', 'chip', 'input', 'card', 'panel', 'pill'],
      shadow: ['card', 'float', 'sealed', 'focus'],
      font: ['sans', 'display', 'mono'],
    },
  },
});

/** Join class names; later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]): string {
  return merge(clsx(inputs));
}
