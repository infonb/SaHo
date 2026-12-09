/**
 * Shared photo picker (upload or camera) used by the student and sponsor forms.
 * Styles: `.ui-photoPicker` and friends in src/styles/theme.css.
 */
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { FiTrash2 } from 'react-icons/fi';
import { LuCamera, LuImage, LuUpload } from 'react-icons/lu';
import Button from '../common/Button';
import Modal from '../common/Modal';
import { Alert } from '../ui';
import { ValidationMessage } from './index';

const MIN_IMAGE_BYTES = 5 * 1024;
const MAX_IMAGE_BYTES = 1024 * 1024;

export function PhotoPicker({
  id,
  value,
  onSelect,
  onClear,
  preview,
  readOnly = false,
  noun = 'photo',
  wide = false,
  allowCamera = true,
  minBytes = MIN_IMAGE_BYTES,
  maxBytes = MAX_IMAGE_BYTES,
}: {
  /** Used for the error message id. */
  id: string;
  /** Current photo URL (blob: or remote), empty when there is none. */
  value: string;
  /** Called with the chosen file or captured photo. */
  onSelect: (file: Blob) => void;
  onClear: () => void;
  /** Optional custom preview (e.g. StudentPhoto); defaults to a plain <img>. */
  preview?: ReactNode;
  readOnly?: boolean;
  /** What the image is called in the UI ("photo", "banner"). */
  noun?: string;
  /** Landscape preview, for banners. */
  wide?: boolean;
  allowCamera?: boolean;
  /** Size limits in bytes; pass null to skip a limit. */
  minBytes?: number | null;
  maxBytes?: number | null;
}) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [captured, setCaptured] = useState<{ url: string; blob: Blob } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${bytes / (1024 * 1024)} MB` : `${bytes / 1024} KB`);
  const sizeHint =
    minBytes && maxBytes
      ? `between ${kb(minBytes)} and ${kb(maxBytes)}`
      : maxBytes
        ? `up to ${kb(maxBytes)}`
        : minBytes
          ? `at least ${kb(minBytes)}`
          : '';
  const title = noun.charAt(0).toUpperCase() + noun.slice(1);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (readOnly || !cameraOpen || captured) return;

    let cancelled = false;
    setCameraError(null);

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('Camera is not supported in this browser.');
          return;
        }
        stopCamera();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.muted = true;
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (error) {
        setCameraError(error instanceof Error ? error.message : 'Unable to access camera');
      }
    };

    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraOpen, captured, readOnly]);

  useEffect(
    () => () => {
      if (captured) URL.revokeObjectURL(captured.url);
    },
    [captured],
  );

  const revokeCurrent = () => {
    if (!value.startsWith('blob:')) return;
    try {
      URL.revokeObjectURL(value);
    } catch {
      /* ignore */
    }
  };

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (readOnly || !file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose an image file (JPG or PNG).');
      return;
    }
    if ((minBytes && file.size < minBytes) || (maxBytes && file.size > maxBytes)) {
      setUploadError(`Image must be ${sizeHint}.`);
      return;
    }
    setUploadError(null);
    revokeCurrent();
    onSelect(file);
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (readOnly || !video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const makeBlob = (quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    let blob = await makeBlob(0.92);
    if (!blob) return;
    for (const quality of [0.85, 0.78, 0.7, 0.62, 0.55, 0.48, 0.4]) {
      if (blob.size <= MAX_IMAGE_BYTES) break;
      blob = (await makeBlob(quality)) ?? blob;
    }
    if (blob.size > MAX_IMAGE_BYTES) {
      setCameraError('Captured photo is too large (max 1 MB). Please try again or use Upload.');
      return;
    }

    stopCamera();
    setCaptured({ url: URL.createObjectURL(blob), blob });
  };

  const openCamera = () => {
    if (readOnly) return;
    setCaptured(null);
    setUploadError(null);
    setCameraError(null);
    setCameraOpen(true);
  };

  const closeCamera = () => {
    stopCamera();
    setCaptured(null);
    setCameraOpen(false);
  };

  const useCaptured = () => {
    if (!captured) return;
    setUploadError(null);
    revokeCurrent();
    onSelect(captured.blob);
    setCaptured(null);
    setCameraOpen(false);
  };

  const clearPhoto = () => {
    if (readOnly) return;
    setUploadError(null);
    revokeCurrent();
    onClear();
  };

  return (
    <>
      <div className="ui-photoPicker">
        <div className={`ui-photoPreview${wide ? ' isWide' : ''}`}>
          {value ? (preview ?? <img src={value} alt="" />) : <LuImage aria-hidden="true" />}
        </div>
        <div className="ui-photoText">
          <strong>{value ? `${title} added` : `No ${noun} yet`}</strong>
          {uploadError ? (
            <ValidationMessage id={`${id}-error`} message={uploadError} />
          ) : (
            <span>JPG or PNG{sizeHint ? `, ${sizeHint}` : ''}.</span>
          )}
        </div>
        {!readOnly ? (
          <div className="ui-photoActions">
            {allowCamera ? (
              <Button type="button" variant="secondary" onClick={openCamera}>
                <LuCamera /> Take photo
              </Button>
            ) : null}
            <label className="ui-btn ui-btn--secondary ui-btn--md">
              <LuUpload /> Upload
              <input accept="image/*" type="file" onChange={handleUpload} style={{ display: 'none' }} />
            </label>
            {value ? (
              <Button type="button" variant="ghost" onClick={clearPhoto} aria-label={`Remove ${noun}`}>
                <FiTrash2 /> Remove
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <Modal
        open={cameraOpen}
        onClose={closeCamera}
        title="Take photo"
        width={680}
        footer={
          captured ? (
            <>
              <Button variant="secondary" type="button" onClick={() => setCaptured(null)}>
                Retake
              </Button>
              <Button type="button" onClick={useCaptured}>
                Use this photo
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" type="button" onClick={closeCamera}>
                Cancel
              </Button>
              <Button type="button" onClick={capturePhoto} disabled={!!cameraError}>
                Capture
              </Button>
            </>
          )
        }
      >
        {cameraError ? (
          <Alert>{cameraError} If camera access is blocked, close this and use Upload instead.</Alert>
        ) : captured ? (
          <img
            src={captured.url}
            alt="Captured"
            style={{ display: 'block', width: '100%', borderRadius: 'var(--ui-radius-lg)' }}
          />
        ) : (
          <video
            ref={videoRef}
            style={{ display: 'block', width: '100%', borderRadius: 'var(--ui-radius-lg)', background: '#0b1220' }}
            playsInline
            autoPlay
            muted
          />
        )}
      </Modal>
    </>
  );
}
