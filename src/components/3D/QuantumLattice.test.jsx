import { render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import QuantumLattice, { MatrixLattice } from './QuantumLattice';
import { Canvas } from '@react-three/fiber';

describe('QuantumLattice Component', () => {
  let mockContext;

  beforeEach(() => {
    mockContext = {
      clearRect: vi.fn(),
      createRadialGradient: vi.fn().mockImplementation(() => ({
        addColorStop: vi.fn()
      })),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      shadowColor: '',
      shadowBlur: 0
    };

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((type) => {
      if (type === 'webgl' || type === 'experimental-webgl') {
        return null; // Force fallback canvas in jsdom test env
      }
      return mockContext;
    });
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(123);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders fallback canvas element when WebGL context is not available', () => {
    const { container } = render(<QuantumLattice />);
    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(mockContext.clearRect).toHaveBeenCalled();
    expect(mockContext.fillRect).toHaveBeenCalled();
    expect(window.requestAnimationFrame).toHaveBeenCalled();
  });

  it('renders MatrixLattice Three.js component', () => {
    const { container } = render(
      <Canvas>
        <MatrixLattice />
      </Canvas>
    );
    expect(container).not.toBeNull();
  });

  it('handles window scroll and resize events on fallback canvas', () => {
    const { container } = render(<QuantumLattice />);

    window.scrollY = 5000;
    window.dispatchEvent(new Event('scroll'));

    window.innerWidth = 1200;
    window.innerHeight = 800;
    window.dispatchEvent(new Event('resize'));

    const canvas = container.querySelector('canvas');
    expect(canvas.width).toBe(1200);
    expect(canvas.height).toBe(800);
  });

  it('handles null canvas 2D context gracefully', () => {
    HTMLCanvasElement.prototype.getContext.mockReturnValue(null);
    expect(() => render(<QuantumLattice />)).not.toThrow();
  });

  it('cleans up event listeners and animation frame on unmount', () => {
    const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<QuantumLattice />);

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(123);
  });

  it('releases the temporary WebGL probe context via WEBGL_lose_context to avoid leaking Chrome GPU contexts', () => {
    const loseContextSpy = vi.fn();
    HTMLCanvasElement.prototype.getContext.mockImplementation((type) => {
      if (type === 'webgl') {
        return {
          getExtension: (ext) => (ext === 'WEBGL_lose_context' ? { loseContext: loseContextSpy } : null)
        };
      }
      return mockContext;
    });

    // Note: Canvas is mocked by @react-three/fiber in jsdom or may fail gracefully; probe runs in useEffect
    try {
      render(<QuantumLattice />);
    } catch {
      // Ignore R3F WebGLRenderer init inside jsdom
    }
    expect(loseContextSpy).toHaveBeenCalledTimes(1);
  });
});
