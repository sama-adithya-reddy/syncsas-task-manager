import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { tasksApi } from '../../api';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { PRIORITIES, STATUSES } from '../../utils/constants';
import { fromDateInputValue, toDateInputValue } from '../../utils/format';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Field';
import { newSubtask } from './subtask';
import SubtaskEditor from './SubtaskEditor';
import AiAssistant from '../ai/AiAssistant';

function initialForm(task) {
  return {
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    category: task?.category || '',
    deadline: toDateInputValue(task?.deadline),
    subtasks: (task?.subtasks || []).map((s) => ({ key: s.id, id: s.id, title: s.title, completed: s.completed })),
    aiGenerated: task?.aiGenerated || false,
  };
}

/**
 * Create (task = null) or edit a task. Calls onSaved(savedTask) on success.
 * The parent mounts this only while open, so form state starts fresh each time.
 */
export default function TaskFormModal({ open, task, initialDate = '', categories = [], onClose, onSaved }) {
  const isEdit = Boolean(task);
  const [initial] = useState(() => ({ ...initialForm(task), ...(!task && { deadline: initialDate }) }));
  const [form, setForm] = useState(initial);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const close = () => {
    if (!dirty || window.confirm('Discard unsaved task changes?')) onClose();
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => {
    const value = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const title = form.title.trim();
    if (!title) {
      setErrors({ title: 'Title is required' });
      return;
    }

    const payload = {
      title,
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      category: form.category.trim() || 'General',
      deadline: fromDateInputValue(form.deadline),
      subtasks: form.subtasks
        .filter((s) => s.title.trim())
        .map((s) => ({ ...(s.id ? { id: s.id } : {}), title: s.title.trim(), completed: s.completed })),
      aiGenerated: form.aiGenerated,
    };

    setSaving(true);
    try {
      const saved = isEdit ? await tasksApi.update(task.id, payload) : await tasksApi.create(payload);
      toast.success(isEdit ? 'Task updated' : 'Task created');
      onSaved(saved);
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      closeDisabled={saving}
      size="xl"
      title={isEdit ? 'Edit task' : 'New task'}
      description={
        isEdit
          ? 'Update the details of this task.'
          : 'Add the details, or let the AI assistant draft them for you.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="task-form" loading={saving}>
            {isEdit ? 'Save changes' : 'Create task'}
          </Button>
        </>
      }
    >
      <form
        id="task-form"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.requestSubmit();
          }
        }}
        onSubmit={onSubmit}
        noValidate
        className="grid gap-6 lg:grid-cols-5"
      >
        <div className="space-y-4 lg:col-span-3">
          <Input
            label="Title"
            required
            value={form.title}
            onChange={set('title')}
            error={errors.title}
            maxLength={200}
            placeholder="e.g. Prepare Q3 sales report"
            data-autofocus
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={set('description')}
            error={errors.description}
            rows={5}
            maxLength={5000}
            placeholder="What needs to be done?"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              value={form.status}
              onChange={set('status')}
              options={STATUSES}
              error={errors.status}
            />
            <Select
              label="Priority"
              value={form.priority}
              onChange={set('priority')}
              options={PRIORITIES}
              error={errors.priority}
            />
            <div>
              <Input
                label="Category"
                value={form.category}
                onChange={set('category')}
                error={errors.category}
                list="category-options"
                maxLength={50}
                placeholder="General"
              />
              <datalist id="category-options">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <Input
              label="Deadline"
              type="date"
              value={form.deadline}
              onChange={set('deadline')}
              error={errors.deadline}
            />
          </div>
          <SubtaskEditor subtasks={form.subtasks} onChange={set('subtasks')} />
        </div>

        <div className="lg:col-span-2">
          <AiAssistant
            title={form.title}
            description={form.description}
            category={form.category}
            onAcceptDescription={(text) => {
              setForm((f) => ({ ...f, description: text, aiGenerated: true }));
              toast.success('Description added to the form');
            }}
            onAcceptSubtasks={(list) => {
              setForm((f) => ({ ...f, subtasks: [...f.subtasks, ...list.map(newSubtask)], aiGenerated: true }));
              toast.success(`${list.length} subtasks added to the form`);
            }}
          />
        </div>
      </form>
    </Modal>
  );
}
