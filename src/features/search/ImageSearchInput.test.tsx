import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ImageSearchInput } from './ImageSearchInput';

describe('ImageSearchInput Component', () => {
  const originalCreateObjectURL = global.URL.createObjectURL;
  const originalRevokeObjectURL = global.URL.revokeObjectURL;

  beforeEach(() => {
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    global.URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    global.URL.createObjectURL = originalCreateObjectURL;
    global.URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('renders drag-and-drop upload zone initially', () => {
    render(<ImageSearchInput onSearch={vi.fn()} isLoading={false} />);

    expect(screen.getByText(/Kéo và thả ảnh vào đây/i)).toBeInTheDocument();
    expect(screen.getByText(/Hỗ trợ định dạng JPEG, PNG, WebP/i)).toBeInTheDocument();
  });

  it('handles valid image file selection and shows preview', () => {
    const file = new File(['fake-image-data'], 'sample.jpg', { type: 'image/jpeg' });
    render(<ImageSearchInput onSearch={vi.fn()} isLoading={false} />);

    const input = screen.getByTestId('image-file-input');
    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByText('sample.jpg')).toBeInTheDocument();
    expect(screen.getByText('JPEG')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tìm bằng ảnh/i })).toBeInTheDocument();
  });

  it('accepts an image pasted from the clipboard', () => {
    const file = new File(['clipboard-image'], 'clipboard.png', { type: 'image/png' });
    render(<ImageSearchInput onSearch={vi.fn()} isLoading={false} />);

    fireEvent.paste(window, {
      clipboardData: {
        items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }],
        files: [file],
      },
    });

    expect(screen.getByText('clipboard.png')).toBeInTheDocument();
    expect(screen.getByText('PNG')).toBeInTheDocument();
  });

  it('shows error when selecting unsupported file type', () => {
    const file = new File(['fake-pdf'], 'document.pdf', { type: 'application/pdf' });
    render(<ImageSearchInput onSearch={vi.fn()} isLoading={false} />);

    const input = screen.getByTestId('image-file-input');
    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByText(/Định dạng ảnh không được hỗ trợ/i)).toBeInTheDocument();
  });

  it('shows error when file size exceeds 10MB', () => {
    const oversizedBytes = new Uint8Array(11 * 1024 * 1024);
    const file = new File([oversizedBytes], 'large.png', { type: 'image/png' });
    render(<ImageSearchInput onSearch={vi.fn()} isLoading={false} />);

    const input = screen.getByTestId('image-file-input');
    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByText(/vượt quá giới hạn cho phép/i)).toBeInTheDocument();
  });

  it('triggers onSearch when search button clicked', () => {
    const onSearch = vi.fn();
    const file = new File(['image-bytes'], 'test.webp', { type: 'image/webp' });
    render(<ImageSearchInput onSearch={onSearch} isLoading={false} />);

    const input = screen.getByTestId('image-file-input');
    fireEvent.change(input, { target: { files: [file] } });

    const searchBtn = screen.getByRole('button', { name: /Tìm bằng ảnh/i });
    fireEvent.click(searchBtn);

    expect(onSearch).toHaveBeenCalledWith(file);
  });

  it('removes selected image when remove button clicked', () => {
    const onClear = vi.fn();
    const file = new File(['image-bytes'], 'test.png', { type: 'image/png' });
    render(<ImageSearchInput onSearch={vi.fn()} isLoading={false} onClear={onClear} />);

    const input = screen.getByTestId('image-file-input');
    fireEvent.change(input, { target: { files: [file] } });

    const removeBtn = screen.getByTitle('Xoá ảnh');
    fireEvent.click(removeBtn);

    expect(onClear).toHaveBeenCalled();
    expect(screen.getByText(/Kéo và thả ảnh vào đây/i)).toBeInTheDocument();
  });
});
