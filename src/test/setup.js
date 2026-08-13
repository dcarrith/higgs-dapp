import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Global Canvas 2D Mock for jsdom
if (typeof window !== 'undefined') {
  if (!window.scrollTo) {
    window.scrollTo = vi.fn();
  }
  if (!window.ResizeObserver) {
    window.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  HTMLCanvasElement.prototype.getContext = vi.fn().mockImplementation(() => ({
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
  }));

  window.requestAnimationFrame = vi.fn().mockImplementation((cb) => {
    return setTimeout(cb, 0);
  });
  window.cancelAnimationFrame = vi.fn().mockImplementation((id) => {
    clearTimeout(id);
  });
}
