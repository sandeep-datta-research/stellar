import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/AudioEngine';

interface VisualizerProps {
  isPlaying: boolean;
  height?: number;
  barCount?: number;
  color?: string;
}

export const Visualizer: React.FC<VisualizerProps> = ({
  isPlaying,
  height = 72,
  barCount = 42,
  color = '#ffffff',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = new Uint8Array(new ArrayBuffer(128));
    let raf = 0;

    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth || 300;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const hasReal = audioEngine.getAnalyserData(data);
      const gap = 3;
      const barW = Math.max(2, (width - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        let v = 0;
        if (hasReal && isPlaying) {
          const idx = Math.floor((i / barCount) * 72);
          v = data[idx] / 255;
        }
        // Subtle idle breathe when paused or CORS-tainted stream
        if (v < 0.02) {
          const wave = Math.sin(t * 0.0022 + i * 0.34) * 0.5 + 0.5;
          v = isPlaying ? 0.14 + wave * 0.36 : 0.06 + wave * 0.06;
        }
        const bh = Math.max(4, v * (height - 8));
        const x = i * (barW + gap);
        const y = (height - bh) / 2;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.25 + v * 0.72;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, bh, 999);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, height, barCount, color]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: `${height}px`, display: 'block' }}
    />
  );
};
