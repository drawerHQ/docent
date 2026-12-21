import { registerControl } from "@drawerhq/docent-core";
import { type ReactElement, useEffect, useRef } from "react";

const MAP_IDS = Array.from({ length: 50 }, (_, i) => `map.ctrl.${i}`);

export function PerfMap(): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const positions = useRef(
    MAP_IDS.map((_, i) => ({
      x: 40 + (i % 10) * 70,
      y: 40 + Math.floor(i / 10) * 50,
    })),
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return () => {};
    }
    const root = canvas.parentElement ?? canvas;
    const cleanups = MAP_IDS.map((id, index) => {
      const pos = positions.current[index];
      if (!pos) {
        return () => {};
      }
      return registerControl({
        id,
        element: root,
        getRect: () => ({
          left: canvas.offsetLeft + pos.x,
          top: canvas.offsetTop + pos.y,
          width: 24,
          height: 24,
        }),
      });
    });
    let frame = 0;
    let raf = 0;
    const draw = () => {
      frame += 1;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#e8f4ff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < positions.current.length; i += 1) {
          const p = positions.current[i];
          if (!p) {
            continue;
          }
          p.x += Math.sin(frame / 20 + i) * 2;
          p.y += Math.cos(frame / 25 + i) * 2;
          ctx.fillStyle = "#0078ff";
          ctx.fillRect(p.x, p.y, 24, 24);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      for (const off of cleanups) {
        off();
      }
    };
  }, []);

  useEffect(() => {
    const churn: HTMLElement[] = [];
    for (let i = 0; i < 200; i += 1) {
      const el = document.createElement("span");
      el.className = "churn";
      el.textContent = String(i);
      churn.push(el);
    }
    const host = document.getElementById("churn-host");
    if (host) {
      host.append(...churn);
    }
    const timer = setInterval(() => {
      for (const el of churn) {
        el.classList.toggle("on");
        el.style.opacity = el.classList.contains("on") ? "0.9" : "0.7";
      }
    }, 100);
    return () => {
      clearInterval(timer);
      for (const el of churn) {
        el.remove();
      }
    };
  }, []);

  return (
    <div style={{ fontFamily: "system-ui", padding: 8 }}>
      <canvas
        ref={canvasRef}
        width={760}
        height={420}
        style={{ border: "1px solid #ccc", display: "block" }}
      />
      <div id="churn-host" style={{ display: "none" }} />
    </div>
  );
}
