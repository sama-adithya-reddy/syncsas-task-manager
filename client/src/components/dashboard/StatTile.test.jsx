import { expect, test, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StatTile from './StatTile';

test('counter settles immediately when reduced motion is enabled mid-animation', () => {
  let reduce;
  const cancel = vi.fn();
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: (_, handler) => { reduce = handler; },
  }));
  vi.stubGlobal('requestAnimationFrame', () => 42);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  try {
    const view = render(
      <MemoryRouter>
        <StatTile label="Total" icon={() => null} value={12} to="/tasks" />
      </MemoryRouter>,
    );
    expect(view.getByText('0')).toBeInTheDocument();
    reduce();
    expect(cancel).toHaveBeenCalledWith(42);
    expect(view.getByText('12')).toBeInTheDocument();
    view.unmount();
  } finally {
    vi.unstubAllGlobals();
  }
});
