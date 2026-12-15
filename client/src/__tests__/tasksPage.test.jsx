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
  pagination: { page: 1, limit: 10, total: tasks.length, totalPages: 1, hasNextPage: false, hasPrevPage: false, ...extra },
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
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  tasksApi.categories.mockResolvedValue(['Work', 'Home']);
});

describe('TasksPage', () => {
  test('lists tasks returned by the API', async () => {
    tasksApi.list.mockResolvedValue(page([sampleTask(), sampleTask({ id: 't2', title: 'Buy milk', priority: 'low' })]));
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
    await waitFor(() => expect(tasksApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ priority: 'low', page: 1 })));
  });

  test('search is debounced into the query', async () => {
    const user = userEvent.setup();
    tasksApi.list.mockResolvedValue(page([sampleTask()]));
    renderPage();
    await screen.findByText('Write report');
    await user.type(screen.getByLabelText('Search tasks'), 'report');
    await waitFor(() => expect(tasksApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'report' })));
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
