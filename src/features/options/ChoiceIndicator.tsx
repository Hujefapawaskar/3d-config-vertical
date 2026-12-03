import { Check } from 'lucide-react';
import { cn } from '@/ui/cn';

/** Visual radio (circle) or checkbox (square) mark; the real input next to it is visually hidden. */
export function ChoiceIndicator({ shape, checked }: { shape: 'circle' | 'square'; checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mt-px grid size-5 shrink-0 place-items-center border transition-colors',
        shape === 'circle' ? 'rounded-full' : 'rounded-md',
        checked ? 'border-accent bg-accent text-white' : 'border-line-strong bg-surface',
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  );
}
