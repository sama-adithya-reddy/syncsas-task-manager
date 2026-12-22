import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import PlannerScene from './PlannerScene';
import { createScene } from './render';
import { roundRect } from './art';

vi.mock('./render', () => ({ createScene: vi.fn() }));

let intersect;
let preference;
let engine;
beforeEach(() => {
  engine = { play: vi.fn(), dispose: vi.fn() };
  createScene.mockReturnValue(engine);
  preference = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => preference);
  vi.stubGlobal('CanvasRenderingContext2D', undefined);
  vi.stubGlobal('WebGL2RenderingContext', class {});
  vi.stubGlobal('ResizeObserver', class {});
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) {
      intersect = (isIntersecting) => callback([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

test('reduced motion avoids WebGL and unsupported 2D contexts', async () => {
  preference.matches = true;
  const { container } = render(<PlannerScene />);
  intersect(true);
  await vi.dynamicImportSettled();
  expect(container.firstChild).toHaveAttribute('data-scene', 'static');
  expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
  expect(createScene).not.toHaveBeenCalled();
});

test('visibility pauses and resumes the same scene before unmount disposes it', async () => {
  const { unmount } = render(<PlannerScene />);
  intersect(true);
  await waitFor(() => expect(engine.play).toHaveBeenCalledWith(true));
  intersect(false);
  expect(engine.play).toHaveBeenLastCalledWith(false);
  intersect(true);
  expect(engine.play).toHaveBeenLastCalledWith(true);
  expect(createScene).toHaveBeenCalledTimes(1);
  unmount();
  expect(engine.dispose).toHaveBeenCalledTimes(1);
});

test('switching to reduced motion releases WebGL and retains the fallback', async () => {
  const { container } = render(<PlannerScene />);
  intersect(true);
  await waitFor(() => expect(container.firstChild).toHaveAttribute('data-scene', 'webgl'));
  preference.matches = true;
  preference.dispatchEvent(new Event('change'));
  expect(engine.dispose).toHaveBeenCalledTimes(1);
  expect(container.querySelectorAll('canvas')).toHaveLength(1);
  expect(container.firstChild).toHaveAttribute('data-scene', 'static');
});

test('legacy canvas draws four rounded corners without roundRect', () => {
  const ctx = { moveTo: vi.fn(), arcTo: vi.fn(), closePath: vi.fn() };
  roundRect(ctx, 0, 0, 100, 8, 6);
  expect(ctx.arcTo).toHaveBeenCalledTimes(4);
  expect(ctx.arcTo).toHaveBeenCalledWith(100, 0, 100, 8, 4);
  expect(ctx.closePath).toHaveBeenCalled();
});
