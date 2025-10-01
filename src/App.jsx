import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
} from "react";

// ==========================
// Presentation Timer (React) - Fixed Version
// - Reset goes to 0:00
// - Added +10sec, +30sec, +1min buttons
// - Fixed "Time's up" text overflow
// ==========================

const FONT_STACK =
  "Pretendard, Noto Sans KR, Malgun Gothic, Apple SD Gothic Neo, Segoe UI, Roboto, Arial, sans-serif";

function formatTime(totalMs) {
  const ms = Math.max(0, totalMs);
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(1, "0")}:${String(s).padStart(2, "0")}`;
}

// --- FitText: scales font-size so text fits inside its container ---
function FitText({
  text,
  className,
  style,
  padding = 0,
  min = 32,
  max = 800,
  weight = 900,
  family = FONT_STACK,
}) {
  const boxRef = useRef(null);
  const spanRef = useRef(null);
  const [fontSize, setFontSize] = useState(120);

  // Binary search font size to fit both width & height
  const measureAndFit = useCallback(() => {
    const box = boxRef.current;
    const span = spanRef.current;
    if (!box || !span) return;

    const boxW = Math.max(0, box.clientWidth - padding * 2);
    const boxH = Math.max(0, box.clientHeight - padding * 2);
    if (boxW <= 0 || boxH <= 0) return;

    let lo = min;
    let hi = max;
    let best = min;

    // Apply font styles while measuring
    span.style.fontWeight = String(weight);
    span.style.fontFamily = family;
    span.style.whiteSpace = "nowrap";

    for (let i = 0; i < 20; i++) {
      const mid = Math.floor((lo + hi) / 2);
      span.style.fontSize = `${mid}px`;
      const w = span.scrollWidth;
      const h = span.scrollHeight;
      if (w <= boxW && h <= boxH) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    setFontSize(best);
  }, [padding, min, max, weight, family, text]);

  // Re-measure on mount, text change, and resize
  useLayoutEffect(() => {
    measureAndFit();
  }, [measureAndFit]);
  useEffect(() => {
    if (!boxRef.current) return;
    const ro = new ResizeObserver(measureAndFit);
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [measureAndFit]);

  return (
    <div
      ref={boxRef}
      className={className}
      style={{ position: "relative", width: "100%", height: "100%", ...style }}
    >
      <span
        ref={spanRef}
        style={{
          position: "absolute",
          inset: padding,
          display: "grid",
          placeItems: "center",
          textAlign: "center",
          fontSize,
          fontWeight: weight,
          fontFamily: family,
          lineHeight: 1,
          userSelect: "none",
          width: `calc(100% - ${padding * 2}px)`,
          height: `calc(100% - ${padding * 2}px)`,
        }}
      >
        {text}
      </span>
    </div>
  );
}

export default function PresentationTimer() {
  const PRESETS = useMemo(
    () => [
      { label: "3 min", ms: 3 * 60 * 1000, key: "3" },
      { label: "5 min", ms: 5 * 60 * 1000, key: "5" },
      { label: "10 min", ms: 10 * 60 * 1000, key: "0" },
    ],
    []
  );

  const [duration, setDuration] = useState(PRESETS[0].ms);
  const [remaining, setRemaining] = useState(PRESETS[0].ms);
  const [running, setRunning] = useState(false);
  const [lastTick, setLastTick] = useState(null);
  const rafRef = useRef(null);
  const containerRef = useRef(null);
  const [customMinutes, setCustomMinutes] = useState("");

  const reset = useCallback(() => {
    setDuration(0);
    setRemaining(0);
    setRunning(false);
    setLastTick(null);
  }, []);

  const setPreset = useCallback((ms) => {
    setDuration(ms);
    setRemaining(ms);
    setRunning(false);
    setLastTick(null);
  }, []);

  const addTime = useCallback((ms) => {
    setDuration((d) => d + ms);
    setRemaining((r) => r + ms);
  }, []);

  const tick = useCallback(
    (ts) => {
      if (!running) return;
      if (lastTick == null) {
        setLastTick(ts);
      } else {
        const dt = ts - lastTick;
        setLastTick(ts);
        setRemaining((r) => {
          const next = r - dt;
          if (next <= 0) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
            setRunning(false);
            return 0;
          }
          return next;
        });
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    [running, lastTick]
  );

  useEffect(() => {
    if (running) {
      rafRef.current = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafRef.current);
    }
  }, [running, tick]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        setRunning((v) => !v);
        setLastTick(null);
      } else if (e.key === "r" || e.key === "R") {
        reset();
      } else if (["3", "5", "0"].includes(e.key)) {
        const preset = PRESETS.find((p) => p.key === e.key);
        if (preset) setPreset(preset.ms);
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [PRESETS, reset, setPreset]);

  const toggle = useCallback(() => {
    if (remaining <= 0 && duration > 0) setRemaining(duration);
    setRunning((v) => !v);
    setLastTick(null);
  }, [remaining, duration]);

  const toggleFullscreen = useCallback(async () => {
    try {
      const root = containerRef.current ?? document.documentElement;
      if (!document.fullscreenElement) {
        // Try different fullscreen methods for browser compatibility
        if (root.requestFullscreen) {
          await root.requestFullscreen();
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        } else if (root.mozRequestFullScreen) {
          await root.mozRequestFullScreen();
        } else if (root.msRequestFullscreen) {
          await root.msRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          await document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          await document.msExitFullscreen();
        }
      }
    } catch (err) {
      console.warn("Fullscreen not supported or blocked:", err);
    }
  }, []);

  const colors = useMemo(() => {
    // Time's up state (timer ran out)
    if (remaining <= 0 && duration > 0)
      return { bg: "#581c87", ring: "#d8b4fe" };

    // Reset state (0:00 with no duration set)
    if (duration === 0) return { bg: "#065f46", ring: "#a7f3d0" };

    // Active timer color states
    const secs = Math.ceil(remaining / 1000);
    if (secs <= 30) return { bg: "#b91c1c", ring: "#fecaca" };
    if (secs <= 60) return { bg: "#d97706", ring: "#fde68a" };
    return { bg: "#065f46", ring: "#a7f3d0" };
  }, [remaining, duration]);

  const progress =
    duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0;

  const applyCustomMinutes = () => {
    const n = Number(customMinutes);
    if (!Number.isFinite(n) || n <= 0) return;
    setPreset(Math.round(n * 60 * 1000));
  };

  const styles = {
    app: {
      position: "fixed",
      inset: 0,
      width: "100vw",
      height: "100vh",
      color: "#fff",
      backgroundColor: colors.bg,
      fontFamily: FONT_STACK,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      transition: "background-color .3s ease",
      overflow: "hidden",
    },
    controls: {
      position: "absolute",
      top: 12,
      left: 12,
      right: 12,
      display: "flex",
      flexWrap: "wrap",
      gap: 8,
      alignItems: "center",
      justifyContent: "flex-start",
    },
    btn: {
      border: 0,
      borderRadius: 12,
      padding: "8px 12px",
      background: "rgba(255,255,255,0.2)",
      color: "#fff",
      cursor: "pointer",
      fontSize: "14px",
      fontWeight: 500,
    },
    input: {
      background: "transparent",
      border: "1px solid rgba(255,255,255,0.35)",
      borderRadius: 10,
      padding: "8px 10px",
      color: "#fff",
      width: 120,
      outline: "none",
    },
    frame: {
      border: `12px solid ${colors.ring}`,
      borderRadius: 32,
      padding: 16,
      background: "rgba(0,0,0,0.2)",
      width: "min(92vw, 1400px)",
      height: "min(80vh, 800px)",
      boxSizing: "border-box",
      display: "grid",
      placeItems: "center",
    },
    fitBox: { width: "100%", height: "100%" },
    progress: {
      position: "absolute",
      bottom: 0,
      left: 0,
      height: 8,
      width: "100vw",
      background: "rgba(255,255,255,0.15)",
    },
    bar: {
      height: "100%",
      width: `${progress * 100}%`,
      background: "#fff",
      transition: "width .1s linear",
    },
  };

  const mainText =
    remaining <= 0 && duration > 0 ? "Time's up" : formatTime(remaining);

  return (
    <div ref={containerRef} style={styles.app}>
      <style>{`
        html, body, #root { height: 100%; margin: 0; background: #000; }
        @keyframes blink { 50% { opacity: 0; } }
        .timesup { animation: blink 1s steps(2, start) infinite; }
      `}</style>

      {/* Controls (top-left) */}
      <div style={styles.controls}>
        {PRESETS.map((p) => (
          <button
            key={p.ms}
            style={styles.btn}
            onClick={() => setPreset(p.ms)}
            title={`Shortcut: ${p.key}`}
          >
            {p.label}
          </button>
        ))}
        <input
          type="number"
          min={1}
          placeholder="Custom (min)"
          style={styles.input}
          value={customMinutes}
          onChange={(e) => setCustomMinutes(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") applyCustomMinutes();
          }}
        />
        <button style={styles.btn} onClick={applyCustomMinutes}>
          Set
        </button>

        {/* Time increment buttons */}
        <button style={styles.btn} onClick={() => addTime(10000)}>
          +10sec
        </button>
        <button style={styles.btn} onClick={() => addTime(30000)}>
          +30sec
        </button>
        <button style={styles.btn} onClick={() => addTime(60000)}>
          +1min
        </button>

        <button style={styles.btn} onClick={toggle} title="Space">
          {running ? "Pause" : "Start"}
        </button>
        <button style={styles.btn} onClick={reset} title="R">
          Reset
        </button>
        <button style={styles.btn} onClick={toggleFullscreen} title="F">
          Fullscreen
        </button>
      </div>

      {/* Centered frame with auto-fitting text */}
      <div style={styles.frame}>
        <FitText
          text={mainText}
          style={styles.fitBox}
          padding={24}
          min={32}
          max={900}
          weight={remaining <= 0 && duration > 0 ? 700 : 900}
          className={remaining <= 0 && duration > 0 ? "timesup" : "timer"}
        />
      </div>

      {/* Progress bar */}
      <div style={styles.progress}>
        <div style={styles.bar}></div>
      </div>
    </div>
  );
}
