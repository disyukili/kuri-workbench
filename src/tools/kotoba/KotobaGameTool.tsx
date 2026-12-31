import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CornerDownLeft,
  Delete,
  Eye,
  HelpCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  buildKeyboardStatuses,
  evaluateGuess,
  MAX_ATTEMPTS,
  validateHardMode,
  WORD_LENGTH,
  type EvaluatedTile,
} from './engine';
import {
  BASIC_KEYBOARD_ROWS,
  isPlayableKana,
  katakanaToHiragana,
  VARIANT_KEYBOARD_ROWS,
} from './kana';
import { feedRomajiKey, parseDirectInputToKana } from './romaji';
import type { KotobaDictionaryPayload, KotobaWord } from './types';

function shuffleIndices(length: number): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getHintMeta(tile: EvaluatedTile): { symbol: string; title: string; cls: string } | null {
  if (tile.hint === 'close') {
    return {
      symbol: '◎',
      title: '同位清浊 / 半浊 / 大小假名相近（如 た↔だ、つ↔っ）',
      cls: 'hint-close',
    };
  }
  if (tile.hint === 'consonant') {
    return {
      symbol: '↕',
      title: '本位假名同行（相同辅音，如 かきくけこ）',
      cls: 'hint-consonant',
    };
  }
  if (tile.hint === 'vowel') {
    return {
      symbol: '↔',
      title: '本位假名同段（相同元音，如 あかさたな）',
      cls: 'hint-vowel',
    };
  }
  if (tile.closeElsewhere) {
    return {
      symbol: '○',
      title: '谜底其他位置包含该假名的清浊 / 大小变体',
      cls: 'hint-elsewhere',
    };
  }
  return null;
}

