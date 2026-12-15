import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '../pages/DashboardPage';
import { aiApi, dashboardApi, tasksApi } from '../api';
import { resetAiStatusCache } from '../hooks/useAiStatus';
import { relativeDeadline, isOverdue, fromDateInputValue, toDateInputValue } from '../utils/format';

vi.mock('../api', () => ({
  dashboardApi: { stats: vi.fn() },
  tasksApi: { list: vi.fn(), update: vi.fn() },
  aiApi: { status: vi.fn(), subtasks: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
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

const openTasks = [
  { id: 't1', title: 'Plan team offsite', description: '', category: 'Work', status: 'todo', priority: 'high', deadline: null, subtasks: [] },
  { id: 't2', title: 'Already planned', category: 'Work', status: 'todo', priority: 'low', deadline: null, subtasks: [{ id: 's1', title: 'x', completed: false }] },
  { id: 't3', title: 'Renew passport', category: 'Home', status: 'in_progress', priority: 'medium', deadline: null, subtasks: [] },
];

beforeEach(() => {
  vi.clearAllMocks();
  resetAiStatusCache();
  aiApi.status.mockResolvedValue({ provider: 'mock', model: 'mock-rule-based-v1', mock: true });
  tasksApi.list.mockResolvedValue({ tasks: openTasks, pagination: {} });
});

function renderDashboard() {
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
  return userEvent.setup();
}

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

describe('Dashboard AI suggestions panel', () => {
  beforeEach(() => dashboardApi.stats.mockResolvedValue(stats));

  test('offers only open tasks without steps, nearest deadline first', async () => {
    renderDashboard();
    const select = await screen.findByLabelText('Task without steps');
    const options = within(select).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Plan team offsite', 'Renew passport']);
    expect(tasksApi.list).toHaveBeenCalledWith({ status: 'todo,in_progress', sortBy: 'deadline', order: 'asc', limit: 50 });
    expect(await screen.findByTestId('ai-mode-mock')).toBeInTheDocument();
  });

  test('shows suggestions, lets the user edit them, and saves only on accept', async () => {
    aiApi.subtasks.mockResolvedValue({ subtasks: ['Pick a date', 'Book a venue', 'Send invites'], mock: true });
    tasksApi.update.mockResolvedValue({});
    const user = renderDashboard();

    await user.click(await screen.findByRole('button', { name: /break into steps/i }));
    expect(aiApi.subtasks).toHaveBeenCalledWith({ title: 'Plan team offsite', variant: 0, count: 5, category: 'Work' });
    const first = await screen.findByLabelText('Suggested step 1');
    expect(screen.getByText('Mock suggestion')).toBeInTheDocument();
    expect(tasksApi.update).not.toHaveBeenCalled();

    await user.clear(first);
    await user.type(first, 'Agree on a date');
    await user.click(screen.getByRole('button', { name: 'Remove suggested step 3' }));
    await user.click(screen.getByRole('button', { name: 'Add 2 steps to task' }));

    await waitFor(() =>
      expect(tasksApi.update).toHaveBeenCalledWith('t1', {
        subtasks: [
          { title: 'Agree on a date', completed: false },
          { title: 'Book a venue', completed: false },
        ],
        aiGenerated: true,
      })
    );
    await waitFor(() => expect(dashboardApi.stats).toHaveBeenCalledTimes(2));
  });

  test('regenerate asks for a new variant; discard saves nothing', async () => {
    aiApi.subtasks.mockResolvedValue({ subtasks: ['Step A'], mock: true });
    const user = renderDashboard();
    await user.click(await screen.findByRole('button', { name: /break into steps/i }));
    await user.click(await screen.findByRole('button', { name: /regenerate/i }));
    await waitFor(() => expect(aiApi.subtasks).toHaveBeenLastCalledWith(expect.objectContaining({ variant: 1 })));
    await user.click(await screen.findByRole('button', { name: /discard/i }));
    expect(screen.queryByLabelText('Suggested step 1')).not.toBeInTheDocument();
    expect(tasksApi.update).not.toHaveBeenCalled();
  });

  test('shows an AI error with a working retry', async () => {
    aiApi.subtasks.mockRejectedValueOnce({ response: { data: { error: { message: 'AI service is unavailable' } } } });
    aiApi.subtasks.mockResolvedValueOnce({ subtasks: ['Recovered step'], mock: true });
    const user = renderDashboard();
    await user.click(await screen.findByRole('button', { name: /break into steps/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByDisplayValue('Recovered step')).toBeInTheDocument();
  });

  test('tells the user when every open task already has steps', async () => {
    tasksApi.list.mockResolvedValue({ tasks: [openTasks[1]], pagination: {} });
    renderDashboard();
    expect(await screen.findByText(/every open task already has steps/i)).toBeInTheDocument();
  });
});
