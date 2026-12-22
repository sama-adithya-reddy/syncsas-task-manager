import { test, expect, vi } from 'vitest';
import { render, screen, fireEvent, createEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'a', name: 'Ada' } }) }));
vi.mock('../hooks/useAiStatus', () => ({ useAiStatus: () => null }));

test('Enter in the palette consumes the key before restoring focus to the opener', async () => {
  render(
    <MemoryRouter initialEntries={['/tasks']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/tasks" element={<p>Start</p>} />
          <Route path="/dashboard" element={<p>Destination</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  screen.getByRole('button', { name: 'Profile' }).focus();
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  const input = await screen.findByLabelText('Search tasks and commands');
  fireEvent.change(input, { target: { value: 'Dashboard' } });
  const enter = createEvent.keyDown(input, { key: 'Enter', cancelable: true });
  fireEvent(input, enter);
  expect(enter.defaultPrevented).toBe(true);
  expect(await screen.findByText('Destination')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
});
