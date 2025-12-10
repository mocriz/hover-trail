import { useEffect, useRef, useState } from "react";

export default function App() {
  const canvasRef = useRef(null);

  // UI state
  const [gravity, setGravity] = useState(0.2); // pull down
  const [rainbowMode, setRainbowMode] = useState(true);
  const [blackHoleActive, setBlackHoleActive] = useState(false);

  // black hole position
  const blackHoleRef = useRef({
    x: 0,
    y: 0,
    active: false,
  });

  // particles
  const particlesRef = useRef([]);

  // animation frame id
  const frameRef = useRef(0);

  // rainbow hue tracker
  const hueRef = useRef(0);

  // touch pinch-ish / scroll cooldown
  const lastScrollChangeRef = useRef(0);

  // init canvas + particles
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { alpha: false });

    // full screen resize handler
    function handleResize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    handleResize();
    window.addEventListener("resize", handleResize);

    // spawn initial particles ONLY if empty
    if (particlesRef.current.length === 0) {
      const w = canvas.width;
      const h = canvas.height;
      for (let i = 0; i < 200; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2 + 0.5;
        particlesRef.current.push({
          x: w / 2,
          y: h / 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() * 4 + 2,
          life: 1,
        });
      }
    }

    // physics loop
    function tick() {
      const w = canvas.width;
      const h = canvas.height;

      // nebula trail:
      // instead of full clearRect, draw translucent rect on top -> leaves trails
      if (rainbowMode) {
        ctx.fillStyle = "rgba(0,0,0,0.1)";
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.fillStyle = "rgba(0,0,0,1)";
        ctx.fillRect(0, 0, w, h);
      }

      hueRef.current += 1;
      if (hueRef.current > 360) hueRef.current = 0;

      // update + draw particles
      const G = gravity; // current gravity downwards
      const drag = 0.995; // air resistance
      const bh = blackHoleRef.current;
      const BH_STRENGTH = 1200; // how strong suck is

      for (let p of particlesRef.current) {
        // gravity pull down
        p.vy += G;

        // black hole pull (if active)
        if (bh.active) {
          const dx = bh.x - p.x;
          const dy = bh.y - p.y;
          const distSq = dx * dx + dy * dy;
          const dist = Math.sqrt(distSq) || 1;
          const force = BH_STRENGTH / distSq; // inverse square
          // cap force so it doesn't insta-teleport
          const clamped = Math.min(force, 1);
          p.vx += (dx / dist) * clamped;
          p.vy += (dy / dist) * clamped;
        }

        // apply drag
        p.vx *= drag;
        p.vy *= drag;

        // move
        p.x += p.vx;
        p.y += p.vy;

        // bounce walls
        if (p.x < 0) {
          p.x = 0;
          p.vx *= -0.8;
        } else if (p.x > w) {
          p.x = w;
          p.vx *= -0.8;
        }

        if (p.y < 0) {
          p.y = 0;
          p.vy *= -0.8;
        } else if (p.y > h) {
          p.y = h;
          p.vy *= -0.8;
        }

        // slowly fade life for glow sizing later
        p.life -= 0.002;
        if (p.life < 0) p.life = 0;
      }

      // render particles
      for (let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];

        // rainbow color shifts by index + global hue
        const hue = (hueRef.current + i * 3) % 360;
        const baseColor = rainbowMode
          ? `hsl(${hue}, 80%, 60%)`
          : "rgba(255,255,255,0.9)";

        // glow
        ctx.beginPath();
        ctx.fillStyle = baseColor;
        ctx.shadowColor = baseColor;
        ctx.shadowBlur = 20;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // black hole visual
      if (bh.active) {
        ctx.beginPath();
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 2;
        ctx.arc(bh.x, bh.y, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // swirl ring
        ctx.beginPath();
        ctx.strokeStyle = `hsl(${hueRef.current}, 80%, 70%)`;
        ctx.lineWidth = 3;
        ctx.arc(bh.x, bh.y, 45 + Math.sin(Date.now() * 0.005) * 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Don't auto-respawn particles - keep the same particles only

      frameRef.current = requestAnimationFrame(tick);
    }

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener("resize", handleResize);
    };
  }, [gravity, rainbowMode]);

  // mouse / touch handlers
  useEffect(() => {
    const canvas = canvasRef.current;

    // click/tap creates black hole WITHOUT burst particles
    function handlePointerDown(e) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX ?? e.touches?.[0]?.clientX) - rect.left;
      const y = (e.clientY ?? e.touches?.[0]?.clientY) - rect.top;

      blackHoleRef.current.x = x;
      blackHoleRef.current.y = y;
      blackHoleRef.current.active = true;
      setBlackHoleActive(true);
    }

    function handlePointerMove(e) {
      if (!blackHoleRef.current.active) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX ?? e.touches?.[0]?.clientX) - rect.left;
      const y = (e.clientY ?? e.touches?.[0]?.clientY) - rect.top;
      blackHoleRef.current.x = x;
      blackHoleRef.current.y = y;
    }

    function handlePointerUp() {
      blackHoleRef.current.active = false;
      setBlackHoleActive(false);
    }

    // scroll to adjust gravity (desktop) - NO particle spawning
    function handleWheel(e) {
      const now = Date.now();
      if (now - lastScrollChangeRef.current < 30) return; // rate limit
      lastScrollChangeRef.current = now;

      setGravity((g) => {
        let next = g + e.deltaY * 0.001; // scroll down => more gravity
        if (next > 1.5) next = 1.5;
        if (next < -1.5) next = -1.5; // negative = anti-gravity / float up
        return Number(next.toFixed(3));
      });
    }

    // mobile "two finger drag vertical" to change gravity
    // heuristic: if 2 touches, compute avg deltaY
    let prevPinchY = null;
    function handleTouchMove(e) {
      if (e.touches.length === 2) {
        const y1 = e.touches[0].clientY;
        const y2 = e.touches[1].clientY;
        const avgY = (y1 + y2) / 2;

        if (prevPinchY != null) {
          const diff = avgY - prevPinchY; // drag down => more gravity
          setGravity((g) => {
            let next = g + diff * 0.005;
            if (next > 1.5) next = 1.5;
            if (next < -1.5) next = -1.5;
            return Number(next.toFixed(3));
          });
        }
        prevPinchY = avgY;
      } else {
        prevPinchY = null;
      }

      // also feed BH drag logic
      handlePointerMove(e);
    }

    canvas.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("mousemove", handlePointerMove);
    window.addEventListener("mouseup", handlePointerUp);

    canvas.addEventListener("touchstart", handlePointerDown, { passive: false });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handlePointerUp);
    window.addEventListener("touchcancel", handlePointerUp);

    canvas.addEventListener("wheel", handleWheel, { passive: true });

    return () => {
      canvas.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("mousemove", handlePointerMove);
      window.removeEventListener("mouseup", handlePointerUp);

      canvas.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handlePointerUp);
      window.removeEventListener("touchcancel", handlePointerUp);

      canvas.removeEventListener("wheel", handleWheel);
    };
  }, []);

  // UI overlay (pure React divs)
  return (
    <div
      style={{
        backgroundColor: "#000",
        color: "#fff",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "none", // we manage touch
          cursor: blackHoleActive ? "grabbing" : "grab",
        }}
      />

      {/* HUD */}
      <div
        style={{
          position: "fixed",
          left: 12,
          top: 12,
          background: "rgba(0,0,0,0.4)",
          border: "1px solid rgba(255,255,255,0.2)",
          borderRadius: "12px",
          padding: "10px 14px",
          minWidth: "180px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.8)",
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
          fontSize: "12px",
          lineHeight: 1.4,
        }}
      >
        <div
          style={{
            fontSize: "10px",
            color: "rgba(255,255,255,0.6)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: "4px",
            fontWeight: 600,
          }}
        >
          Gravity Sandbox
        </div>

        <div style={{ fontSize: "13px", fontWeight: 500 }}>
          Gravity:{" "}
          <span
            style={{
              color:
                gravity > 0.6
                  ? "#ff4d4d"
                  : gravity < -0.4
                  ? "#4dc3ff"
                  : "#fff",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {gravity}
          </span>
        </div>

        <div style={{ fontSize: "13px", fontWeight: 500, marginTop: "4px" }}>
          Black Hole:{" "}
          <span
            style={{
              color: blackHoleActive ? "#ff4dff" : "rgba(255,255,255,0.6)",
            }}
          >
            {blackHoleActive ? "ACTIVE" : "idle"}
          </span>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "13px",
            fontWeight: 500,
            marginTop: "8px",
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={rainbowMode}
            onChange={() => setRainbowMode((v) => !v)}
            style={{ accentColor: "#9b5cff", width: "14px", height: "14px" }}
          />
          <span
            style={{
              color: rainbowMode ? "#cfa8ff" : "rgba(255,255,255,0.6)",
            }}
          >
            Nebula / Rainbow trail
          </span>
        </label>

        <div
          style={{
            fontSize: "11px",
            color: "rgba(255,255,255,0.5)",
            marginTop: "10px",
            lineHeight: 1.5,
          }}
        >
          Click or tap and hold to bend space.
          <br />
          Scroll / two-finger-drag vertical to change gravity.
        </div>
      </div>
    </div>
  );
}