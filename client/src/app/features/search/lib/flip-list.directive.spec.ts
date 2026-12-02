import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PREFERS_REDUCED_MOTION } from '../../../core/motion/motion';
import { FlipListDirective } from './flip-list.directive';

const ROW_HEIGHT_PX = 50;

@Component({
  imports: [FlipListDirective],
  template: `
    <ol [phFlipList]="items()">
      @for (item of items(); track item) {
        <li [attr.data-id]="item">{{ item }}</li>
      }
    </ol>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class FlipListHost {
  readonly items = signal<readonly string[]>([]);
}

function layoutTop(element: Element): number {
  const siblings = element.parentElement ? Array.from(element.parentElement.children) : [];
  return element.tagName === 'LI' ? siblings.indexOf(element) * ROW_HEIGHT_PX : 0;
}

describe('FlipListDirective', () => {
  let fixture: ComponentFixture<FlipListHost>;
  let reducedMotion: boolean;
  let animate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reducedMotion = false;
    animate = vi.fn(() => ({ cancel: vi.fn() }));
    Element.prototype.animate = animate as unknown as Element['animate'];
    vi.stubGlobal(
      'DOMMatrixReadOnly',
      class {
        readonly m42 = 0;
      },
    );
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return { top: layoutTop(this) } as DOMRect;
    });

    TestBed.configureTestingModule({
      providers: [{ provide: PREFERS_REDUCED_MOTION, useValue: () => reducedMotion }],
    });
    fixture = TestBed.createComponent(FlipListHost);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, 'animate');
  });

  async function show(items: readonly string[]) {
    fixture.componentInstance.items.set(items);
    await fixture.whenStable();
  }

  function animationOf(id: string): Keyframe[] | undefined {
    const row = (fixture.nativeElement as HTMLElement).querySelector(`[data-id="${id}"]`);
    const call = animate.mock.contexts.findIndex((context) => context === row);
    return call === -1 ? undefined : (animate.mock.calls[call][0] as Keyframe[]);
  }

  it('fades in new rows', async () => {
    await show(['a', 'b']);

    expect(animationOf('a')).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(animationOf('b')).toEqual([{ opacity: 0 }, { opacity: 1 }]);
  });

  it('slides moved rows from their old position to the new one', async () => {
    await show(['a', 'b']);
    animate.mockClear();

    await show(['b', 'a']);

    expect(animationOf('a')).toEqual([{ transform: 'translateY(-50px)' }, { transform: 'none' }]);
    expect(animationOf('b')).toEqual([{ transform: 'translateY(50px)' }, { transform: 'none' }]);
  });

  it('does not animate rows that kept their place', async () => {
    await show(['a', 'b']);
    animate.mockClear();

    await show(['a', 'b', 'c']);

    expect(animationOf('a')).toBeUndefined();
    expect(animationOf('b')).toBeUndefined();
    expect(animationOf('c')).toEqual([{ opacity: 0 }, { opacity: 1 }]);
  });

  it('does not animate when the user prefers reduced motion', async () => {
    reducedMotion = true;

    await show(['a', 'b']);
    await show(['b', 'a']);

    expect(animate).not.toHaveBeenCalled();
  });
});
