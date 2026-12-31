import { ArrowRight, Gift, Grid2x2, Sparkles } from 'lucide-react';
import { TOOL_REGISTRY } from '../registry/tools';
import { SumikaMascot } from '../components/SumikaMascot';
import { isCodeActive, type RedeemCodesData } from './codes/types';

interface HomeDashboardProps {
  madData: RedeemCodesData | null;
  majsoulData: RedeemCodesData | null;
  onNavigate: (route: string) => void;
}

function summarizeCodes(data: RedeemCodesData | null, nowMs: number) {
  const list = (data?.codes ?? []).filter((c) => Boolean(c.expiresAt));
  const active = list.filter((c) => isCodeActive(c, nowMs));
  const latest = list[0] ?? null;

  let desc = '正在读取最新状态...';
  if (data) {
    if (active.length > 0) {
      const first = active[0];
      desc = first.title
        ? `最新可领：${first.code}（${first.title}）`
        : `最新可领：${first.code}`;
    } else {
      desc = '当前暂无可领取礼包码';
    }
  }

  return { active, latest, desc };
}

export function HomeDashboard({ madData, majsoulData, onNavigate }: HomeDashboardProps) {
  const nowMs = Date.now();
  const dataMap: Record<string, RedeemCodesData | null> = {
    'mad/codes': madData,
    'majsoul/codes': majsoulData,
  };

  return (
    <div className="home-stage">
      <header className="hero-header">
        <h1 className="hero-title">栗宝的工作台</h1>
        <div className="mint-divider" aria-hidden="true">
          <span className="mint-pill-dark" />
          <span className="mint-pill-lime" />
          <span className="mint-stars">✦ ✦ ✦</span>
          <span className="mint-hairline" />
        </div>
      </header>

      <section aria-label="全部工具">
        <div className="tool-grid">
          {TOOL_REGISTRY.map((tool) => {
            if (tool.id === 'kotoba') {
              return (
                <div key={tool.id} className="tool-card-frame">
                  <button
                    type="button"
                    className="tool-card tool-card-featured"
                    onClick={() => onNavigate(tool.id)}
                  >
                    <div className="tool-card-top">
                      <div className="tool-card-icon">
                        <Grid2x2 size={20} />
                      </div>
                      <ArrowRight size={17} style={{ color: 'var(--accent)' }} />
                    </div>

                    <div>
                      <h2 className="tool-card-title">{tool.name}</h2>
                      <p className="tool-card-desc">4假名猜词</p>
                    </div>
                  </button>
                </div>
              );
            }

            const dataset = dataMap[tool.id] ?? null;
            const summary = summarizeCodes(dataset, nowMs);
            const recentTag = summary.latest?.title || summary.latest?.code || null;

            return (
              <div key={tool.id} className="tool-card-frame">
                <button
                  type="button"
                  className="tool-card tool-card-featured"
                  onClick={() => onNavigate(tool.id)}
                >
                  <div className="tool-card-top">
                    <div className="tool-card-icon">
                      <Gift size={20} />
                    </div>
                    <ArrowRight size={17} style={{ color: 'var(--accent)' }} />
                  </div>

                  <div>
                    <h2 className="tool-card-title">{tool.name}</h2>
                    <p className="tool-card-desc">{summary.desc}</p>
                  </div>

                  {dataset && (
                    <div className="tool-card-meta">
                      {summary.active.length > 0 ? (
                        <span className="pill pill-up">
                          <Sparkles size={11} />
                          可领取 {summary.active.length}
                        </span>
                      ) : (
                        <span className="pill pill-muted">暂无可领</span>
                      )}

                      {summary.active.length === 0 && recentTag && (
                        <span className="pill pill-muted">最近：{recentTag}</span>
                      )}
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <SumikaMascot variant="corner" />
    </div>
  );
}
