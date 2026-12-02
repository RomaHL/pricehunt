import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';
import { MOTION, PREFERS_REDUCED_MOTION } from '../../../core/motion/motion';

const MIN_DISTANCE_PX = 0.5;

@Directive({ selector: '[phFlipList]' })
export class FlipListDirective {
  readonly items = input.required<readonly unknown[]>({ alias: 'phFlipList' });

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly prefersReducedMotion = inject(PREFERS_REDUCED_MOTION);
  private readonly layoutTops = new WeakMap<Element, number>();
  private readonly animations = new WeakMap<Element, Animation>();

  constructor() {
    afterRenderEffect(() => {
      this.items();
      if (!this.prefersReducedMotion()) {
        this.animateChanges();
      }
    });
  }

  // Positions are measured relative to the host, so page scroll and content above the list do
  // not count as movement. A row that is still sliding starts its next slide from where it is
  // on screen, not from where its layout box was.
  private animateChanges(): void {
    const hostTop = this.host.getBoundingClientRect().top;
    for (const element of Array.from(this.host.children)) {
      const translateY = new DOMMatrixReadOnly(getComputedStyle(element).transform).m42;
      const layoutTop = element.getBoundingClientRect().top - hostTop - translateY;
      const previousTop = this.layoutTops.get(element);
      this.layoutTops.set(element, layoutTop);

      if (previousTop === undefined) {
        this.play(element, [{ opacity: 0 }, { opacity: 1 }]);
        continue;
      }
      const offset = previousTop + translateY - layoutTop;
      if (Math.abs(offset) >= MIN_DISTANCE_PX) {
        this.play(element, [{ transform: `translateY(${offset}px)` }, { transform: 'none' }]);
      }
    }
  }

  private play(element: Element, keyframes: Keyframe[]): void {
    this.animations.get(element)?.cancel();
    this.animations.set(
      element,
      element.animate(keyframes, { duration: MOTION.durationMs, easing: MOTION.easing }),
    );
  }
}
