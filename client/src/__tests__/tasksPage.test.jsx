import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import TasksPage from '../pages/TasksPage';
import TaskItem from '../components/tasks/TaskItem';
import { tasksApi } from '../api';
import { sampleTask } from '../test/utils';

vi.mock('../api', () => ({
  tasksApi: { list: vi.fn(), categories: vi.fn(), update: vi.fn(), remove: vi.fn(), create: vi.fn() },
  aiApi: { status: vi.fn(() => new Promise(() => {})) },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const page = (tasks, extra = {}) => ({
  tasks,
  pagination: {
    page: 1,
    limit: 10,
    total: tasks.length,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
    ...extra,
  },
});

function LocationProbe() {
  const loc = useLocation();
  return <output data-testid="location">{loc.search}</output>;
}

function renderPage(route = '/tasks') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route
          path="/tasks"
          element={
            <>
              <TasksPage />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  tasksApi.categories.mockResolvedValue(['Work', 'Home']);
});

describe('TasksPage', () => {
  test('quick creation closes and clears the shortcut without dropping filters', async () => {
    tasksApi.list.mockResolvedValue(page([]));
    renderPage('/tasks?new=1&priority=high');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /close dialog/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('location').textContent).toBe('?priority=high');
  });

  test('lists tasks returned by the API', async () => {
    tasksApi.list.mockResolvedValue(
      page([sampleTask(), sampleTask({ id: 't2', title: 'Buy milk', priority: 'low' })]),
    );
    renderPage();
    expect(await screen.findByText('Write report')).toBeInTheDocument();
    expect(screen.getByText('Buy milk')).toBeInTheDocument();
    expect(screen.getByText('Showing', { exact: false })).toHaveTextContent('Showing 1–2 of 2 tasks');
  });

  test('shows an empty state for a new user', async () => {
    tasksApi.list.mockResolvedValue(page([]));
    renderPage();
    expect(await screen.findByText('No tasks yet')).toBeInTheDocument();
  });

  test('shows an error state with retry', async () => {
    const user = userEvent.setup();
    tasksApi.list.mockRejectedValueOnce({ request: {} }).mockResolvedValueOnce(page([sampleTask()]));
    renderPage();
    expect(await screen.findByText("Couldn't load your tasks")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Write report')).toBeInTheDocument();
  });

  test('passes filters, sorting and pagination from the URL to the API', async () => {
    tasksApi.list.mockResolvedValue(page([sampleTask()]));
    renderPage('/tasks?q=report&status=todo&priority=high&category=Work&sort=deadline:asc&page=2');
    await screen.findByText('Write report');
    expect(tasksApi.list).toHaveBeenLastCalledWith({
      search: 'report',
      status: 'todo',
      priority: 'high',
      category: 'Work',
      overdue: '',
      sortBy: 'deadline',
      order: 'asc',
      page: 2,
      limit: 10,
    });
  });

  test('changing a filter updates the URL, resets the page and refetches', async () => {
    const user = userEvent.setup();
    tasksApi.list.mockResolvedValue(page([sampleTask()]));
    renderPage('/tasks?page=3');
    await screen.findByText('Write report');
    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'low');
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?priority=low'));
    await waitFor(() =>
      expect(tasksApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ priority: 'low', page: 1 })),
    );
  });

  test('two filter changes in quick succession are both kept', async () => {
    tasksApi.list.mockResolvedValue(page([sampleTask()]));
    renderPage('/tasks?priority=high');
    await screen.findByText('Write report');
    await screen.findByRole('option', { name: 'Home' });
    // Dispatch both changes back-to-back outside act(), as a real browser does,
    // so the router has not re-rendered between them.
    const change = (el, value) => {
      el.value = value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const priority = screen.getByLabelText('Filter by priority');
    const category = screen.getByLabelText('Filter by category');
    const prevActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      change(priority, '');
      change(category, 'Home');
    } finally {
      globalThis.IS_REACT_ACT_ENVIRONMENT = prevActEnv;
    }
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?category=Home'));
    await waitFor(() =>
      expect(tasksApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ priority: '', category: 'Home' })),
    );
  });

  test('search is debounced into the query', async () => {
    const user = userEvent.setup();
    tasksApi.list.mockResolvedValue(page([sampleTask()]));
    renderPage();
    await screen.findByText('Write report');
    await user.type(screen.getByLabelText('Search tasks'), 'report');
    await waitFor(() =>
      expect(tasksApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'report' })),
    );
  });

  test('ignores a slow response from a superseded filter request', async () => {
    const user = userEvent.setup();
    let resolveSlow;
    tasksApi.list
      .mockResolvedValueOnce(page([sampleTask()])) // initial load
      .mockImplementationOnce(() => new Promise((r) => (resolveSlow = r))) // priority=high (slow)
      .mockResolvedValueOnce(page([sampleTask({ id: 't9', title: 'Low task', priority: 'low' })])); // priority=low (fast)
    renderPage();
    await screen.findByText('Write report');

    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'high');
    await user.selectOptions(screen.getByLabelText('Filter by priority'), 'low');
    expect(await screen.findByText('Low task')).toBeInTheDocument();

    resolveSlow(page([sampleTask({ id: 'stale', title: 'Stale high task' })]));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('Stale high task')).not.toBeInTheDocument();
    expect(screen.getByText('Low task')).toBeInTheDocument();
  });

  test('status changes apply immediately and roll back if the request fails', async () => {
    const user = userEvent.setup();
    let rejectUpdate;
    tasksApi.list.mockResolvedValue(page([sampleTask()]));
    tasksApi.update.mockImplementation(() => new Promise((_, rej) => (rejectUpdate = rej)));
    renderPage();
    await screen.findByText('Write report');

    await user.click(screen.getByRole('button', { name: 'Mark "Write report" as completed' }));
    expect(screen.getByRole('button', { name: 'Mark "Write report" as not completed' })).toBeInTheDocument();

    rejectUpdate({ response: { data: { error: { message: 'Server error' } } } });
    expect(await screen.findByRole('button', { name: 'Mark "Write report" as completed' })).toBeInTheDocument();
  });

  test('deletes a task only after confirmation', async () => {
    const user = userEvent.setup();
    tasksApi.list.mockResolvedValueOnce(page([sampleTask()])).mockResolvedValue(page([]));
    tasksApi.remove.mockResolvedValue(null);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Delete "Write report"' }));

    const dialog = screen.getByRole('dialog', { name: /delete task/i });
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(tasksApi.remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Delete "Write report"' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /delete task/i }));
    await waitFor(() => expect(tasksApi.remove).toHaveBeenCalledWith('t1'));
    expect(await screen.findByText('No tasks yet')).toBeInTheDocument();
  });
});