export function KotobaGameTool() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<KotobaWord[]>([]);
  const [validSet, setValidSet] = useState<Set<string>>(() => new Set());

  const deckRef = useRef<number[]>([]);
  const [target, setTarget] = useState<KotobaWord | null>(null);
  const [guesses, setGuesses] = useState<EvaluatedTile[][]>([]);
  const [currentInput, setCurrentInput] = useState<string[]>([]);
  const [romajiBuffer, setRomajiBuffer] = useState('');
  const [directText, setDirectText] = useState('');
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [toast, setToast] = useState<string | null>(null);
  const [shakeRow, setShakeRow] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmRevealOpen, setConfirmRevealOpen] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const isComposingRef = useRef(false);
  const directInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 1900);
  }, []);

  const drawNextWord = useCallback((pool: KotobaWord[]): KotobaWord | null => {
    if (pool.length === 0) return null;
    if (deckRef.current.length === 0) {
      deckRef.current = shuffleIndices(pool.length);
    }
    const idx = deckRef.current.pop()!;
    return pool[idx];
  }, []);

  const startNewGame = useCallback(
    (pool: KotobaWord[] = answers) => {
      const next = drawNextWord(pool);
      if (!next) return;
      setTarget(next);
      setGuesses([]);
      setCurrentInput([]);
      setRomajiBuffer('');
      setDirectText('');
      setStatus('playing');
      setConfirmRevealOpen(false);
      setToast(null);
      setShakeRow(false);
    },
    [answers, drawNextWord],
  );

  // Load offline 4-kana JMdict dictionary once
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('data/kotoba/dictionary.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<KotobaDictionaryPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        const parsedAnswers: KotobaWord[] = payload.answers.map(([reading, display, gloss]) => ({
          reading,
          display,
          gloss,
        }));
        const allValid = new Set<string>();
        for (const item of parsedAnswers) {
          allValid.add(item.reading);
        }
        const extra = payload.extraValid || '';
        for (let i = 0; i + WORD_LENGTH <= extra.length; i += WORD_LENGTH) {
          allValid.add(extra.slice(i, i + WORD_LENGTH));
        }

        deckRef.current = shuffleIndices(parsedAnswers.length);
        const firstIdx = deckRef.current.pop()!;
        setAnswers(parsedAnswers);
        setValidSet(allValid);
        setTarget(parsedAnswers[firstIdx] ?? null);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '词库加载失败');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const triggerShake = useCallback(() => {
    setShakeRow(false);
    window.requestAnimationFrame(() => setShakeRow(true));
  }, []);

  const appendKana = useCallback(
    (kanaStr: string) => {
      if (status !== 'playing') return;
      const chars = Array.from(katakanaToHiragana(kanaStr)).filter(isPlayableKana);
      if (chars.length === 0) return;

      setCurrentInput((prev) => {
        if (prev.length >= WORD_LENGTH) return prev;
        const next = [...prev, ...chars].slice(0, WORD_LENGTH);
        setDirectText(next.join(''));
        return next;
      });
    },
    [status],
  );

  const handleBackspace = useCallback(() => {
    if (status !== 'playing') return;
    if (romajiBuffer.length > 0) {
      const nextBuf = romajiBuffer.slice(0, -1);
      setRomajiBuffer(nextBuf);
      setDirectText(currentInput.join('') + nextBuf);
      return;
    }
    setCurrentInput((prev) => {
      const next = prev.slice(0, -1);
      setDirectText(next.join(''));
      return next;
    });
  }, [status, romajiBuffer, currentInput]);

  const submitCandidate = useCallback(
    (rawChars: string[], pendingRomaji: string) => {
      if (status !== 'playing' || !target) return;

      const candidate = [...rawChars];
      if (pendingRomaji === 'n' && candidate.length < WORD_LENGTH) {
        candidate.push('ん');
      }

      if (candidate.length < WORD_LENGTH) {
        setCurrentInput(candidate);
        setRomajiBuffer('');
        setDirectText(candidate.join(''));
        triggerShake();
        showToast('请输入完整的 4 个假名');
        return;
      }

      const word = candidate.join('');
      if (!validSet.has(word)) {
        setCurrentInput(candidate);
        setRomajiBuffer('');
        setDirectText(word);
        triggerShake();
        showToast(`词库未收录「${word}」`);
        return;
      }

      const hardModeViolation = validateHardMode(word, guesses);
      if (hardModeViolation) {
        setCurrentInput(candidate);
        setRomajiBuffer('');
        setDirectText(word);
        triggerShake();
        showToast(hardModeViolation);
        return;
      }

      const evaluated = evaluateGuess(word, target.reading);
      const nextGuesses = [...guesses, evaluated];
      setGuesses(nextGuesses);
      setCurrentInput([]);
      setRomajiBuffer('');
      setDirectText('');

      if (word === target.reading) {
        setStatus('won');
        directInputRef.current?.blur();
      } else if (nextGuesses.length >= MAX_ATTEMPTS) {
        setStatus('lost');
        directInputRef.current?.blur();
      }
    },
    [status, target, validSet, guesses, triggerShake, showToast],
  );

  const handleSubmit = useCallback(() => {
    submitCandidate(currentInput, romajiBuffer);
  }, [submitCandidate, currentInput, romajiBuffer]);

  const syncDirectValue = useCallback((rawValue: string) => {
    const parsed = parseDirectInputToKana(rawValue, WORD_LENGTH);
    setCurrentInput(parsed.kana);
    setRomajiBuffer(parsed.romajiTail);
    if (parsed.kana.length >= WORD_LENGTH) {
      setDirectText(parsed.kana.join(''));
    } else if (parsed.romajiTail === '' && rawValue.trim() !== '') {
      setDirectText(parsed.kana.join(''));
    } else {
      setDirectText(rawValue);
    }
  }, []);

  const handleDirectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (isComposingRef.current) {
      setDirectText(val);
      return;
    }
    syncDirectValue(val);
  };

  const handleDirectCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleDirectCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    syncDirectValue(e.currentTarget.value);
  };

  const handleDirectFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isComposingRef.current) return;
    const parsed = parseDirectInputToKana(directText, WORD_LENGTH);
    submitCandidate(parsed.kana, parsed.romajiTail);
  };

  const confirmRevealAnswer = useCallback(() => {
    if (status !== 'playing') return;
    setRomajiBuffer('');
    setDirectText('');
    setConfirmRevealOpen(false);
    setStatus('lost');
    directInputRef.current?.blur();
  }, [status]);

  // Physical keyboard support (Romaji auto-convert + direct Hiragana/Katakana + Enter/Backspace)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (helpOpen) {
        if (e.key === 'Escape') setHelpOpen(false);
        return;
      }
      if (confirmRevealOpen) {
        if (e.key === 'Escape') setConfirmRevealOpen(false);
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (status !== 'playing') {
        if (e.key === 'Enter') {
          e.preventDefault();
          startNewGame();
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }

      if (e.key.length === 1) {
        const hira = katakanaToHiragana(e.key);
        if (isPlayableKana(hira)) {
          e.preventDefault();
          setRomajiBuffer('');
          appendKana(hira);
          return;
        }

        if (/^[a-zA-Z'-]$/.test(e.key)) {
          e.preventDefault();
          if (currentInput.length >= WORD_LENGTH && romajiBuffer === '') return;

          const step = feedRomajiKey(romajiBuffer, e.key);
          if (step.emitted) {
            const emittedChars = Array.from(step.emitted);
            const remainingSpace = WORD_LENGTH - currentInput.length;
            if (remainingSpace > 0) {
              const nextChars = [
                ...currentInput,
                ...emittedChars.slice(0, remainingSpace),
              ];
              const nextBuf = nextChars.length >= WORD_LENGTH ? '' : step.buffer;
              setCurrentInput(nextChars);
              setRomajiBuffer(nextBuf);
              setDirectText(nextChars.join('') + nextBuf);
            }
          } else {
            setRomajiBuffer(step.buffer);
            setDirectText(currentInput.join('') + step.buffer);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    helpOpen,
    confirmRevealOpen,
    status,
    currentInput.length,
    romajiBuffer,
    appendKana,
    handleBackspace,
    handleSubmit,
    startNewGame,
  ]);

  const keyStatuses = useMemo(() => buildKeyboardStatuses(guesses), [guesses]);

  if (loading) {
    return <div className="state-box">正在加载 4 假名日语词库...</div>;
  }

  if (error || !target) {
    return (
      <div className="state-box">
        <p style={{ margin: '0 0 8px', fontWeight: 600 }}>暂时无法加载词库</p>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
          {error ?? '请检查 public/data/kotoba/dictionary.json 是否存在。'}
        </p>
      </div>
    );
  }

  const activeRowIndex = guesses.length;
  const rowsLeft = [0, 1, 2, 3, 4];
  const rowsRight = [5, 6, 7, 8, 9];

  const renderRow = (rowIdx: number) => {
    const evaluated = guesses[rowIdx];
    const isCurrent = status === 'playing' && rowIdx === activeRowIndex;
    const isShaking = isCurrent && shakeRow;

    return (
      <div
        key={rowIdx}
        className={`kotoba-row ${isShaking ? 'is-shaking' : ''}`}
        onAnimationEnd={() => {
          if (isShaking) setShakeRow(false);
        }}
      >
        <span className="kotoba-row-num">{rowIdx + 1}</span>
        {Array.from({ length: WORD_LENGTH }).map((_, colIdx) => {
          if (evaluated) {
            const tile = evaluated[colIdx];
            const hintMeta = getHintMeta(tile);
            return (
              <div
                key={colIdx}
                className={`kotoba-tile is-${tile.status}`}
                title={hintMeta?.title}
              >
                <span className="kotoba-tile-char">{tile.char}</span>
                {hintMeta && (
                  <span className={`kotoba-hint-badge ${hintMeta.cls}`} aria-label={hintMeta.title}>
                    {hintMeta.symbol}
                  </span>
                )}
              </div>
            );
          }

          if (isCurrent) {
            const char = currentInput[colIdx] ?? '';
            const isActiveSlot = colIdx === currentInput.length;
            const showRomaji = isActiveSlot && romajiBuffer.length > 0;
            return (
              <div
                key={colIdx}
                className={`kotoba-tile ${char ? 'is-filled' : ''} ${
                  isActiveSlot ? 'is-cursor' : ''
                }`}
              >
                {char ? (
                  <span className="kotoba-tile-char">{char}</span>
                ) : showRomaji ? (
                  <span className="kotoba-romaji-draft">{romajiBuffer}</span>
                ) : null}
              </div>
            );
          }

          return <div key={colIdx} className="kotoba-tile is-empty" />;
        })}
      </div>
    );
  };

  const renderKanaKey = (kana: string | null, keyIdx: number) => {
    if (!kana) {
      return <div key={keyIdx} className="kotoba-key-spacer" aria-hidden="true" />;
    }
    const st = keyStatuses[kana];
    return (
      <button
        key={kana}
        type="button"
        className={`kotoba-key ${st ? `is-${st}` : ''}`}
        onClick={() => {
          setRomajiBuffer('');
          appendKana(kana);
        }}
      >
        {kana}
      </button>
    );
  };

  return (
    <div className="kotoba-page">
      <header className="mad-header kotoba-header">
        <div className="mad-header-main">
          <div className="mad-eyebrow">
            <span className="eyebrow-diamond" aria-hidden="true" />
            <span>言葉で遊べ</span>
          </div>
          <h1 className="mad-title">言葉で遊べ</h1>
          <div className="mint-divider mint-divider-compact" aria-hidden="true">
            <span className="mint-pill-dark" />
            <span className="mint-pill-lime" />
            <span className="mint-stars">✦ ✦ ✦</span>
            <span className="mint-hairline" />
          </div>
        </div>

        <div className="mad-actions">
          <button type="button" className="btn" onClick={() => setHelpOpen(true)}>
            <HelpCircle size={15} />
            <span>规则提示</span>
          </button>
          {status === 'playing' && (
            <button type="button" className="btn" onClick={() => setConfirmRevealOpen(true)}>
              <Eye size={15} />
              <span>查看答案</span>
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => startNewGame()}>
            <RefreshCw size={14} />
            <span>换一题</span>
          </button>
        </div>
      </header>

      {/* Inline Toast */}
      <div className="kotoba-toast-slot" aria-live="assertive">
        {toast && <div className="kotoba-toast">{toast}</div>}
      </div>

      {/* Round Result Banner (Win / Reveal) */}
      {status !== 'playing' && (
        <section
          className={`kotoba-result-banner ${status === 'won' ? 'is-won' : 'is-lost'}`}
          aria-live="polite"
        >
          <div className="kotoba-result-info">
            <div className="kotoba-result-badge">
              {status === 'won' ? `第 ${guesses.length} 次猜中` : '本题答案'}
            </div>
            <div className="kotoba-result-word">
              <span className="kotoba-answer-kana">{target.reading}</span>
              {target.display !== target.reading && (
                <span className="kotoba-answer-kanji">{target.display}</span>
              )}
            </div>
            <div className="kotoba-result-gloss">{target.gloss}</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => startNewGame()}>
            <span>下一题</span>
            <ArrowRight size={15} />
          </button>
        </section>
      )}

      {/* 6 + 6 Side-by-Side Board */}
      <section className="panel kotoba-board-panel" aria-label="猜词棋盘">
        <div className="kotoba-board">
          <div className="kotoba-col">{rowsLeft.map(renderRow)}</div>
          <div className="kotoba-col">{rowsRight.map(renderRow)}</div>
        </div>

        {/* Always-visible compact legend strip */}
        <div className="kotoba-legend-bar" aria-label="提示符号说明">
          <span className="kotoba-legend-item">
            <i className="legend-dot is-correct" />
            全对
          </span>
          <span className="kotoba-legend-item">
            <i className="legend-dot is-present" />
            换位
          </span>
          <span className="kotoba-legend-item">
            <span className="legend-sym hint-close">◎</span>
            同位浊/小
          </span>
          <span className="kotoba-legend-item">
            <span className="legend-sym hint-consonant">↕</span>
            同行辅音
          </span>
          <span className="kotoba-legend-item">
            <span className="legend-sym hint-vowel">↔</span>
            同段元音
          </span>
          <span className="kotoba-legend-item">
            <span className="legend-sym hint-elsewhere">○</span>
            他处浊/小
          </span>
        </div>
      </section>

      {/* Native Mobile / Desktop IME Direct Input Bar */}
      {status === 'playing' && (
        <form className="panel kotoba-direct-bar" onSubmit={handleDirectFormSubmit}>
          <input
            ref={directInputRef}
            type="text"
            className="kotoba-direct-input"
            value={directText}
            onChange={handleDirectChange}
            onCompositionStart={handleDirectCompositionStart}
            onCompositionEnd={handleDirectCompositionEnd}
            placeholder="输入 4 个假名（平/片假名或罗马音），或点击下方假名键盘"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="输入法直输假名"
          />
          <button type="submit" className="btn btn-primary kotoba-direct-submit">
            <CornerDownLeft size={15} />
            <span>提交</span>
          </button>
        </form>
      )}

      {/* Unified All-Kana Single-Page Keyboard (No Tabs / No Modifier Toggles) */}
      <section className="panel kotoba-kbd-panel" aria-label="全假名键盘">
        <div className="kotoba-kbd-unified">
          <div className="kotoba-kbd-grid is-basic-grid">
            {BASIC_KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="kotoba-kbd-row">
                {row.map((kana, cIdx) => renderKanaKey(kana, cIdx))}
              </div>
            ))}
          </div>

          <div className="kotoba-kbd-divider" aria-hidden="true" />

          <div className="kotoba-kbd-grid is-variant-grid">
            {VARIANT_KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="kotoba-kbd-row">
                {row.map((kana, cIdx) => renderKanaKey(kana, cIdx))}
              </div>
            ))}
          </div>
        </div>

        <div className="kotoba-kbd-footer">
          <div className="kotoba-kbd-actions">
            <button
              type="button"
              className="kotoba-action-key is-del"
              onClick={handleBackspace}
              aria-label="退格删除"
            >
              <Delete size={16} />
              <span>删除</span>
            </button>
            <button
              type="button"
              className="kotoba-action-key is-enter"
              onClick={handleSubmit}
            >
              <CornerDownLeft size={16} />
              <span>提交</span>
            </button>
          </div>
        </div>
      </section>

      {/* Confirm Reveal Modal */}
      {confirmRevealOpen && (
        <div
          className="modal-overlay"
          onClick={() => setConfirmRevealOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="确认查看答案"
        >
          <div
            className="modal-card kotoba-confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-header">
              <h2 className="panel-title">确认查看答案？</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirmRevealOpen(false)}
                aria-label="取消"
              >
                <X size={16} />
              </button>
            </div>
            <div className="kotoba-confirm-body">
              <p>查看答案将结束本局并直接公布本题谜底。</p>
              <div className="kotoba-confirm-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setConfirmRevealOpen(false)}
                >
                  取消
                </button>
                <button type="button" className="btn btn-primary" onClick={confirmRevealAnswer}>
                  确认查看
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {helpOpen && (
        <div
          className="modal-overlay"
          onClick={() => setHelpOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="玩法说明"
        >
          <div className="modal-card kotoba-help-modal" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h2 className="panel-title">言葉で遊べ · 规则与提示</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setHelpOpen(false)}
                aria-label="关闭说明"
              >
                <X size={16} />
              </button>
            </div>
            <div className="kotoba-help-body">
              <p>
                在 <strong>10 次机会</strong>内猜出一个 <strong>4 个假名</strong>（含长音
                <code>ー</code>、促音 <code>っ</code>、拗音）组成的日语词，答完即可无限切换下一题。
              </p>
              <p>
                每次猜测必须完全符合之前揭示的<strong>所有正反提示</strong>（包括 🟩、🟨、⬜ 排除，以及{' '}
                <code>◎</code>、<code>↕</code>、<code>↔</code>、<code>○</code> 的出现与未出现排除）。
              </p>
              <ul className="kotoba-help-list">
                <li>
                  <span className="kotoba-mini-tile is-correct">あ</span>
                  <span>假名与位置完全正确。</span>
                </li>
                <li>
                  <span className="kotoba-mini-tile is-present">い</span>
                  <span>谜底包含此假名，但位置不同。</span>
                </li>
                <li>
                  <span className="kotoba-mini-tile is-absent">う</span>
                  <span>谜底不包含此假名。</span>
                </li>
                <li>
                  <span className="kotoba-mini-badge hint-close">◎</span>
                  <span>
                    <strong>同位清浊 / 大小相近</strong>：例如猜了 <code>た</code> 但该位是{' '}
                    <code>だ</code>，或猜了 <code>つ</code> 但该位是 <code>っ</code>。
                  </span>
                </li>
                <li>
                  <span className="kotoba-mini-badge hint-consonant">↕</span>
                  <span>
                    <strong>同位同行辅音</strong>：该位假名同属五十音同一行（如 <code>か</code> 行）。
                  </span>
                </li>
                <li>
                  <span className="kotoba-mini-badge hint-vowel">↔</span>
                  <span>
                    <strong>同位同段元音</strong>：该位假名同属五十音同一段（如 <code>あ</code> 段）。
                  </span>
                </li>
                <li>
                  <span className="kotoba-mini-badge hint-elsewhere">○</span>
                  <span>
                    <strong>他处清浊 / 大小变体</strong>：该假名虽未直接命中，但谜底其他位置存在其浊音或小假名变体。
                  </span>
                </li>
              </ul>
              <p className="kotoba-help-tip">
                <strong>输入小技巧</strong>：没装日语输入法也能直接用电脑键盘打罗马音（如{' '}
                <code>asagao</code> → <code>あさがお</code>、<code>ko-hi-</code> →{' '}
                <code>こーひー</code>、<code>gakkou</code> → <code>がっこう</code>、<code>nn</code> →{' '}
                <code>ん</code>），或直接点击下方全假名键盘。
              </p>
              <p className="kotoba-help-credit">
                词库基于 JMdict (EDRDG, CC-BY-SA 4.0) 与 JLPT N5–N1 常用词表离线精选，共收录{' '}
                {answers.length} 个常用出题词与 {validSet.size} 个合法校验词。
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
