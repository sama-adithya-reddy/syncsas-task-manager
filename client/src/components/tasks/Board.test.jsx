import { render, screen, fireEvent } from '@testing-library/react';
import { test, expect, vi } from 'vitest';
import Board from './Board';

test.each([true, false])('spring settles on keyboard move only with motion preference %s', (allowed) => {
  const animate = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ matches: allowed }));
  const task = { id: 'a', title: 'Draft', status: 'todo' };
  const item = (t, handle) => (
    <li key={t.id} data-task-id={t.id} ref={(node) => { if (node) node.animate = animate; }}>
      {handle}
    </li>
  );
  const move = vi.fn();
  const view = (t) => <Board tasks={[t]} busy={new Set()} renderItem={item} move={move} />;
  try {
    const { rerender } = render(view(task));
    const grip = screen.getByRole('button', { name: 'Move Draft' });
    for (const key of [' ', 'ArrowRight', 'Escape']) fireEvent.keyDown(grip, { key });
    expect(move).not.toHaveBeenCalled();
    for (const key of [' ', 'ArrowRight', ' ']) fireEvent.keyDown(grip, { key });
    expect(move).toHaveBeenCalledWith(task, { status: 'in_progress' });
    rerender(view({ ...task, status: 'in_progress' }));
    expect(animate).toHaveBeenCalledTimes(allowed ? 1 : 0);
    if (allowed) {
      const frames = animate.mock.calls[0][0];
      expect(frames.at(-1).transform).toBe('translate3d(0px,0px,0) scale(1)');
      expect(frames.some(({ transform }) => transform.includes('scale(1.00'))).toBe(true);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
