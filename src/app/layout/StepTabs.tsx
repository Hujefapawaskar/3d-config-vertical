import { useRef, type KeyboardEvent } from 'react';
import type { StepDefinition } from '@/core/model/product';
import { cn } from '@/ui/cn';
import { navigationTarget } from '@/ui/keyboardNavigation';

interface StepTabsProps {
  steps: readonly StepDefinition[];
  activeStepId: string;
  onSelect: (stepId: string) => void;
  /** id of the tab panel that shows the active step. */
  panelId: string;
  /** DOM id of a step's tab (the panel is labelled by it). */
  tabId: (stepId: string) => string;
  className?: string;
}

/**
 * Numbered wizard steps as WAI-ARIA tabs with automatic activation: arrow keys, Home and
 * End move between steps. Navigation is free – any step can be opened at any time.
 */
export function StepTabs({ steps, activeStepId, onSelect, panelId, tabId, className }: StepTabsProps) {
  const tabs = useRef(new Map<string, HTMLButtonElement>());
  const activeIndex = Math.max(
    0,
    steps.findIndex((step) => step.id === activeStepId),
  );

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const target = navigationTarget(event.key, activeIndex, steps.length, 'horizontal');
    if (target === null) return;
    event.preventDefault();
    const step = steps[target];
    onSelect(step.id);
    tabs.current.get(step.id)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Configuration steps"
      className={cn('border-line bg-surface relative grid border-b', className)}
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
    >
      {steps.map((step, index) => {
        const selected = index === activeIndex;
        return (
          <button
            key={step.id}
            ref={(element) => {
              if (element) tabs.current.set(step.id, element);
              return () => {
                tabs.current.delete(step.id);
              };
            }}
            id={tabId(step.id)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={selected ? panelId : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(step.id)}
            onKeyDown={onKeyDown}
            className={cn(
              'flex h-12 min-w-0 items-center justify-center gap-2 px-1 text-sm font-medium transition-colors',
              'focus-visible:outline-accent focus-visible:outline-2 focus-visible:-outline-offset-2',
              selected ? 'text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums transition-colors',
                selected ? 'bg-accent text-white' : 'bg-canvas text-ink-muted ring-line ring-1',
              )}
            >
              {index + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </button>
        );
      })}
      <span
        aria-hidden="true"
        className="bg-accent absolute bottom-0 left-0 h-0.5 transition-transform duration-300 ease-out"
        style={{ width: `${100 / steps.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
      />
    </div>
  );
}
