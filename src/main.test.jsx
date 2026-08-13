import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ReactDOM from 'react-dom/client';

describe('main.jsx entry point', () => {
  it('renders App into root element via ReactDOM.createRoot', async () => {
    const rootDiv = document.createElement('div');
    rootDiv.id = 'root';
    document.body.appendChild(rootDiv);

    const renderMock = vi.fn();
    const createRootSpy = vi.spyOn(ReactDOM, 'createRoot').mockReturnValue({
      render: renderMock
    });

    await import('./main.jsx');

    expect(createRootSpy).toHaveBeenCalledWith(rootDiv);
    expect(renderMock).toHaveBeenCalled();
  });
});
