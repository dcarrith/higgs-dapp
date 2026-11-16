import { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function MatrixLattice() {
  const groupRef = useRef();
  const scrollRef = useRef({ 
    targetY: 0, 
    currentY: 0, 
    targetX: 0, 
    currentX: 0,
    progressY: 0,
    progressX: 0
  });

  // Track scroll events
  useEffect(() => {
    const handleScroll = () => {
      const maxScrollY = document.documentElement.scrollHeight - window.innerHeight || 1;
      const scrollYProgress = window.scrollY / maxScrollY;
      const maxScrollX = document.documentElement.scrollWidth - window.innerWidth || 1;
      const scrollXProgress = maxScrollX > 0 ? window.scrollX / maxScrollX : 0;

      scrollRef.current.targetY = window.scrollY;
      scrollRef.current.targetX = window.scrollX;
      scrollRef.current.progressY = scrollYProgress;
      scrollRef.current.progressX = scrollXProgress;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Create 3D lattice geometry (3D matrix points + wireframe grid connections)
  const { lineGeometry, pointsGeometry } = useMemo(() => {
    const points = [];
    const linePositions = [];
    
    const gridX = 14;
    const gridY = 14;
    const gridZ = 8;
    const stepX = 3.5;
    const stepY = 3.5;
    const stepZ = 4.5;
    const offsetX = (gridX * stepX) / 2;
    const offsetY = (gridY * stepY) / 2;
    const offsetZ = (gridZ * stepZ) / 2;

    for (let x = 0; x < gridX; x++) {
      for (let y = 0; y < gridY; y++) {
        for (let z = 0; z < gridZ; z++) {
          const posX = x * stepX - offsetX;
          const posY = y * stepY - offsetY;
          const posZ = z * stepZ - offsetZ;

          points.push(posX, posY, posZ);

          // Connect along X
          if (x < gridX - 1) {
            linePositions.push(posX, posY, posZ);
            linePositions.push(posX + stepX, posY, posZ);
          }
          // Connect along Y
          if (y < gridY - 1) {
            linePositions.push(posX, posY, posZ);
            linePositions.push(posX, posY + stepY, posZ);
          }
          // Connect along Z
          if (z < gridZ - 1) {
            linePositions.push(posX, posY, posZ);
            linePositions.push(posX, posY, posZ + stepZ);
          }
        }
      }
    }

    const lGeom = new THREE.BufferGeometry();
    lGeom.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));

    const pGeom = new THREE.BufferGeometry();
    pGeom.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));

    return { lineGeometry: lGeom, pointsGeometry: pGeom };
  }, []);

  // Explicitly release Three.js GPU vertex buffers and materials on unmount
  const lineMaterialRef = useRef(null);
  const pointsMaterialRef = useRef(null);
  useEffect(() => {
    const lineMat = lineMaterialRef.current;
    const pointsMat = pointsMaterialRef.current;
    return () => {
      lineGeometry.dispose();
      pointsGeometry.dispose();
      lineMat?.dispose?.();
      pointsMat?.dispose?.();
    };
  }, [lineGeometry, pointsGeometry]);

  useFrame((state) => {
    if (!groupRef.current) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const scroll = scrollRef.current;
    // Smooth lerp scroll movements
    scroll.currentY += (scroll.targetY - scroll.currentY) * 0.06;
    scroll.currentX += (scroll.targetX - scroll.currentX) * 0.06;

    // Z-axis zoom in/out relative to Y scroll
    const zoomOffset = (scroll.currentY * 0.012) % 18;
    
    // Pan left/right relative to X scroll & smooth Y displacement
    const panX = (scroll.currentX * 0.008) - (scroll.currentY * 0.001);
    const panY = -(scroll.currentY * 0.002);

    // Apply smooth positions
    groupRef.current.position.z = zoomOffset - 12;
    groupRef.current.position.x = panX;
    groupRef.current.position.y = panY;

    // Subtle ambient 3D tilt & rotation
    groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.15) * 0.04 + (scroll.currentY * 0.0002);
    groupRef.current.rotation.y = Math.cos(state.clock.elapsedTime * 0.12) * 0.04 + (scroll.currentX * 0.0008);
  });

  return (
    <group ref={groupRef}>
      {/* Subtle wireframe matrix lattice lines */}
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial
          ref={lineMaterialRef}
          color="#8A2BE2"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>

      {/* Glowing matrix node points */}
      <points geometry={pointsGeometry}>
        <pointsMaterial
          ref={pointsMaterialRef}
          color="#00FFFF"
          size={0.10}
          transparent
          opacity={0.35}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

function FallbackCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let scrollY = window.scrollY;

    const handleScroll = () => {
      scrollY = window.scrollY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bgGradient = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, 50,
        canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height)
      );
      if (bgGradient && bgGradient.addColorStop) {
        bgGradient.addColorStop(0, 'rgba(0, 0, 51, 0.4)');
        bgGradient.addColorStop(0.6, 'rgba(5, 5, 32, 0.9)');
        bgGradient.addColorStop(1, '#050520');
        ctx.fillStyle = bgGradient;
      }
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const onResize = () => {
      resize();
      render();
    };
    window.removeEventListener('resize', resize);
    window.addEventListener('resize', onResize);

    // Paint initial gradient + schedule single animation frame (avoiding infinite 120fps redraw of static pixels)
    render();
    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full" />;
}

export default function QuantumLattice() {
  const [hasWebGL, setHasWebGL] = useState(true);

  useEffect(() => {
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
      if (!gl) {
        setHasWebGL(false);
      } else {
        // Immediately release the probe WebGL context so Chrome never holds two contexts per tab!
        gl.getExtension?.('WEBGL_lose_context')?.loseContext?.();
      }
    } catch (e) {
      setHasWebGL(false);
    }
  }, []);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
      {/* Deep space background base */}
      <div className="absolute inset-0 bg-[#050520]" />
      
      {/* 3D WebGL Canvas capped at 1.5x DPR without 4x MSAA framebuffer bloat + graceful context-loss recovery */}
      {hasWebGL ? (
        <Canvas 
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 16], fov: 55 }} 
          gl={{ antialias: false, powerPreference: 'low-power' }}
          onCreated={({ gl }) => {
            const el = gl?.domElement;
            if (el && typeof el.addEventListener === 'function') {
              el.addEventListener(
                'webglcontextlost',
                (evt) => {
                  evt.preventDefault();
                  setHasWebGL(false);
                },
                { once: true }
              );
            }
          }}
          className="w-full h-full"
        >
          <ambientLight intensity={0.5} />
          <MatrixLattice />
        </Canvas>
      ) : (
        <FallbackCanvas />
      )}
    </div>
  );
}
