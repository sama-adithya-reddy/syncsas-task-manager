import { useLayoutEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { STATUSES } from '../../utils/constants';
import './tasks.css';

// Unit displacement of an underdamped spring released at rest.
const spring = Array.from({ length: 29 }, (_, i) => {
  const t = i / 28;
  return i === 28 ? 0 : Math.exp(-7 * t) * (Math.cos(9 * t) + (7 / 9) * Math.sin(9 * t));
});

function settle(node, dx, dy, scale = 0) {
  if (!node?.animate || !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return;
  return node.animate(
    spring.map((k) => ({
      transform: 'translate3d(' + dx * k + 'px,' + dy * k + 'px,0) scale(' + (1 + scale * k) + ')',
    })),
    { duration: 360 },
  );
}

export default function Board({ tasks, renderItem, move, busy }) {
  const [drag, setDrag] = useState(null);
  const ghost = useRef(null);
  const grid = useRef(null);
  const previous = useRef(new Map());
  const landing = useRef(null);
  const point = useRef(null);
  const pointer = drag?.pointer;

  // Keep pointer coordinates out of React state. Only lane changes rerender the board.
  useLayoutEffect(() => {
    if (!pointer) return;
    const node = ghost.current;
    const lift = settle(node.firstElementChild, 0, 7, -0.08);
    const media = window.matchMedia?.('(prefers-reduced-motion: no-preference)');
    let { x, y } = point.current;
    let vx = 0, vy = 0, frame, last = performance.now();
    function tick(time) {
      let elapsed = Math.min(0.05, (time - last) / 1000);
      last = time;
      while (elapsed > 0) {
        const dt = Math.min(elapsed, 1 / 240);
        vx += (3600 * (point.current.x - x) - 94 * vx) * dt;
        vy += (3600 * (point.current.y - y) - 94 * vy) * dt;
        x += vx * dt;
        y += vy * dt;
        elapsed -= dt;
      }
      if (!media?.matches) {
        ({ x, y } = point.current);
        vx = vy = 0;
      }
      node.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      frame = requestAnimationFrame(tick);
    }
    tick(last);
    return () => {
      cancelAnimationFrame(frame);
      lift?.cancel();
    };
  }, [pointer]);

  // Animate the optimistic move, and any server rollback.
  useLayoutEffect(() => {
    const next = new Map();
    for (const node of grid.current.querySelectorAll('[data-task-id]')) {
      const id = node.dataset.taskId;
      const before = previous.current.get(id);
      const rect = node.getBoundingClientRect();
      next.set(id, { rect, status: node.closest('[data-column]').dataset.column });
      if (!before || before.status === next.get(id).status) continue;
      const from = landing.current?.id === id ? landing.current.rect : before.rect;
      settle(node, from.left - rect.left, from.top - rect.top, -0.035);
    }
    previous.current = next;
    landing.current = null;
  }, [tasks]);

  const finish = () => {
    if (ghost.current && drag?.target && drag.target !== drag.task.status) {
      landing.current = { id: drag.task.id, rect: ghost.current.getBoundingClientRect() };
    }
    if (drag && drag.target && drag.target !== drag.task.status) move(drag.task, { status: drag.target });
    setDrag(null);
  };

  function pointerMove(event) {
    if (!drag?.pointer) return;
    const { clientX: x, clientY: y } = event;
    point.current = { x, y };
    const column = document.elementFromPoint(x, y)?.closest('[data-column]');
    const target = column?.dataset.column;
    if (target !== drag.target) setDrag({ ...drag, target });
  }

  function keyboard(event, task) {
    const { key } = event;
    if (key === 'Escape') return setDrag(null);
    if (key === ' ' || key === 'Enter') {
      event.preventDefault();
      if (!drag) setDrag({ task, target: task.status });
      else finish();
    } else if (drag && ['ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
      const current = STATUSES.findIndex((s) => s.value === drag.target);
      setDrag({ ...drag, target: STATUSES[(current + (key === 'ArrowRight' ? 1 : 2)) % 3].value });
    }
  }

  return (
    <>
      <p className="text-xs text-slate-500" id="board-help">
        Drag a handle or use Space, arrow keys and Space to move. Escape cancels.
      </p>
      <div ref={grid} className="grid gap-4 xl:grid-cols-3">
        {STATUSES.map(({ value, label }, i) => {
          const lane = tasks.filter((t) => t.status === value);
          const active = drag?.target === value;
          return (
            <section
              key={value}
              data-column={value}
              data-drop={active && value !== drag.task.status ? true : undefined}
              aria-label={label}
              className={
                'min-w-0 rounded-2xl border p-3 transition-colors ' +
                (active ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-slate-100')
              }
            >
              <h2 className="flex items-center gap-2 p-2 text-sm font-semibold">
                <span className={'size-2 rounded-full ' + ['bg-slate-400', 'bg-brand-500', 'bg-emerald-500'][i]} />
                {label}
                <span key={lane.length} className="tf-pop rounded-md bg-white px-2 py-1 text-xs">
                  {lane.length}
                </span>
              </h2>
              <div className={'rounded-full bg-brand-500 my-1 h-1 transition-opacity ' + (active ? 'opacity-100' : 'opacity-0')} />
              {!lane.length && (
                <p className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">
                  {active ? 'Drop here' : 'No tasks here'}
                </p>
              )}
              <ul className="space-y-3">
                {lane.map((task) =>
                  renderItem(
                    task,
                    <button
                      disabled={busy.has(task.id)}
                      className="touch-none cursor-grab rounded-lg p-2 text-slate-700 hover:bg-brand-50 active:cursor-grabbing"
                      aria-label={'Move ' + task.title}
                      aria-describedby="board-help"
                      aria-pressed={drag?.task === task}
                      onPointerDown={(e) => {
                        if (e.button || !e.isPrimary) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        point.current = { x: e.clientX, y: e.clientY };
                        setDrag({ task, pointer: true, target: value });
                      }}
                      onPointerMove={pointerMove}
                      onPointerUp={finish}
                      onPointerCancel={() => setDrag(null)}
                      onBlur={() => setDrag(null)}
                      onKeyDown={(e) => keyboard(e, task)}
                    >
                      <GripVertical size={18} />
                    </button>,
                  ),
                )}
              </ul>
            </section>
          );
        })}
      </div>
      <span role="status" className="sr-only">
        {drag && STATUSES.find((s) => s.value === drag.target)?.label}
      </span>
      {drag?.pointer && (
        <div
          ref={ghost}
          className="pointer-events-none fixed top-0 left-0 z-50"
        >
          <div className="tf-lift max-w-52 truncate rounded-xl border border-brand-300 bg-white p-4 text-sm font-semibold shadow-xl">
            {drag.task.title}
          </div>
        </div>
      )}
    </>
  );
}
