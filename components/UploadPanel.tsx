"use client";

import { useCallback, useRef, useState } from "react";

interface UploadPanelProps {
  onImageReady: (dataUrl: string) => void;
}

export default function UploadPanel({ onImageReady }: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File | undefined) => {
      if (!file || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => onImageReady(reader.result as string);
      reader.readAsDataURL(file);
    },
    [onImageReady]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFile(e.dataTransfer.files?.[0]);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
      className={`scanner-upload-dropzone focus-ring cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
        isDragging
          ? "scanner-upload-dragging border-ink bg-ink/5"
          : "border-line hover:border-ink/40"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <svg
        width="54"
        height="54"
        viewBox="0 0 54 54"
        fill="none"
        className="scanner-upload-icon mx-auto mb-3 text-muted"
        aria-hidden="true"
      >
        <path d="M16 39h23.2a8.2 8.2 0 0 0 .9-16.3A12 12 0 0 0 17 20.8 9.8 9.8 0 0 0 16 39Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M27 34V23m0 0-4.5 4.5M27 23l4.5 4.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="scanner-upload-overline">PHOTO ANALYSIS</span>
      <p className="scanner-upload-title font-medium text-ink">Drag and drop your photo here</p>
      <p className="scanner-upload-description">or click to upload</p>
      <span className="scanner-upload-action" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M3.5 7.5h6l2 2h9v8.8a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M3.5 7.5V5.8a1.3 1.3 0 0 1 1.3-1.3h4l2 2h3.4" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
        Choose a photo
      </span>
      <span className="scanner-upload-format">JPG, PNG, or WebP · Clear, frontal photos work best</span>
    </div>
  );
}
