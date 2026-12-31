import { useEffect, useState } from 'react';
import { Menu, Search } from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { Sidebar } from './components/Sidebar';
import { CommandSearch } from './components/CommandSearch';
import { HomeDashboard } from './tools/HomeDashboard';
import { RedeemCodesTool } from './tools/codes/RedeemCodesTool';
import type { RedeemCodesData } from './tools/codes/types';
import { KotobaGameTool } from './tools/kotoba/KotobaGameTool';

function readRouteFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (raw === 'kotoba') return 'kotoba';
  if (raw === 'mad/codes') return 'mad/codes';
  if (raw === 'majsoul/codes') return 'majsoul/codes';
  return 'home';
}

function getInitialTheme(): 'light' | 'dark' {
  const saved = window.localStorage.getItem('toolbox-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function useJsonData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(url, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<T>;
      })
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '数据加载失败');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  return { data, loading, error };
}

export function App() {
  const [route, setRoute] = useState<string>(() => readRouteFromHash());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getInitialTheme());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const mad = useJsonData<RedeemCodesData>('data/mad/codes.json');
  const majsoul = useJsonData<RedeemCodesData>('data/majsoul/codes.json');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    window.localStorage.setItem('toolbox-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = (target: string) => {
    setRoute(target);
    const nextHash = target === 'home' ? '#/home' : `#/${target}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mobileTitle =
    route === 'kotoba'
      ? '言葉で遊ぼう'
      : route === 'mad/codes'
        ? 'M.A.D.礼包码'
        : route === 'majsoul/codes'
          ? '雀魂礼包码'
          : '栗宝的工作台';

  return (
    <div className="app-shell">
      <AmbientBackdrop />
      <Sidebar
        activeRoute={route}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-area">
        <div className="mobile-header">
          <button
            type="button"
            className="icon-btn"
            aria-label="打开菜单"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={18} />
          </button>
          <strong style={{ fontSize: '15px' }}>{mobileTitle}</strong>
          <button
            type="button"
            className="icon-btn"
            aria-label="搜索工具"
            onClick={() => setSearchOpen(true)}
          >
            <Search size={17} />
          </button>
        </div>

        <main className="page-container">
          {route === 'kotoba' ? (
            <KotobaGameTool />
          ) : route === 'mad/codes' ? (
            <RedeemCodesTool
              toolTitle="M.A.D.礼包码"
              scheduleLabel="每日 10:17 自动检查"
              emptyDesc="GameKee 极乐事件簿福利中心更新新兑换码后，自动巡检会将其高亮展示在这里。"
              data={mad.data}
              loading={mad.loading}
              error={mad.error}
            />
          ) : route === 'majsoul/codes' ? (
            <RedeemCodesTool
              toolTitle="雀魂礼包码"
              scheduleLabel="每日 10:23 / 16:23 / 22:23 自动检查"
              emptyDesc="赛事或官方活动发放新兑换码后，自动巡检会将其高亮展示在这里。"
              data={majsoul.data}
              loading={majsoul.loading}
              error={majsoul.error}
            />
          ) : (
            <HomeDashboard
              madData={mad.data}
              majsoulData={majsoul.data}
              onNavigate={navigate}
            />
          )}
        </main>
      </div>

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
      />
    </div>
  );
}
