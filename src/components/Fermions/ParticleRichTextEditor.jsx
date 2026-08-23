import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading2,
  Heading3,
  Pilcrow,
  Quote,
  List,
  ListOrdered,
  Link2,
  ImagePlus,
  Undo2,
  Redo2,
  RemoveFormatting,
  X
} from 'lucide-react';
import { downscaleImageFile } from '../../utils/downscaleImage';
import { plainTextFromContent, renderArticleContent } from '../../utils/articleContent';

const BLOCKS = [
  { label: 'Paragraph', command: 'formatBlock', value: 'P', icon: Pilcrow, testId: 'editor-paragraph' },
  { label: 'Heading', command: 'formatBlock', value: 'H2', icon: Heading2, testId: 'editor-h2' },
  { label: 'Subheading', command: 'formatBlock', value: 'H3', icon: Heading3, testId: 'editor-h3' },
  { label: 'Quote', command: 'formatBlock', value: 'BLOCKQUOTE', icon: Quote, testId: 'editor-quote' }
];

const INLINE = [
  { label: 'Bold', command: 'bold', icon: Bold, testId: 'editor-bold' },
  { label: 'Italic', command: 'italic', icon: Italic, testId: 'editor-italic' },
  { label: 'Underline', command: 'underline', icon: Underline, testId: 'editor-underline' },
  { label: 'Strikethrough', command: 'strikeThrough', icon: Strikethrough, testId: 'editor-strikethrough' }
];

const LISTS = [
  { label: 'Bullet list', command: 'insertUnorderedList', icon: List, testId: 'editor-bullet-list' },
  { label: 'Numbered list', command: 'insertOrderedList', icon: ListOrdered, testId: 'editor-numbered-list' }
];

const HISTORY = [
  { label: 'Undo', command: 'undo', icon: Undo2, testId: 'editor-undo' },
  { label: 'Redo', command: 'redo', icon: Redo2, testId: 'editor-redo' },
  { label: 'Clear formatting', command: 'removeFormat', icon: RemoveFormatting, testId: 'editor-clear-formatting' }
];

/**
 * Particle article rich-text editor.
 *
 * Uncontrolled contentEditable surface with a document.execCommand toolbar:
 * headings, emphasis, lists, quotes, links, and downscaled image uploads.
 * `value` is the initial content (Markdown, HTML, or plain text); `onChange`
 * receives the editor's raw HTML on every input so the parent can persist it.
 */
export default function ParticleRichTextEditor({
  value = '',
  onChange = () => {},
  placeholder = '# Abstract\n\nStart writing your particle article...',
  minHeight = 320
}) {
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);
  const [linkMode, setLinkMode] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const initial = renderArticleContent(value);
    el.innerHTML = initial;
    setWordCount(plainTextFromContent(initial).split(/\s+/).filter(Boolean).length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const text = el.innerText || el.textContent || '';
    setWordCount(plainTextFromContent(text).split(/\s+/).filter(Boolean).length);
    onChange(el.innerHTML);
  }, [onChange]);

  const ensureSelectionInEditor = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection ? window.getSelection() : null;
    if (!selection || selection.rangeCount === 0) {
      const range = document.createRange();
      range.selectNodeContents(el);
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
    } else if (!el.contains(selection.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }, []);

  const exec = useCallback((command, cmdValue = null) => {
    ensureSelectionInEditor();
    try {
      if (typeof document.execCommand === 'function') {
        document.execCommand(command, false, cmdValue);
      }
    } catch (err) {
      // jsdom / restricted environments: degrade silently
    }
    emitChange();
  }, [ensureSelectionInEditor, emitChange]);

  const handleBlock = (block) => exec(block.command, `<${block.value.toLowerCase()}>`);

  const openLinkMode = () => {
    ensureSelectionInEditor();
    setLinkUrl('');
    setLinkMode(true);
  };

  const applyLink = () => {
    const url = linkUrl.trim();
    setLinkMode(false);
    if (!url) return;
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    exec('createLink', normalized);
    setLinkUrl('');
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await downscaleImageFile(file);
      if (dataUrl) exec('insertImage', dataUrl);
    } finally {
      setUploading(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      const selected = window.getSelection ? window.getSelection().toString() : '';
      if (selected.trim()) exec('formatBlock', '<BLOCKQUOTE>');
    }
  };

  return (
    <div className="particle-editor">
      <div className="particle-editor__toolbar" role="toolbar" aria-label="Article formatting toolbar">
        {BLOCKS.map((block) => {
          const Icon = block.icon;
          return (
            <button
              key={block.testId}
              type="button"
              title={block.label}
              data-testid={block.testId}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleBlock(block)}
              className="particle-editor__tool"
            >
              <Icon size={15} />
              <span className="particle-editor__tool-label">{block.label}</span>
            </button>
          );
        })}
        <span className="particle-editor__divider" />
        {INLINE.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.testId}
              type="button"
              title={tool.label}
              data-testid={tool.testId}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec(tool.command)}
              className="particle-editor__tool"
            >
              <Icon size={15} />
              <span className="particle-editor__tool-label">{tool.label}</span>
            </button>
          );
        })}
        <span className="particle-editor__divider" />
        {LISTS.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.testId}
              type="button"
              title={tool.label}
              data-testid={tool.testId}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec(tool.command)}
              className="particle-editor__tool"
            >
              <Icon size={15} />
              <span className="particle-editor__tool-label">{tool.label}</span>
            </button>
          );
        })}
        <span className="particle-editor__divider" />
        <button
          type="button"
          title="Insert link"
          data-testid="editor-link"
          onMouseDown={(e) => e.preventDefault()}
          onClick={openLinkMode}
          className={`particle-editor__tool ${linkMode ? 'particle-editor__tool--active' : ''}`}
        >
          <Link2 size={15} />
          <span className="particle-editor__tool-label">Link</span>
        </button>
        <button
          type="button"
          title="Insert image (downscaled for DataLayer)"
          data-testid="editor-image"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          className="particle-editor__tool"
          disabled={uploading}
        >
          <ImagePlus size={15} />
          <span className="particle-editor__tool-label">{uploading ? 'Processing…' : 'Image'}</span>
        </button>
        <span className="particle-editor__divider" />
        {HISTORY.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.testId}
              type="button"
              title={tool.label}
              data-testid={tool.testId}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec(tool.command)}
              className="particle-editor__tool"
            >
              <Icon size={15} />
              <span className="particle-editor__tool-label">{tool.label}</span>
            </button>
          );
        })}
      </div>

      {linkMode && (
        <div className="particle-editor__linkbar" role="dialog" aria-label="Insert link">
          <Link2 size={14} />
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              }
              if (e.key === 'Escape') setLinkMode(false);
            }}
            placeholder="https://higgs.global/research"
            data-testid="editor-link-input"
            autoFocus
          />
          <button type="button" className="particle-editor__tool" data-testid="editor-link-apply" onClick={applyLink}>
            Apply
          </button>
          <button type="button" className="particle-editor__tool" data-testid="editor-link-cancel" onClick={() => setLinkMode(false)}>
            <X size={14} />
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp, image/gif"
        data-testid="editor-image-file"
        onChange={handleFileUpload}
        hidden
      />

      <div
        ref={editorRef}
        className="particle-editor__surface article-body"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Particle article body"
        data-testid="editor-surface"
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={emitChange}
        onKeyDown={handleKeyDown}
        style={{ minHeight }}
      />

      <div className="particle-editor__status" aria-live="polite">
        <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
        <span>·</span>
        <span>{Math.max(1, Math.round(wordCount / 180))} min read</span>
      </div>
    </div>
  );
}
