import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ImagePreviewModal } from './ImagePreviewModal';

describe('ImagePreviewModal Component', () => {
  it('does not render when isOpen is false', () => {
    const handleClose = vi.fn();
    const { container } = render(
      <ImagePreviewModal
        isOpen={false}
        imageUrl="https://example.com/photo.jpg"
        title="Ảnh mẫu"
        onClose={handleClose}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders image, title, and controls when isOpen is true', () => {
    const handleClose = vi.fn();
    render(
      <ImagePreviewModal
        isOpen={true}
        imageUrl="https://example.com/student-card.jpg"
        title="Thẻ sinh viên STU"
        onClose={handleClose}
      />
    );

    expect(screen.getByTestId('image-preview-modal')).toBeInTheDocument();
    expect(screen.getByText('Xem ảnh: Thẻ sinh viên STU')).toBeInTheDocument();
    expect(screen.getByAltText('Thẻ sinh viên STU')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('zooms in and zooms out correctly', () => {
    const handleClose = vi.fn();
    render(
      <ImagePreviewModal
        isOpen={true}
        imageUrl="https://example.com/student-card.jpg"
        title="Thẻ sinh viên STU"
        onClose={handleClose}
      />
    );

    const zoomInBtn = screen.getByRole('button', { name: 'Phóng to' });
    const zoomOutBtn = screen.getByRole('button', { name: 'Thu nhỏ' });

    // Zoom In to 125%
    fireEvent.click(zoomInBtn);
    expect(screen.getByText('125%')).toBeInTheDocument();

    // Zoom In to 150%
    fireEvent.click(zoomInBtn);
    expect(screen.getByText('150%')).toBeInTheDocument();

    // Zoom Out back to 125%
    fireEvent.click(zoomOutBtn);
    expect(screen.getByText('125%')).toBeInTheDocument();
  });

  it('rotates 90 degrees and resets correctly', () => {
    const handleClose = vi.fn();
    render(
      <ImagePreviewModal
        isOpen={true}
        imageUrl="https://example.com/student-card.jpg"
        title="Thẻ sinh viên STU"
        onClose={handleClose}
      />
    );

    const rotateBtn = screen.getByRole('button', { name: 'Xoay hình ảnh 90 độ' });
    const resetBtn = screen.getByRole('button', { name: 'Đặt lại kích thước gốc' });
    const img = screen.getByAltText('Thẻ sinh viên STU');

    // Initial transform
    expect(img.style.transform).toBe('scale(1) rotate(0deg)');

    // Rotate 90
    fireEvent.click(rotateBtn);
    expect(img.style.transform).toBe('scale(1) rotate(90deg)');

    // Rotate 180
    fireEvent.click(rotateBtn);
    expect(img.style.transform).toBe('scale(1) rotate(180deg)');

    // Reset back to 0deg and scale 1
    fireEvent.click(resetBtn);
    expect(img.style.transform).toBe('scale(1) rotate(0deg)');
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    const handleClose = vi.fn();
    render(
      <ImagePreviewModal
        isOpen={true}
        imageUrl="https://example.com/photo.jpg"
        title="Ảnh mẫu"
        onClose={handleClose}
      />
    );

    const closeBtn = screen.getByTestId('close-image-modal');
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when Escape key is pressed', () => {
    const handleClose = vi.fn();
    render(
      <ImagePreviewModal
        isOpen={true}
        imageUrl="https://example.com/photo.jpg"
        title="Ảnh mẫu"
        onClose={handleClose}
      />
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
