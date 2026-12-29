import { useRef, useState } from 'react';

interface FloatingTag {
  id: number;
  offsetX: number;
  rotate: number;
}

interface SumikaMascotProps {
  variant: 'corner' | 'sidebar';
}

export function SumikaMascot({ variant }: SumikaMascotProps) {
  const [bouncing, setBouncing] = useState(false);
  const [tags, setTags] = useState<FloatingTag[]>([]);
  const nextId = useRef(1);

  const handleClick = () => {
    setBouncing(false);
    window.requestAnimationFrame(() => setBouncing(true));

    const id = nextId.current++;
    const offsetX = Math.round((Math.random() - 0.5) * 22);
    const rotate = Math.round((Math.random() - 0.5) * 10);
    setTags((prev) => [...prev.slice(-5), { id, offsetX, rotate }]);
  };

  const removeTag = (id: number) => {
    setTags((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <button
      type="button"
      className={`sumika-mascot sumika-mascot-${variant} ${bouncing ? 'is-bouncing' : ''}`}
      onClick={handleClick}
      aria-label="紫云清夏小人"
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
        onAnimationEnd={() => setBouncing(false)}
      />
    </button>
  );
}
