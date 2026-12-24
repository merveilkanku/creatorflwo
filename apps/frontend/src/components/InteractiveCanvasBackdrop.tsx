import React, { useEffect, useRef } from 'react';

interface Point3D {
  x: number;
  y: number;
  z: number;
}

export const InteractiveCanvasBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = {
      x: width / 2,
      y: height / 2,
      targetX: width / 2,
      targetY: height / 2,
    };

    const isDesktop = window.innerWidth >= 768 && window.matchMedia('(pointer: fine)').matches;

    const handleMouseMove = (e: MouseEvent) => {
      mouse.targetX = e.clientX;
      mouse.targetY = e.clientY;
    };

    if (isDesktop) {
      window.addEventListener('mousemove', handleMouseMove);
    }

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // 3D Starfield / Depth Particles
    const starCount = isDesktop ? 110 : 50;
    const stars: Point3D[] = Array.from({ length: starCount }, () => ({
      x: (Math.random() - 0.5) * 1600,
      y: (Math.random() - 0.5) * 1200,
      z: Math.random() * 1200 + 100,
    }));

    // 3D Wireframe Polyhedron (Octahedron + Outer Cube)
    const cubeVertices: Point3D[] = [
      { x: -1, y: -1, z: -1 },
      { x: 1, y: -1, z: -1 },
      { x: 1, y: 1, z: -1 },
      { x: -1, y: 1, z: -1 },
      { x: -1, y: -1, z: 1 },
      { x: 1, y: -1, z: 1 },
      { x: 1, y: 1, z: 1 },
      { x: -1, y: 1, z: 1 },
    ];
    const cubeEdges: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const octaVertices: Point3D[] = [
      { x: 0, y: 1.45, z: 0 },
      { x: 0, y: -1.45, z: 0 },
      { x: 1.45, y: 0, z: 0 },
      { x: -1.45, y: 0, z: 0 },
      { x: 0, y: 0, z: 1.45 },
      { x: 0, y: 0, z: -1.45 },
    ];
    const octaEdges: [number, number][] = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ];

    const rotatePoint = (p: Point3D, ax: number, ay: number, az: number): Point3D => {
      // Rotate X
      let y = p.y * Math.cos(ax) - p.z * Math.sin(ax);
      let z = p.y * Math.sin(ax) + p.z * Math.cos(ax);
      let x = p.x;
      // Rotate Y
      const x2 = x * Math.cos(ay) + z * Math.sin(ay);
      const z2 = -x * Math.sin(ay) + z * Math.cos(ay);
      // Rotate Z
      const x3 = x2 * Math.cos(az) - y * Math.sin(az);
      const y3 = x2 * Math.sin(az) + y * Math.cos(az);
      return { x: x3, y: y3, z: z2 };
    };

    const project = (p: Point3D, cx: number, cy: number, scale: number, fov = 550) => {
      const dist = fov / (fov + p.z * scale + 350);
      return {
        x: cx + p.x * scale * dist,
        y: cy + p.y * scale * dist,
        scale: dist,
      };
    };

    let time = 0;

    const render = () => {
      time += 0.008;
      mouse.x += (mouse.targetX - mouse.x) * 0.05;
      mouse.y += (mouse.targetY - mouse.y) * 0.05;

      const normX = (mouse.x / width - 0.5) * 2;
      const normY = (mouse.y / height - 0.5) * 2;
      const isDark = document.documentElement.classList.contains('dark');

      ctx.clearRect(0, 0, width, height);

      // 1. 3D Depth Starfield
      const fov = 420;
      for (const s of stars) {
        s.z -= 2.2;
        if (s.z <= 20) {
          s.z = 1200;
          s.x = (Math.random() - 0.5) * 1600;
          s.y = (Math.random() - 0.5) * 1200;
        }
        const sx = (s.x - normX * 140) * (fov / s.z) + width * 0.5;
        const sy = (s.y - normY * 100) * (fov / s.z) + height * 0.45;
        const r = Math.max(0.5, (1 - s.z / 1200) * 2.4);
        const alpha = (1 - s.z / 1200) * (isDark ? 0.55 : 0.35);

        if (sx >= 0 && sx <= width && sy >= 0 && sy <= height) {
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? `rgba(244, 244, 245, ${alpha})` : `rgba(24, 24, 27, ${alpha})`;
          ctx.fill();
        }
      }

      // 2. 3D Perspective Floor Grid
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(24, 24, 27, 0.06)';
      ctx.lineWidth = 1;
      const horizon = height * 0.62 + normY * 35;
      const vanishX = width * 0.5 + normX * 110;
      const cols = 14;
      for (let i = 0; i <= cols; i++) {
        const bx = (width / cols) * i + normX * 45;
        ctx.beginPath();
        ctx.moveTo(vanishX, horizon);
        ctx.lineTo(bx, height);
        ctx.stroke();
      }
      for (let y = horizon + 18; y < height; y += (y - horizon) * 0.35 + 10) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Rotating 3D Geometric Polyhedron (Right-side & Left-side depth accents)
      const draw3DWireframe = (
        verts: Point3D[],
        edges: [number, number][],
        cx: number,
        cy: number,
        scale: number,
        ax: number,
        ay: number,
        az: number,
        stroke: string
      ) => {
        const projected = verts.map((v) => project(rotatePoint(v, ax, ay, az), cx, cy, scale));
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.2;
        for (const [a, b] of edges) {
          ctx.beginPath();
          ctx.moveTo(projected[a].x, projected[a].y);
          ctx.lineTo(projected[b].x, projected[b].y);
          ctx.stroke();
        }
        for (const pt of projected) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5 * pt.scale, 0, Math.PI * 2);
          ctx.fillStyle = stroke;
          ctx.fill();
        }
        ctx.restore();
      };

      const strokeMain = isDark ? 'rgba(220, 38, 38, 0.35)' : 'rgba(185, 28, 28, 0.25)';
      const strokeSub = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(24, 24, 27, 0.14)';

      draw3DWireframe(
        cubeVertices,
        cubeEdges,
        width * 0.84 + normX * 25,
        height * 0.32 + normY * 20,
        isDesktop ? 130 : 75,
        time + normY * 0.4,
        time * 1.2 + normX * 0.5,
        time * 0.5,
        strokeMain
      );

      draw3DWireframe(
        octaVertices,
        octaEdges,
        width * 0.14 - normX * 20,
        height * 0.42 - normY * 18,
        isDesktop ? 115 : 65,
        -time * 0.9 + normY * 0.3,
        time * 1.1 - normX * 0.4,
        time * 0.3,
        strokeSub
      );

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      if (isDesktop) {
        window.removeEventListener('mousemove', handleMouseMove);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      style={{ opacity: 0.95 }}
    />
  );
};
