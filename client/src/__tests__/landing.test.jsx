import { test, expect } from 'vitest';
import { screen, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import LandingPage from '../pages/LandingPage';

function setup() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

test('landing page remains actionable without WebGL and labels sample data', async () => {
  const user = setup();
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  for (const cta of screen.getAllByRole('link', { name: 'Get started' }))
    expect(cta).toHaveAttribute('href', '/register');
  expect(screen.getByText('Demo data')).toBeVisible();
  for (const view of ['Kanban', 'Calendar', 'Analytics', 'Dashboard']) {
    const button = screen.getByRole('button', { name: view });
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img')).toHaveAccessibleName(new RegExp(view));
  }
});

test('mobile navigation has working destinations and Escape restores focus', async () => {
  const user = setup();
  const trigger = screen.getByRole('button', { name: 'Open menu' });
  await user.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  for (const link of screen.getByRole('navigation', { name: 'Mobile' }).querySelectorAll('a[href^="#"]')) {
    expect(document.querySelector(link.hash)).toBeInTheDocument();
  }
  await user.keyboard('{Escape}');
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
