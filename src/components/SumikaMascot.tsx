import { useCallback, useEffect, useRef, useState } from 'react';

interface FloatingTag {
  id: number;
  offsetX: number;
  rotate: number;
}

interface SumikaMascotProps {
  variant: 'corner' | 'sidebar';
}

interface StoredRatio {
  rx: number;
  ry: number;
}

const STORAGE_KEY = 'kuri-sumika-home-pos-v1';
const DRAG_THRESHOLD_PX = 6;

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, val));
}

function getBounds(width: number, height: number) {
  // Compensate slightly for transparent margin around the SD sprite so her
  // visible figure can sit neatly near screen edges without leaving viewport.
  const minX = -Math.round(width * 0.14);
  const maxX = window.innerWidth - Math.round(width * 0.86);
  const minY = -Math.round(height * 0.08);
  const maxY = window.innerHeight - Math.round(height * 0.88);
  return { minX, maxX, minY, maxY };
}

function readStoredRatio(): StoredRatio | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRatio>;
    if (typeof parsed.rx === 'number' && typeof parsed.ry === 'number') {
      return {
        rx: clamp(parsed.rx, 0, 1),
        ry: clamp(parsed.ry, 0, 1),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveStoredRatio(rx: number, ry: number) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ rx: +clamp(rx, 0, 1).toFixed(4), ry: +clamp(ry, 0, 1).toFixed(4) }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function SumikaMascot({ variant }: SumikaMascotProps) {
  const isDraggable = variant === 'corner';
  const btnRef = useRef<HTMLButtonElement>(null);

  const [bouncing, setBouncing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [tags, setTags] = useState<FloatingTag[]>([]);
  const nextId = useRef(1);

  const dragState = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const computeAnchoredPos = useCallback((ratio: StoredRatio | null) => {
    const el = btnRef.current;
    const width = el?.offsetWidth || (window.innerWidth <= 768 ? 172 : 288);
    const height = el?.offsetHeight || (window.innerWidth <= 768 ? 188 : 314);
    const { minX, maxX, minY, maxY } = getBounds(width, height);

    if (ratio) {
      return {
        x: Math.round(minX + (maxX - minX) * ratio.rx),
        y: Math.round(minY + (maxY - minY) * ratio.ry),
      };
    }

    // Default initial corner: bottom-right
    const marginX = window.innerWidth <= 768 ? 4 : 14;
    const marginY = 4;
    return {
      x: clamp(window.innerWidth - width - marginX, minX, maxX),
      y: clamp(window.innerHeight - height - marginY, minY, maxY),
    };
  }, []);

  useEffect(() => {
    if (!isDraggable) return;
    const syncPosition = () => {
      const ratio = readStoredRatio();
      setPos(computeAnchoredPos(ratio));
    };
    syncPosition();
    window.addEventListener('resize', syncPosition);
    return () => window.removeEventListener('resize', syncPosition);
  }, [isDraggable, computeAnchoredPos]);

  const spawnPeechi = useCallback(() => {
    setBouncing(false);
    window.requestAnimationFrame(() => setBouncing(true));

    const id = nextId.current++;
    const offsetX = Math.round((Math.random() - 0.5) * 22);
    const rotate = Math.round((Math.random() - 0.5) * 10);
    setTags((prev) => [...prev.slice(-5), { id, offsetX, rotate }]);
  }, []);

  const removeTag = (id: number) => {
    setTags((prev) => prev.filter((item) => item.id !== id));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDraggable) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const current = pos ?? computeAnchoredPos(readStoredRatio());
    dragState.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: current.x,
      originY: current.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isDraggable) return;
    const st = dragState.current;
    if (st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;

    if (!st.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      st.moved = true;
      setDragging(true);
    }

    if (st.moved) {
      const el = btnRef.current;
      const width = el?.offsetWidth || 200;
      const height = el?.offsetHeight || 220;
      const { minX, maxX, minY, maxY } = getBounds(width, height);
      setPos({
        x: Math.round(clamp(st.originX + dx, minX, maxX)),
        y: Math.round(clamp(st.originY + dy, minY, maxY)),
      });
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    if (!isDraggable) return;
    const st = dragState.current;
    if (st.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasDragged = st.moved;
    st.pointerId = null;
    st.moved = false;
    setDragging(false);

    if (wasDragged) {
      const el = btnRef.current;
      const width = el?.offsetWidth || 200;
      const height = el?.offsetHeight || 220;
      const { minX, maxX, minY, maxY } = getBounds(width, height);
      const dx = e.clientX - st.startClientX;
      const dy = e.clientY - st.startClientY;
      const finalX = clamp(st.originX + dx, minX, maxX);
      const finalY = clamp(st.originY + dy, minY, maxY);
      const rx = maxX > minX ? (finalX - minX) / (maxX - minX) : 1;
      const ry = maxY > minY ? (finalY - minY) / (maxY - minY) : 1;
      saveStoredRatio(rx, ry);
    } else if (!cancelled) {
      spawnPeechi();
    }
  };

  const handleClick = () => {
    // Non-draggable sidebar variant uses normal click; draggable corner handles tap in pointerUp
    if (!isDraggable) {
      spawnPeechi();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isDraggable && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      spawnPeechi();
    }
  };

  const cornerStyle: React.CSSProperties | undefined =
    isDraggable && pos
      ? {
          position: 'fixed',
          left: 0,
          top: 0,
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          zIndex: 25,
        }
      : undefined;

  return (
    <button
      ref={btnRef}
      type="button"
      className={`sumika-mascot sumika-mascot-${variant} ${bouncing ? 'is-bouncing' : ''} ${
        dragging ? 'is-dragging' : ''
      }`}
      style={cornerStyle}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      aria-label={isDraggable ? '紫云清夏小人（可拖动，点击打招呼）' : '紫云清夏小人'}
    >
      <span className="sumika-float-layer" aria-live="polite">
        {tags.map((tag) => (
          <span
            key={tag.id}
            className="sumika-peechi"
            style={{
              marginLeft: `${tag.offsetX}px`,
              ['--tag-rotate' as string]: `${tag.rotate}deg`,
            }}
            onAnimationEnd={() => removeTag(tag.id)}
          >
            Pっち~
          </span>
        ))}
      </span>
      <img
        src="assets/shiun-sumika-sd.png"
        alt="紫云清夏 Q版小人"
        className="sumika-mascot-img"
        draggable={false}
        onAnimationEnd={() => setBouncing(false)}
      />
    </button>
  );
}
