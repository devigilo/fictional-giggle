"use client";

import { useEffect, useState } from "react";

export default function DraftBeat() {
  const [providers, setProviders] = useState([]);
  const [defaultProvider, setDefaultProvider] = useState("openai");
  const [provider, setProvider] = useState("openai");
  const [history, setHistory] = useState([]);
  const [turn, setTurn] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/providers");
        const data = await res.json();
        if (cancelled) return;
        setProviders(data.providers || []);
        setDefaultProvider(data.defaultProvider || "openai");
        setProvider(data.defaultProvider || "openai");
      } catch (err) {
        if (!cancelled) setError("Could not load providers.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function requestTurn({ nextHistory, choice, nextProvider }) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: nextProvider || provider,
          history: nextHistory,
          choice,
        }),
      });
      if (!res.ok) throw new Error(`Turn failed (${res.status})`);
      const data = await res.json();
      setTurn(data.turn);
      setMeta({
        provider: data.provider,
        usedFallback: data.usedFallback,
        notice: data.notice,
      });
      setHistory([
        ...nextHistory,
        {
          body: data.turn.body,
          meta: data.turn.meta,
          choiceLabel: choice?.label || null,
          choiceId: choice?.id || null,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!providers.length || turn || loading) return;
    requestTurn({ nextHistory: [], choice: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providers]);

  function onChoose(choice) {
    if (loading) return;
    if (choice.id === "restart" || /opening again/i.test(choice.label)) {
      setHistory([]);
      requestTurn({ nextHistory: [], choice: null });
      return;
    }
    requestTurn({ nextHistory: history, choice });
  }

  function onProviderChange(e) {
    const next = e.target.value;
    setProvider(next);
    setHistory([]);
    setTurn(null);
    requestTurn({ nextHistory: [], choice: null, nextProvider: next });
  }

  const selected = providers.find((p) => p.id === provider);

  return (
    <div className="draft-shell">
      <div className="draft-rail">
        <span className="draft-mode">Author as player</span>
        <label className="provider-pick">
          <span className="provider-label">LLM</span>
          <select
            value={provider}
            onChange={onProviderChange}
            disabled={loading || !providers.length}
            aria-label="LLM provider"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
                {p.isDefault ? " · default" : ""}
                {!p.configured && p.id !== "mock" ? " · key unset" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="provider-status" role="status">
        {meta?.provider ? (
          <>
            Selected{" "}
            <strong>
              {selected?.label || provider}
              {provider === defaultProvider ? " · default" : ""}
            </strong>
            {meta.usedFallback ? (
              <>
                {" "}
                · answering via <strong>{meta.provider.label}</strong>
              </>
            ) : (
              <> · {meta.provider.model}</>
            )}
            {meta.notice ? (
              <span className="provider-notice"> — {meta.notice}</span>
            ) : null}
          </>
        ) : (
          "Loading providers…"
        )}
      </p>

      <div className="stage" aria-live="polite">
        {error ? <p className="error-line">{error}</p> : null}
        {loading && !turn ? (
          <p className="meta">Generating opening beat…</p>
        ) : null}
        {turn ? (
          <div className={`passage${loading ? " is-loading" : ""}`}>
            <p className="meta">{turn.meta}</p>
            {turn.body.map((paragraph, index) => (
              <p
                key={`${turn.meta}-${index}`}
                className={
                  index === turn.body.length - 1 && history.length > 1
                    ? "muted"
                    : undefined
                }
              >
                {paragraph}
              </p>
            ))}
            <div className="choices">
              {turn.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  className="btn choice"
                  disabled={loading}
                  onClick={() => onChoose(choice)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
            {loading ? <p className="meta loading-hint">Answering in play…</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
