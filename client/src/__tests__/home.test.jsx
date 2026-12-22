import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet } from 'react-router-dom';
import App from '../App';
import { AuthContext } from '../context/AuthContext';

vi.mock('../pages/LandingPage', () => ({ default: () => <h1>Public workspace preview</h1> }));
vi.mock('../pages/DashboardPage', () => ({ default: () => <h1>Private workspace</h1> }));
vi.mock('../components/layout/AppLayout', () => ({ default: () => <Outlet /> }));

function atRoot(status) {
  return (
    <AuthContext.Provider value={{ status }}>
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('home routing', () => {
  test('visitors see the showcase without entering protected views', async () => {
    render(atRoot('unauthenticated'));
    expect(await screen.findByText('Public workspace preview')).toBeVisible();
    expect(screen.queryByText('Private workspace')).toBeNull();
  });

  test('session restoration never flashes the public home page', async () => {
    const { rerender } = render(atRoot('loading'));
    expect(screen.queryByText('Public workspace preview')).toBeNull();
    expect(screen.queryByText('Private workspace')).toBeNull();
    rerender(atRoot('authenticated'));
    expect(await screen.findByText('Private workspace')).toBeVisible();
    expect(screen.queryByText('Public workspace preview')).toBeNull();
  });
});