describe('TaskItem', () => {
  test('marks a task complete and changes status', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const task = sampleTask();
    render(<TaskItem task={task} onUpdate={onUpdate} onEdit={vi.fn()} onDelete={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Mark "Write report" as completed' }));
    expect(onUpdate).toHaveBeenCalledWith(task, { status: 'completed' });
    await user.selectOptions(screen.getByLabelText('Status for Write report'), 'in_progress');
    expect(onUpdate).toHaveBeenCalledWith(task, { status: 'in_progress' });
  });

  test('flags overdue tasks and toggles subtasks', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const task = sampleTask({
      deadline: new Date(Date.now() - 3 * 86400000).toISOString(),
      subtasks: [
        { id: 's1', title: 'One', completed: true },
        { id: 's2', title: 'Two', completed: false },
      ],
    });
    render(<TaskItem task={task} onUpdate={onUpdate} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/overdue/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /1\/2 subtasks/i }));
    await user.click(screen.getByLabelText('Two'));
    expect(onUpdate).toHaveBeenCalledWith(task, {
      subtasks: [
        { id: 's1', title: 'One', completed: true },
        { id: 's2', title: 'Two', completed: true },
      ],
    });
  });
});
test('board keyboard move rolls back after a failed patch', async () => {
  tasksApi.list.mockResolvedValue(page([sampleTask()]));
  let reject;
  tasksApi.update.mockImplementationOnce(
    () =>
      new Promise((_, r) => {
        reject = r;
      }),
  );
  const user = userEvent.setup();
  renderPage('/tasks?view=board');
  const grip = await screen.findByRole('button', { name: 'Move Write report' });
  grip.focus();
  await user.keyboard('[Space][ArrowRight][Space]');
  expect(tasksApi.update).toHaveBeenCalledWith('t1', { status: 'in_progress' });
  expect(
    within(screen.getByRole('region', { name: 'In Progress' })).getByText('Write report'),
  ).toBeInTheDocument();
  reject(new Error('Offline'));
  expect(
    await within(screen.getByRole('region', { name: 'To Do' })).findByText('Write report'),
  ).toBeInTheDocument();
});
