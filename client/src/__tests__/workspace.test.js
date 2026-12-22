import { describe, expect, test, vi, beforeEach } from 'vitest';
import { tasksApi } from '../api';
import { loadTasks } from '../hooks/useWorkspace';

vi.mock('../api', () => ({ tasksApi: { list: vi.fn() } }));

describe('workspace snapshot', () => {
  beforeEach(() => vi.resetAllMocks());

  test('follows server pagination and counts overlapping ids once', async () => {
    tasksApi.list
      .mockResolvedValueOnce({ tasks: [{ id: 'a' }], pagination: { totalPages: 2 } })
      .mockResolvedValueOnce({ tasks: [{ id: 'a' }, { id: 'b' }], pagination: { totalPages: 2 } });
    const { signal } = new AbortController();
    expect(await loadTasks(signal)).toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(tasksApi.list).toHaveBeenLastCalledWith({ page: 2, limit: 100 }, signal);
  });

  test('stops after logout or a superseding refresh', async () => {
    const request = new AbortController();
    tasksApi.list.mockImplementationOnce(async () => {
      request.abort();
      return { tasks: [{ id: 'a' }], pagination: { totalPages: 2 } };
    });
    await expect(loadTasks(request.signal)).rejects.toThrow();
    expect(tasksApi.list).toHaveBeenCalledTimes(1);
  });

  test('does not publish partial totals after an API failure', async () => {
    tasksApi.list
      .mockResolvedValueOnce({ tasks: [{ id: 'a' }], pagination: { totalPages: 2 } })
      .mockRejectedValueOnce(new Error('offline'));
    await expect(loadTasks(new AbortController().signal)).rejects.toThrow('offline');
  });
});
