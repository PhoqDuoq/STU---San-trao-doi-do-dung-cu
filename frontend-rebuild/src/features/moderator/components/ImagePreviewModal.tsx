import React, { useEffect, useState } from 'react';
import { RotateCw, RotateCcw, ZoomIn, ZoomOut, X } from 'lucide-react';

export interface ImagePreviewModalProps {
  isOpen: boolean;
  imageUrl: string;
  title?: string;
  onClose: () => void;
}

export function ImagePreviewModal({ isOpen, imageUrl, title = 'Xem ảnh chi tiết', onClose }: ImagePreviewModalProps) {
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [rotation, setRotation] = useState(0);

  // Reset transform whenever a new image is opened
  useEffect(() => {
    if (isOpen) {
      setZoomLevel(1.0);
      setRotation(0);
    }
  }, [isOpen, imageUrl]);

  // Keyboard Escape listener
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.25, 3.0));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.25, 0.5));
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleReset = () => {
    setZoomLevel(1.0);
    setRotation(0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="image-preview-modal"
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal-content image-modal-content">
        <div className="modal-header">
          <h3>Xem ảnh: {title}</h3>
          <button
            type="button"
            data-testid="close-image-modal"
            className="close-btn"
            onClick={onClose}
            aria-label="Đóng xem ảnh"
          >
            <X size={20} aria-hidden="true" />
            <span>Đóng</span>
          </button>
        </div>

        <div className="image-preview-stage">
          <div className="image-wrapper">
            <img
              src={imageUrl}
              alt={title}
              style={{
                transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                transformOrigin: 'center center',
              }}
            />
          </div>
        </div>

        <div className="zoom-controls">
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoomLevel >= 3.0}
            title="Phóng to (+25%)"
            aria-label="Phóng to"
          >
            +
          </button>
          <span>{Math.round(zoomLevel * 100)}%</span>
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoomLevel <= 0.5}
            title="Thu nhỏ (-25%)"
            aria-label="Thu nhỏ"
          >
            -
          </button>
          <button
            type="button"
            onClick={handleRotate}
            title="Xoay 90 độ"
            aria-label="Xoay hình ảnh 90 độ"
          >
            <RotateCw size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Đặt lại kích thước gốc"
            aria-label="Đặt lại kích thước gốc"
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
