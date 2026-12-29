import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  Gift,
  History,
  Sparkles,
  User,
} from 'lucide-react';
import { isCodeActive, type RedeemCodesData } from './types';

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${d} ${hh}:${mm}`;
}

function formatRemaining(iso: string, nowMs: number): string {
  const diffMs = Date.parse(iso) - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return '已过期';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `剩余 ${days} 天 ${hours} 小时`;
  if (hours > 0) return `剩余 ${hours} 小时 ${minutes} 分`;
  return `剩余 ${Math.max(1, minutes)} 分钟`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

interface RedeemCodesToolProps {
  toolTitle: string;
  scheduleLabel: string;
  emptyDesc: string;
  data: RedeemCodesData | null;
  loading: boolean;
  error: string | null;
}

export function RedeemCodesTool({
  toolTitle,
  scheduleLabel,
  emptyDesc,
  data,
  loading,
  error,
}: RedeemCodesToolProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const { activeCodes, expiredCodes } = useMemo(() => {
    const list = (data?.codes ?? []).filter((item) => Boolean(item.expiresAt));
    return {
      activeCodes: list.filter((item) => isCodeActive(item, nowMs)),
      expiredCodes: list.filter((item) => !isCodeActive(item, nowMs)).slice(0, 1),
    };
  }, [data, nowMs]);

  const handleCopy = async (code: string) => {
    const ok = await copyText(code);
    if (ok) {
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2000);
    }
  };

  if (loading) {
    return <div className="state-box">正在加载{toolTitle}数据...</div>;
  }

  if (error || !data) {
    return (
      <div className="state-box">
        <p style={{ margin: '0 0 8px', fontWeight: 600 }}>暂时无法读取{toolTitle}数据</p>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
          {error ?? '请检查数据文件是否存在。'}
        </p>
      </div>
    );
  }

  const sourceText = data.source.author
    ? `${data.source.platform} ${data.source.author}`
    : data.source.platform;

  return (
    <div>
      <header className="mad-header">
        <div className="mad-header-main">
          <div className="mad-eyebrow">
            <span className="eyebrow-diamond" aria-hidden="true" />
            <span>{toolTitle}</span>
          </div>
          <h1 className="mad-title">{toolTitle}</h1>
          <div className="mint-divider mint-divider-compact" aria-hidden="true">
            <span className="mint-pill-dark" />
            <span className="mint-pill-lime" />
            <span className="mint-stars">✦ ✦ ✦</span>
            <span className="mint-hairline" />
          </div>
          <div className="mad-meta-row">
            <span className="mad-meta-item">
              <CalendarClock size={14} />
              最近同步：{formatDateTime(data.syncedAt)}
            </span>
            <span className="mad-meta-item">
              <User size={14} />
              信息来源：{sourceText}
            </span>
            <span className="mad-meta-item">
              <Clock size={14} />
              {scheduleLabel}
            </span>
          </div>
        </div>
      </header>

      {/* Active Codes */}
      <section className="panel" aria-label="当前可领取礼包码">
        <div className="panel-header">
          <h2 className="panel-title">
            <Gift size={16} style={{ color: 'var(--accent)' }} />
            <span>当前可领取</span>
          </h2>
          <div className="diff-summary-bar">
            {activeCodes.length > 0 ? (
              <span className="pill pill-up">
                <Sparkles size={12} />
                可领取 {activeCodes.length}
              </span>
            ) : (
              <span className="pill pill-muted">暂无可领</span>
            )}
          </div>
        </div>

        <div className="codes-body">
          {activeCodes.length === 0 ? (
            <div className="codes-empty">
              <div className="codes-empty-icon">
                <Gift size={22} />
              </div>
              <div className="codes-empty-title">当前暂无未过期的礼包码</div>
              <div className="codes-empty-desc">{emptyDesc}</div>
            </div>
          ) : (
            <div className="code-card-list">
              {activeCodes.map((item) => {
                const isCopied = copiedCode === item.code;
                const headline = item.title || item.rewards || item.code;
                return (
                  <div key={item.code} className="code-card code-card-active">
                    <div className="code-card-main">
                      <div className="code-card-top-row">
                        <span className="code-event-title">{headline}</span>
                        <span className="pill pill-up">
                          {formatRemaining(item.expiresAt, nowMs)}
                        </span>
                      </div>

                      <div className="code-value-row">
                        <code className="code-string">{item.code}</code>
                        <button
                          type="button"
                          className={`btn ${isCopied ? 'btn-copied' : 'btn-primary'}`}
                          onClick={() => handleCopy(item.code)}
                        >
                          {isCopied ? <Check size={14} /> : <Copy size={14} />}
                          <span>{isCopied ? '已复制' : '复制礼包码'}</span>
                        </button>
                      </div>

                      <div className="code-meta-line">
                        {item.title && item.rewards && <span>奖励：{item.rewards}</span>}
                        <span>有效期至：{formatExpiry(item.expiresAt)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Expired History (latest 1) */}
      {expiredCodes.length > 0 && (
        <section className="panel" aria-label="近期已过期记录">
          <div className="panel-header">
            <h2 className="panel-title">
              <History size={16} style={{ color: 'var(--text-muted)' }} />
              <span>近期已过期记录</span>
            </h2>
          </div>

          <div className="codes-body">
            <div className="expired-list">
              {expiredCodes.map((item) => {
                const label = item.title || item.rewards || '';
                return (
                  <div key={item.code} className="expired-item">
                    <div className="expired-left">
                      <div className="expired-title-row">
                        <code className="expired-code">{item.code}</code>
                        {label && <span className="expired-event">{label}</span>}
                      </div>
                      {item.title && item.rewards && (
                        <div className="expired-rewards">奖励：{item.rewards}</div>
                      )}
                    </div>
                    <div className="expired-right">
                      <span className="pill pill-muted">已过期</span>
                      {item.expiresAt && (
                        <span className="expired-date">截止 {formatExpiry(item.expiresAt)}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
