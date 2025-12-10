import { useEffect, useRef, useState } from "react";

export default function App() {
  const canvasRef = useRef(null);

  // UI states (user controls)
  const [gravX, setGravX] = useState(0);    // gravity arah X (local frame)
  const [gravY, setGravY] = useState(0.2);  // gravity arah Y (local frame)
  const [speedScale, setSpeedScale] = useState(1); // time scale / speed multiplier

  // refs so physics loop bisa baca live tanpa rerender ulang
  const gravXRef = useRef(gravX);
  const gravYRef = useRef(gravY);
  const speedRef = useRef(speedScale);

  useEffect(() => { gravXRef.current = gravX; }, [gravX]);
  useEffect(() => { gravYRef.current = gravY; }, [gravY]);
  useEffect(() => { speedRef.current = speedScale; }, [speedScale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    // container box
    const box = {
      cx: canvas.width / 2,
      cy: canvas.height / 2,
      size: Math.min(canvas.width, canvas.height) / 2,
      half: 0,
      angle: 0,
      angVel: 0.01, // rotasi kotak (rad/frame)
    };
    box.half = box.size / 2;

    // dynamic body (triangle) in LOCAL coords
    const tri = {
      x: 0,
      y: 0,
      vx: 2.5,
      vy: 1.5,
      size: 28,          // side length-ish
      restitution: 0.9,  // bounciness
      friction: 0.995,   // air drag
      mass: 1,
      spin: 0,           // purely visual spin angle
      spinVel: 0.03,
    };

    // approximate bounding radius (distance from center -> corner)
    const boundR = tri.size * 0.6;

    function physicsStep() {
      // read current control values
      const dtScale = speedRef.current;      // time scaling
      const gX = gravXRef.current;           // gravity in local frame
      const gY = gravYRef.current;

      // kotak muter terus
      box.angle += box.angVel * dtScale;

      // gravitasi di local frame
      tri.vx += gX * dtScale;
      tri.vy += gY * dtScale;

      // gaya rotasi wadah (sedikit coriolis-ish biar keliatan didorong muter)
      // ini bukan full coriolis equation fisika beneran, tapi efek visual kecil
      // arah gaya = tangensial relatif center box
      const tangentialBoost = box.angVel * 0.2;
      tri.vx += -tri.y * tangentialBoost * dtScale * 0.01;
      tri.vy +=  tri.x * tangentialBoost * dtScale * 0.01;

      // update posisi (Euler integrate)
      tri.x += tri.vx * dtScale;
      tri.y += tri.vy * dtScale;

      // tabrakan sama dinding lokal kotak
      // kanan
      if (tri.x + boundR > box.half) {
        tri.x = box.half - boundR;
        tri.vx *= -tri.restitution;
      }
      // kiri
      if (tri.x - boundR < -box.half) {
        tri.x = -box.half + boundR;
        tri.vx *= -tri.restitution;
      }
      // bawah
      if (tri.y + boundR > box.half) {
        tri.y = box.half - boundR;
        tri.vy *= -tri.restitution;
      }
      // atas
      if (tri.y - boundR < -box.half) {
        tri.y = -box.half + boundR;
        tri.vy *= -tri.restitution;
      }

      // drag/gesekan
      tri.vx *= tri.friction;
      tri.vy *= tri.friction;

      // spin purely visual
      tri.spin += tri.spinVel * dtScale;
    }

    function renderFrame() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // WORLD RENDER
      ctx.save();
      ctx.translate(box.cx, box.cy);
      ctx.rotate(box.angle);

      // kotak
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#44f";
      ctx.beginPath();
      ctx.rect(-box.half, -box.half, box.size, box.size);
      ctx.stroke();

      // crosshair bantu
      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.moveTo(-box.half, 0);
      ctx.lineTo(box.half, 0);
      ctx.moveTo(0, -box.half);
      ctx.lineTo(0, box.half);
      ctx.stroke();

      // segitiga
      ctx.save();
      ctx.translate(tri.x, tri.y);
      ctx.rotate(tri.spin); // purely visual spin
      const s = tri.size;
      const hTri = (s * Math.sqrt(3)) / 2;
      const p1 = { x: 0, y: -hTri * 2 / 3 };
      const p2 = { x: -s / 2, y: hTri / 3 };
      const p3 = { x: s / 2, y: hTri / 3 };

      // gradient isi segitiga
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      grad.addColorStop(0, "#ff9");
      grad.addColorStop(1, "#fa0");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore(); // segitiga
      ctx.restore(); // world

      // HUD
      ctx.fillStyle = "white";
      ctx.font = "12px monospace";
      ctx.fillText(
        `tri pos(local)=(${tri.x.toFixed(1)}, ${tri.y.toFixed(1)})`,
        16,
        24
      );
      ctx.fillText(
        `tri vel(local)=(${tri.vx.toFixed(2)}, ${tri.vy.toFixed(2)})`,
        16,
        40
      );
      ctx.fillText(
        `gravity=(${gravXRef.current.toFixed(2)}, ${gravYRef.current.toFixed(
          2
        )})`,
        16,
        56
      );
      ctx.fillText(
        `speedScale=${speedRef.current.toFixed(2)}`,
        16,
        72
      );
      ctx.fillText(
        `box.rot=${(box.angle % (Math.PI * 2)).toFixed(2)}`,
        16,
        88
      );
    }

    function loop() {
      physicsStep();
      renderFrame();
      requestAnimationFrame(loop);
    }

    loop();

    return () => {
      window.removeEventListener("resize", resize);
    };
  }, []);

  // UI overlay for controls (simple div with sliders)
  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        background:
          "radial-gradient(circle at center, #000015 0%, #000 70%)",
        overflow: "hidden",
        color: "#fff",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
        }}
      />

      {/* Control panel */}
      <div
        style={{
          position: "fixed",
          right: 12,
          top: 12,
          background: "rgba(0,0,0,0.4)",
          border: "1px solid rgba(255,255,255,0.2)",
          borderRadius: "12px",
          padding: "12px",
          width: "180px",
          fontSize: "12px",
          lineHeight: 1.4,
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
        }}
      >
        <div
          style={{
            fontSize: "10px",
            color: "rgba(255,255,255,0.6)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: "6px",
            fontWeight: 600,
          }}
        >
          Physics Control
        </div>

        <label style={{ display: "block", marginBottom: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Gravity X</span>
            <span style={{ color: "#9cf" }}>{gravX.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={gravX}
            onChange={(e) => setGravX(parseFloat(e.target.value))}
            style={{ width: "100%" }}
          />
        </label>

        <label style={{ display: "block", marginBottom: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Gravity Y</span>
            <span style={{ color: "#9cf" }}>{gravY.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={gravY}
            onChange={(e) => setGravY(parseFloat(e.target.value))}
            style={{ width: "100%" }}
          />
        </label>

        <label style={{ display: "block", marginBottom: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Speed</span>
            <span style={{ color: "#9cf" }}>{speedScale.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={3}
            step={0.1}
            value={speedScale}
            onChange={(e) => setSpeedScale(parseFloat(e.target.value))}
            style={{ width: "100%" }}
          />
        </label>

        <div
          style={{
            fontSize: "10px",
            color: "rgba(255,255,255,0.5)",
            marginTop: "6px",
          }}
        >
          Gravity works in box-local space.
          Box keeps spinning.
        </div>
      </div>
    </div>
  );
}
