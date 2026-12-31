import { Gift, Grid2x2, Home, Moon, Search, Sparkles, Sun, Wrench } from 'lucide-react';
import { TOOL_REGISTRY, type ToolDefinition } from '../registry/tools';
import { SumikaMascot } from './SumikaMascot';

interface SidebarProps {
  activeRoute: string;
  onNavigate: (route: string) => void;
  onOpenSearch: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function renderToolIcon(icon: ToolDefinition['icon']) {
  if (icon === 'kotoba') return <Grid2x2 size={16} />;
  if (icon === 'gift') return <Gift size={16} />;
  return <Wrench size={16} />;
}

export function Sidebar({
  activeRoute,
  onNavigate,
  onOpenSearch,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (route: string) => {
    onNavigate(route);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div
          className="sidebar-brand"
          role="button"
          tabIndex={0}
          onClick={() => handleSelect('home')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleSelect('home');
          }}
        >
          <div className="brand-icon">
            <Sparkles size={17} />
          </div>
          <div className="brand-title">栗宝的工作台</div>
        </div>

        <button type="button" className="search-trigger" onClick={onOpenSearch}>
          <Search size={15} />
          <span>快速查找工具...</span>
          <span className="search-kbd">Ctrl K</span>
        </button>

        <nav className="sidebar-nav" aria-label="主导航">
          <div>
            <div className="nav-group-title">导航</div>
            <div className="nav-list">
              <button
                type="button"
                className={`nav-item ${activeRoute === 'home' ? 'active' : ''}`}
                onClick={() => handleSelect('home')}
              >
                <Home size={16} />
                <span>全部工具</span>
              </button>
              {TOOL_REGISTRY.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  className={`nav-item ${activeRoute === tool.id ? 'active' : ''}`}
                  onClick={() => handleSelect(tool.id)}
                >
                  {renderToolIcon(tool.icon)}
                  <span>{tool.name}</span>
                  {tool.badge && <span className="nav-badge">{tool.badge}</span>}
                </button>
              ))}
            </div>
          </div>
        </nav>

        {activeRoute !== 'home' && (
          <div className="sidebar-mascot-wrap">
            <SumikaMascot variant="sidebar" />
          </div>
        )}

        <div className="sidebar-footer">
          <button
            type="button"
            className="theme-btn"
            onClick={onToggleTheme}
            aria-label="切换明暗主题"
          >
            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            <span>{theme === 'light' ? '深色模式' : '浅色模式'}</span>
          </button>
          <span className="version-tag">v0.2</span>
        </div>
      </aside>
    </>
  );
}
