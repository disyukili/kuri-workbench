import { useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Grid2x2, Home, Search, Wrench } from 'lucide-react';
import { TOOL_REGISTRY } from '../registry/tools';

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: string) => void;
}

export function CommandSearch({ open, onClose, onNavigate }: CommandSearchProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = [
      {
        id: 'home',
        title: '全部工具 · 首页',
        desc: '返回栗宝的工作台首页',
        icon: 'home' as const,
        keywords: ['首页', 'home', '全部', '工作台'],
      },
      ...TOOL_REGISTRY.map((t) => ({
        id: t.id,
        title: t.name,
        desc: t.shortDesc,
        icon: t.icon,
        keywords: t.keywords,
      })),
    ];

    if (!q) return base;
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q)),
    );
  }, [query]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="快速搜索">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-search-row">
          <Search size={17} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            className="modal-search-input"
            placeholder="输入工具名称或关键词，例如：言葉で遊ぼう、雀魂、M.A.D."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="search-kbd">ESC</span>
        </div>
        <div className="modal-results">
          {items.length === 0 ? (
            <div className="diff-empty">未找到匹配的工具</div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="modal-item"
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
              >
                {item.icon === 'home' ? (
                  <Home size={16} />
                ) : item.icon === 'kotoba' ? (
                  <Grid2x2 size={16} />
                ) : item.icon === 'gift' ? (
                  <Gift size={16} />
                ) : (
                  <Wrench size={16} />
                )}
                <div>
                  <div className="modal-item-title">{item.title}</div>
                  <div className="modal-item-desc">{item.desc}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
