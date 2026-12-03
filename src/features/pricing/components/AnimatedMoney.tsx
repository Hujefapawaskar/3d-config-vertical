import { useRef } from 'react';
import { formatMoney, type Cents } from '@/lib/money';
import { cn } from '@/ui/cn';
import { gsap, prefersReducedMotion, useGSAP } from '@/ui/motion';

interface AnimatedMoneyProps {
  amount: Cents;
  currency: string;
  className?: string;
}

/**
 * A money amount that counts towards its new value when it changes. Each tick writes the
 * text straight to the DOM, so the tween never re-renders React.
 */
export function AnimatedMoney({ amount, currency, className }: AnimatedMoneyProps) {
  const ref = useRef<HTMLSpanElement>(null);
  // The value currently on screen – a new tween continues from it, even mid-animation.
  const displayed = useRef({ value: amount });

  useGSAP(
    () => {
      const element = ref.current;
      if (!element) return;
      const render = () => {
        element.textContent = formatMoney(Math.round(displayed.current.value), currency);
      };
      if (displayed.current.value === amount || prefersReducedMotion()) {
        gsap.killTweensOf(displayed.current);
        displayed.current.value = amount;
        render();
        return;
      }
      gsap.to(displayed.current, {
        value: amount,
        duration: 0.6,
        ease: 'power3.out',
        overwrite: true,
        onUpdate: render,
      });
    },
    { dependencies: [amount, currency] },
  );

  return <span ref={ref} className={cn('tabular-nums', className)} />;
}
