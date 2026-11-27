import { useRef } from 'react';

interface Props {
  /** The cover to show, or '' for none. */
  src: string;
  /** Shown when there is no cover but the pattern file is a photo. */
  fallbackSrc: string;
  canUpload: boolean;
  canUsePdf: boolean;
  pdfBusy: boolean;
  message: string;
  onPick: (file: File) => void;
  onUsePdf: () => void;
  onRemove: () => void;
}

/** The cover photo row in the pattern editor. */
export function CoverPicker({ src, fallbackSrc, canUpload, canUsePdf, pdfBusy, message, onPick, onUsePdf, onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="lbl">Cover photo</div>
      <div className="coverrow">
        <div className="cov">
          {src ? (
            <img src={src} alt="Cover photo" />
          ) : fallbackSrc ? (
            <img src={fallbackSrc} alt="Pattern photo" />
          ) : (
            <span className="meta">No cover</span>
          )}
        </div>
        <div className="covbtns">
          <button type="button" className="ghost sm" disabled={!canUpload} onClick={() => input.current?.click()}>
            {src ? 'Change photo' : 'Choose photo'}
          </button>
          {canUsePdf && (
            <button type="button" className="ghost sm" disabled={!canUpload || pdfBusy} onClick={onUsePdf}>
              Use page 1 of PDF
            </button>
          )}
          {src && (
            <button type="button" className="ghost sm" onClick={onRemove}>
              Remove
            </button>
          )}
          <span className="meta">{message}</span>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="cover-input"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onPick(f);
        }}
      />
    </div>
  );
}
