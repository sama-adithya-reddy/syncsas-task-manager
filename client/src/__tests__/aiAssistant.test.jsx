import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AiAssistant from '../components/ai/AiAssistant';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { aiApi, tasksApi } from '../api';
import { resetAiStatusCache } from '../hooks/useAiStatus';

vi.mock('../api', () => ({
  aiApi: { status: vi.fn(), description: vi.fn(), subtasks: vi.fn() },
  tasksApi: { create: vi.fn(), update: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

beforeEach(() => {
  vi.clearAllMocks();
  resetAiStatusCache();
  aiApi.status.mockResolvedValue({ provider: 'mock', model: 'mock-rule-based-v1', mock: true });
});

function setup(props = {}) {
  const handlers = { onAcceptDescription: vi.fn(), onAcceptSubtasks: vi.fn() };
  render(<AiAssistant title="Prepare investor pitch" description="" category="" {...handlers} {...props} />);
  return { user: userEvent.setup(), ...handlers };
}

describe('AI assistant', () => {
  test('labels mock mode clearly', async () => {
    setup();
    expect(await screen.findByTestId('ai-mode-mock')).toHaveTextContent(/mock mode/i);
  });

  test('is disabled until the title is long enough', () => {
    setup({ title: 'ab' });
    expect(screen.getByRole('button', { name: /generate description/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /break into subtasks/i })).toBeDisabled();
  });

  test('generates a description, lets the user edit it, and accepts the edited text', async () => {
    let resolve;
    aiApi.description.mockReturnValue(new Promise((r) => (resolve = r)));
    const { user, onAcceptDescription } = setup();

    await user.click(screen.getByRole('button', { name: /generate description/i }));
    expect(screen.getByRole('status', { name: /generating suggestion/i })).toBeInTheDocument();
    resolve({ description: 'Draft the pitch deck.', mock: true });

    const box = await screen.findByLabelText(/edit suggested description/i);
    expect(box).toHaveValue('Draft the pitch deck.');
    expect(onAcceptDescription).not.toHaveBeenCalled();

    await user.clear(box);
    await user.type(box, 'My edited description');
    await user.click(screen.getByRole('button', { name: /use description/i }));
    expect(onAcceptDescription).toHaveBeenCalledWith('My edited description');
    expect(aiApi.description).toHaveBeenCalledWith(
      { title: 'Prepare investor pitch', variant: 0 },
      expect.any(AbortSignal),
    );
  });

  test('regenerate requests a new variant; discard removes the suggestion', async () => {
    aiApi.description
      .mockResolvedValueOnce({ description: 'First', mock: true })
      .mockResolvedValueOnce({ description: 'Second', mock: true });
    const { user, onAcceptDescription } = setup();

    await user.click(screen.getByRole('button', { name: /generate description/i }));
    expect(await screen.findByDisplayValue('First')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /regenerate/i }));
    expect(await screen.findByDisplayValue('Second')).toBeInTheDocument();
    expect(aiApi.description).toHaveBeenLastCalledWith(
      expect.objectContaining({ variant: 1 }),
      expect.any(AbortSignal),
    );

    await user.click(screen.getByRole('button', { name: /discard/i }));
    expect(screen.queryByDisplayValue('Second')).not.toBeInTheDocument();
    expect(onAcceptDescription).not.toHaveBeenCalled();
  });

  test('shows an error with a working retry', async () => {
    aiApi.subtasks
      .mockRejectedValueOnce({
        response: { data: { error: { message: 'Could not reach the AI provider. Please retry.' } } },
      })
      .mockResolvedValueOnce({ subtasks: ['Outline the story', 'Build slides'], mock: true });
    const { user } = setup();

    await user.click(screen.getByRole('button', { name: /break into subtasks/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not reach the AI provider');

    await user.click(within(alert).getByRole('button', { name: /retry/i }));
    expect(await screen.findByDisplayValue('Outline the story')).toBeInTheDocument();
    expect(aiApi.subtasks).toHaveBeenCalledTimes(2);
  });

  test('subtask suggestions can be edited and removed before accepting', async () => {
    aiApi.subtasks.mockResolvedValue({ subtasks: ['Step A', 'Step B', 'Step C'], mock: true });
    const { user, onAcceptSubtasks } = setup();

    await user.click(screen.getByRole('button', { name: /break into subtasks/i }));
    await screen.findByDisplayValue('Step A');
    await user.click(screen.getByRole('button', { name: 'Remove suggested subtask 2' }));
    const first = screen.getByLabelText('Suggested subtask 1');
    await user.clear(first);
    await user.type(first, 'Step A (edited)');
    await user.click(screen.getByRole('button', { name: /add 2 subtasks/i }));

    expect(onAcceptSubtasks).toHaveBeenCalledWith(['Step A (edited)', 'Step C']);
  });
});

describe('task form with AI suggestions', () => {
  test('accepted suggestions are only saved when the user submits the form', async () => {
    const user = userEvent.setup();
    aiApi.subtasks.mockResolvedValue({ subtasks: ['Book venue', 'Send invites'], mock: true });
    tasksApi.create.mockResolvedValue({ id: 'new' });
    const onSaved = vi.fn();
    render(<TaskFormModal open task={null} categories={[]} onClose={vi.fn()} onSaved={onSaved} />);

    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Organize team event');
    await user.click(screen.getByRole('button', { name: /break into subtasks/i }));
    await screen.findByDisplayValue('Book venue');
    await user.click(screen.getByRole('button', { name: /add 2 subtasks/i }));

    // Accepted into the form, not saved yet.
    expect(screen.getByLabelText('Subtask 1 title')).toHaveValue('Book venue');
    expect(tasksApi.create).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /create task/i }));
    await waitFor(() => expect(tasksApi.create).toHaveBeenCalledTimes(1));
    expect(tasksApi.create.mock.calls[0][0]).toMatchObject({
      title: 'Organize team event',
      aiGenerated: true,
      subtasks: [
        { title: 'Book venue', completed: false },
        { title: 'Send invites', completed: false },
      ],
    });
    expect(onSaved).toHaveBeenCalled();
  });

  test('requires a title', async () => {
    const user = userEvent.setup();
    render(<TaskFormModal open task={null} categories={[]} onClose={vi.fn()} onSaved={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /create task/i }));
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(tasksApi.create).not.toHaveBeenCalled();
  });

  test('editing sends an update for the existing task', async () => {
    const user = userEvent.setup();
    tasksApi.update.mockResolvedValue({ id: 't1' });
    const task = {
      id: 't1',
      title: 'Old',
      description: '',
      status: 'todo',
      priority: 'low',
      category: 'Work',
      deadline: null,
      subtasks: [],
      aiGenerated: false,
    };
    render(<TaskFormModal open task={task} categories={['Work']} onClose={vi.fn()} onSaved={vi.fn()} />);
    const title = screen.getByRole('textbox', { name: 'Title' });
    await user.clear(title);
    await user.type(title, 'New title');
    await user.selectOptions(screen.getByLabelText('Status'), 'in_progress');
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() =>
      expect(tasksApi.update).toHaveBeenCalledWith(
        't1',
        expect.objectContaining({ title: 'New title', status: 'in_progress' }),
      ),
    );
  });
});
test('cancelling generation aborts the in-flight request', async () => {
  aiApi.description.mockReturnValueOnce(new Promise(() => {}));
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: /generate description/i }));
  const signal = aiApi.description.mock.calls[0][1];
  expect(signal.aborted).toBe(false);
  await user.click(screen.getByRole('button', { name: /cancel generation/i }));
  expect(signal.aborted).toBe(true);
  expect(screen.queryByRole('status', { name: /generating suggestion/i })).not.toBeInTheDocument();
});
