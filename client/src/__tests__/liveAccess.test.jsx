import { test, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthContext } from '../context/AuthContext';
import AiAccess from '../components/ai/AiAccess';

vi.mock('../hooks/useAiStatus', () => ({ useAiStatus: () => ({ provider: 'anthropic', mock: false }) }));

test('live generation requires opt-in and keeps the disclosure visible after consent', () => {
  function view(allowAI) {
    return (
      <AuthContext.Provider value={{ user: { preferences: { allowAI } } }}>
        <AiAccess>
          <button>Generate</button>
        </AiAccess>
      </AuthContext.Provider>
    );
  }
  const { rerender } = render(view(false));
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByText(/opt in under Settings/)).toBeVisible();
  rerender(view(true));
  expect(screen.getByRole('button')).toBeEnabled();
  expect(screen.getByText(/Anthropic/)).toBeVisible();
});
