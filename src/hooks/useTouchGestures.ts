import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

interface TouchGesturesOptions {
  container: RefObject<HTMLDivElement>;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onSwipeDown: () => void;
}

export function useTouchGestures({ container, onSwipeLeft, onSwipeRight, onSwipeDown }: TouchGesturesOptions) {
  const start = useRef<{ x: number; y: number; time: number }>();
  const timer = useRef<number>();
  const ignoreTap = useRef(false);
  const [holding, setHolding] = useState(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (event.target instanceof HTMLElement) event.target.setPointerCapture?.(event.pointerId);
    start.current = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    ignoreTap.current = false;
    timer.current = window.setTimeout(() => {
      ignoreTap.current = true;
      setHolding(true);
    }, 200);
  }, []);

  const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const origin = start.current;
    const player = container.current;
    if (!event.isPrimary || !origin || !player) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.hypot(dx, dy) > 8) {
      ignoreTap.current = true;
      clearTimeout(timer.current);
      setHolding(true);
    }
    const down = dy > Math.abs(dx) ? dy : 0;
    player.style.transform = down > 8 ? "translateY(" + down + "px)" : "";
  }, [container]);

  const finish = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const origin = start.current;
    const player = container.current;
    if (!event.isPrimary || !origin || !player) return;
    clearTimeout(timer.current);
    start.current = undefined;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    const cancelled = event.type === "pointercancel";
    const vertical = Math.abs(dy) > Math.abs(dx);
    const dismiss = !cancelled && vertical && (dy > 80 || (dy > 36 && dy / (event.timeStamp - origin.time) > .6));
    const transform = player.style.transform;
    player.style.transform = "";
    if (transform && player.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const motion = player.animate([{ transform }, { transform: dismiss ? "translateY(100%)" : "translateY(0)" }],
        { duration: dismiss ? 175 : 200, easing: "cubic-bezier(.18,.8,.24,1)" });
      if (dismiss) {
        motion.onfinish = onSwipeDown;
        return;
      }
    }
    setHolding(false);
    if (dismiss) onSwipeDown();
    else if (!cancelled && !vertical && Math.abs(dx) > 50) {
      ignoreTap.current = true;
      if (dx < 0) onSwipeLeft();
      else onSwipeRight();
    }
  }, [container, onSwipeDown, onSwipeLeft, onSwipeRight]);

  return {
    holding, listeners: {
      onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish,
      onClickCapture(event: React.MouseEvent) {
        if (ignoreTap.current && event.detail !== 0) event.stopPropagation();
      },
    },
  };
}
