import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Upload, X, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { Button } from '../../components/Button';

interface ImageSearchInputProps {
  onSearch: (file: File) => void;
  isLoading: boolean;
  onClear?: () => void;
}

const MAX_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const ImageSearchInput: React.FC<ImageSearchInputProps> = ({
  onSearch,
  isLoading,
  onClear,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manage preview object URL and cleanup
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      setDimensions(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    // Measure dimensions
    const img = new Image();
    img.onload = () => {
      setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const handleValidateAndSetFile = useCallback((selectedFile: File) => {
    setError(null);

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setError('Định dạng ảnh không được hỗ trợ. Vui lòng chọn ảnh JPEG, PNG hoặc WebP.');
      return;
    }

    if (selectedFile.size > MAX_BYTES) {
      const mb = (selectedFile.size / (1024 * 1024)).toFixed(1);
      setError(`Dung lượng ảnh (${mb}MB) vượt quá giới hạn cho phép (10MB).`);
      return;
    }

    setFile(selectedFile);
  }, []);

  const handlePaste = useCallback((event: ClipboardEvent) => {
    const clipboard = event.clipboardData;
    if (!clipboard) return;

    const itemImages = Array.from(clipboard.items)
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((item): item is File => item !== null);
    const pastedImages = itemImages.length > 0
      ? itemImages
      : Array.from(clipboard.files).filter((item) => item.type.startsWith('image/'));

    // Ignore ordinary text paste so this global listener does not interfere
    // with other inputs while image-search mode is visible.
    if (pastedImages.length === 0) return;
    event.preventDefault();

    if (pastedImages.length > 1) {
      setError('Chỉ được dán 1 ảnh để tìm kiếm.');
      return;
    }
    handleValidateAndSetFile(pastedImages[0]);
  }, [handleValidateAndSetFile]);

  useEffect(() => {
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);

      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        if (e.dataTransfer.files.length > 1) {
          setError('Chỉ được chọn 1 ảnh để tìm kiếm.');
          return;
        }
        handleValidateAndSetFile(e.dataTransfer.files[0]);
      }
    },
    [handleValidateAndSetFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        handleValidateAndSetFile(e.target.files[0]);
      }
    },
    [handleValidateAndSetFile]
  );

  const handleRemove = useCallback(() => {
    setFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onClear) onClear();
  }, [onClear]);

  const handleSubmit = useCallback(() => {
    if (!file || isLoading) return;
    onSearch(file);
  }, [file, isLoading, onSearch]);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(0)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-3">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
        data-testid="image-file-input"
      />

      {!file ? (
        /* Drag and Drop Zone */
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all ${
            isDragging
              ? 'border-blue-500 bg-blue-50/60 shadow-sm'
              : 'border-slate-300 bg-slate-50/50 hover:border-slate-400 hover:bg-slate-50'
          }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          aria-label="Kéo thả hoặc nhấn để chọn ảnh"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100/80 text-blue-600 shadow-2xs">
            <Upload className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-700">
            Kéo và thả ảnh vào đây, dán bằng <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[11px]">Ctrl+V</kbd>, hoặc <span className="text-blue-600 underline">duyệt từ máy</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hỗ trợ định dạng JPEG, PNG, WebP (Tối đa 10 MB)
          </p>
        </div>
      ) : (
        /* Image Preview & Info */
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center">
          <div className="relative aspect-video h-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-950 sm:h-20 sm:w-32">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Ảnh tìm kiếm"
                className="h-full w-full object-contain"
              />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                <ImageIcon className="h-3 w-3" />
                {file.type.replace('image/', '').toUpperCase()}
              </span>
              <p className="truncate text-xs font-semibold text-slate-800" title={file.name}>
                {file.name}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500">
              <span>{formatFileSize(file.size)}</span>
              {dimensions && (
                <>
                  <span>•</span>
                  <span>
                    {dimensions.width} × {dimensions.height} px
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pt-2 sm:pt-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="h-8 text-xs"
            >
              Đổi ảnh
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemove}
              disabled={isLoading}
              className="h-8 text-slate-500 hover:text-rose-600"
              title="Xoá ảnh"
            >
              <X className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleSubmit}
              disabled={isLoading}
              className="h-8 gap-1.5 px-4 font-semibold shadow-xs"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Đang tìm…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Tìm bằng ảnh</span>
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
