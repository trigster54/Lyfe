import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';

/** Camera barcode scanner. Calls onCode once with the first barcode it reads. */
export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let controls: IScannerControls | undefined;
    let done = false;
    const reader = new BrowserMultiFormatReader();
    reader
      .decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (result, _err, c) => {
        if (result && !done) {
          done = true;
          c.stop();
          navigator.vibrate?.(40);
          onCode(result.getText());
        }
      })
      .then((c) => {
        controls = c;
        if (done) c.stop();
      })
      .catch(() => setError('Camera unavailable. Allow camera access for Lyfe in Settings, or search instead.'));
    return () => {
      done = true;
      controls?.stop();
    };
  }, [onCode]);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl bg-black">
        <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline />
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-ember/80" />
      </div>
      <p className="text-center text-xs text-ink-2">{error || 'Point the camera at a barcode'}</p>
    </div>
  );
}
