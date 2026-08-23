import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ParticleRichTextEditor from './ParticleRichTextEditor';

function stubExecCommand() {
  const exec = vi.fn(() => true);
  document.execCommand = exec;
  return exec;
}

describe('ParticleRichTextEditor', () => {
  it('renders initial markdown as formatted HTML', () => {
    render(<ParticleRichTextEditor value={'# Abstract\n\nSome **bold** text.'} onChange={() => {}} />);
    const surface = screen.getByTestId('editor-surface');
    expect(surface.innerHTML).toContain('<h1>Abstract</h1>');
    expect(surface.innerHTML).toContain('<strong>bold</strong>');
  });

  it('notifies the parent with the new HTML when content changes', () => {
    const onChange = vi.fn();
    render(<ParticleRichTextEditor value="" onChange={onChange} />);
    fireEvent.input(screen.getByTestId('editor-surface'), { target: { innerHTML: '<p>Hello world</p>' } });
    expect(onChange).toHaveBeenCalledWith('<p>Hello world</p>');
  });

  it('applies bold formatting through execCommand', () => {
    const exec = stubExecCommand();
    const { unmount } = render(<ParticleRichTextEditor value="" onChange={() => {}} />);
    fireEvent.click(screen.getByTestId('editor-bold'));
    expect(exec).toHaveBeenCalledWith('bold', false, null);
    unmount();
    delete document.execCommand;
  });

  it('switches heading level via formatBlock', () => {
    const exec = stubExecCommand();
    const { unmount } = render(<ParticleRichTextEditor value="" onChange={() => {}} />);
    fireEvent.click(screen.getByTestId('editor-h2'));
    expect(exec).toHaveBeenCalledWith('formatBlock', false, '<h2>');
    unmount();
    delete document.execCommand;
  });

  it('normalizes a bare domain to https when inserting a link', () => {
    const exec = stubExecCommand();
    const { unmount } = render(<ParticleRichTextEditor value="" onChange={() => {}} />);
    fireEvent.click(screen.getByTestId('editor-link'));
    fireEvent.change(screen.getByTestId('editor-link-input'), { target: { value: 'example.com' } });
    fireEvent.click(screen.getByTestId('editor-link-apply'));
    expect(exec).toHaveBeenCalledWith('createLink', false, 'https://example.com');
    expect(screen.queryByTestId('editor-link-input')).not.toBeInTheDocument();
    unmount();
    delete document.execCommand;
  });

  it('tracks the live word count from editor text', () => {
    render(<ParticleRichTextEditor value="" onChange={() => {}} />);
    const words = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');
    fireEvent.input(screen.getByTestId('editor-surface'), { target: { innerHTML: `<p>${words}</p>` } });
    expect(screen.getByText('200 words')).toBeInTheDocument();
    expect(screen.getByText('1 min read')).toBeInTheDocument();
  });
});
