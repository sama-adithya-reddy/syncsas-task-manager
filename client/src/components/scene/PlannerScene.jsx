import { useEffect, useRef } from 'react';
import { still } from './art';

export default function PlannerScene() {
  const host = useRef(null);
  useEffect(() => {
    const node = host.current;
    if (!window.IntersectionObserver || !window.matchMedia) {
      still(node.firstElementChild);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let dead = false,
      visible = false,
      loading = false,
      engine,
      canvas,
      failed = false,
      painted = false;
    function fallback() {
      node.dataset.scene = 'static';
      canvas?.removeEventListener('webglcontextlost', lost);
      engine?.dispose();
      engine = null;
      canvas?.remove();
    }
    function lost() {
      failed = true;
      fallback();
    }
    async function update() {
      if (dead) return;
      if (visible && !painted) {
        still(node.firstElementChild);
        painted = true;
      }
      if (reduce.matches || navigator.connection?.saveData || navigator.deviceMemory <= 2) return fallback();
      if (!visible || document.hidden) {
        engine?.play(false);
        return;
      }
      if (engine) return engine.play(true);
      if (loading || failed || !window.WebGL2RenderingContext || !window.ResizeObserver) return;
      loading = true;
      try {
        const { createScene } = await import('./render');
        if (dead || !visible || document.hidden || reduce.matches) return;
        canvas = document.createElement('canvas');
        canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
        if (!canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) {
          failed = true;
          return;
        }
        node.append(canvas);
        canvas.addEventListener('webglcontextlost', lost);
        engine = createScene(canvas);
        engine.play(true);
        node.dataset.scene = 'webgl';
      } catch {
        lost();
      } finally {
        loading = false;
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    reduce.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      dead = true;
      observer.disconnect();
      reduce.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      fallback();
    };
  }, []);
  return (
    <div ref={host} data-scene="static" aria-hidden="true" className="relative h-full w-full">
      <canvas width="1240" height="1080" className="h-full w-full object-contain" />
      <style>{'[data-scene="webgl"] > canvas:first-child{visibility:hidden}'}</style>
    </div>
  );
}
