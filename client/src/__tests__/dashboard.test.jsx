import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '../pages/DashboardPage';
import { dashboardApi } from '../api';
import { relativeDeadline, isOverdue, fromDateInputValue, toDateInputValue } from '../utils/format';

vi.mock('../api', () => ({ dashboardApi: { stats: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Ada Lovelace' } }) }));

const stats = {
  total: 8,
  completed: 3,
  inProgress: 2,
  todo: 3,
  pending: 5,
  overdue: 1,
  dueThisWeek: 2,
  aiGenerated: 4,
  completionRate: 38,
  statusBreakdown: { todo: 3, in_progress: 2, completed: 3 },
  openByPriority: { low: 1, medium: 2, high: 2 },
  categories: [{ name: 'Work', total: 5, completed: 2 }],
  upcomingDeadlines: [{ id: 'a', title: 'Ship v2', deadline: new Date(Date.now() + 86400000).toISOString(), category: 'Work', priority: 'high' }],
  overdueTasks: [{ id: 'b', title: 'File taxes', deadline: new Date(Date.now() - 2 * 86400000).toISOString(), category: 'Home', priority: 'medium' }],
};

beforeEach(() => vi.clearAllMocks());

describe('DashboardPage', () => {
  test('renders statistics from the API', async () => {
    dashboardApi.stats.mockResolvedValue(stats);
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(await screen.findByRole('progressbar', { name: 'Completion' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Total tasks: 8. View tasks' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Overdue: 1. View tasks' })).toHaveAttribute('href', '/tasks?overdue=true&sort=deadline:asc');
    expect(screen.getByRole('progressbar', { name: 'Completion' })).toHaveAttribute('aria-valuenow', '38');
    expect(screen.getByText('Ship v2')).toBeInTheDocument();
    expect(screen.getByText('File taxes')).toBeInTheDocument();
    expect(screen.getByText(/Ada/)).toBeInTheDocument();
  });

  test('shows an empty state when the user has no tasks', async () => {
    dashboardApi.stats.mockResolvedValue({ ...stats, total: 0 });
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(await screen.findByText('Your dashboard is empty')).toBeInTheDocument();
  });

  test('shows an error state', async () => {
    dashboardApi.stats.mockRejectedValue({ request: {} });
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(await screen.findByText("Couldn't load your dashboard")).toBeInTheDocument();
  });
});

describe('date helpers', () => {
  const now = new Date(2026, 5, 15, 10);
  test('relativeDeadline', () => {
    expect(relativeDeadline(new Date(2026, 5, 15, 23), now)).toBe('Today');
    expect(relativeDeadline(new Date(2026, 5, 16), now)).toBe('Tomorrow');
    expect(relativeDeadline(new Date(2026, 5, 18), now)).toBe('In 3 days');
    expect(relativeDeadline(new Date(2026, 5, 12), now)).toBe('3 days ago');
  });
  test('isOverdue ignores completed tasks', () => {
    const past = new Date(2026, 5, 1).toISOString();
    expect(isOverdue({ deadline: past, status: 'todo' }, now)).toBe(true);
    expect(isOverdue({ deadline: past, status: 'completed' }, now)).toBe(false);
    expect(isOverdue({ deadline: null, status: 'todo' }, now)).toBe(false);
  });
  test('date input round-trip keeps the local day', () => {
    expect(toDateInputValue(fromDateInputValue('2026-03-09'))).toBe('2026-03-09');
    expect(fromDateInputValue('')).toBeNull();
  });
});
