import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SurroundingFrames } from './SurroundingFrames';

vi.mock('../../api/client', () => ({
  getKeyframeImageUrl: (vid: string, fid: number, idx?: number | string | null) => `/api/v1/keyframes/${vid}/${fid}/image${idx ? `?keyframe_index=${idx}` : ''}`,
  withFreshKeyframeImageUrl: (url: string) => url,
  api: {
    getKeyframeNeighbors: vi.fn().mockResolvedValue({
      current: {
        keyframe_id: 'V1/2',
        video_id: 'V1',
        frame_id: 2,
        timestamp: 2,
        image_url: '/api/v1/keyframes/V1/2/image',
        metadata: {},
      },
      before: [
        {
          keyframe_id: 'V1/1',
          video_id: 'V1',
          frame_id: 1,
          timestamp: 1,
          image_url: '/api/v1/keyframes/V1/1/image',
          metadata: {},
        },
        {
          keyframe_id: 'V1/2-duplicate',
          video_id: 'V1',
          frame_id: 2,
          timestamp: 2,
          image_url: '/api/v1/keyframes/V1/2/image',
          metadata: {},
        },
      ],
      after: [
        {
          keyframe_id: 'V1/2-duplicate',
          video_id: 'V1',
          frame_id: 2,
          timestamp: 2,
          image_url: '/api/v1/keyframes/V1/2/image',
          metadata: {},
        },
        {
          keyframe_id: 'V1/3',
          video_id: 'V1',
          frame_id: 3,
          timestamp: 3,
          image_url: '/api/v1/keyframes/V1/3/image',
          metadata: {},
        },
      ],
    }),
  },
}));

describe('SurroundingFrames', () => {
  it('marks only the API current frame when neighbors contain duplicates', async () => {
    render(<SurroundingFrames videoId="V1" frameId={2} onSelectFrame={vi.fn()} />);

    expect(await screen.findAllByText('Đang chọn')).toHaveLength(1);
    expect(screen.getByLabelText('Khung hiện tại 2, 00:02')).toBeInTheDocument();
  });

  it('calls onSelectFrame with KeyframeDetail when clicking neighbor thumbnail', async () => {
    const onSelectFrame = vi.fn();
    render(<SurroundingFrames videoId="V1" frameId={2} onSelectFrame={onSelectFrame} />);

    const frame1Button = await screen.findByRole('button', { name: /Khung 1, 00:01/i });
    frame1Button.click();

    expect(onSelectFrame).toHaveBeenCalledWith('V1', 1, expect.objectContaining({
      keyframe_id: 'V1/1',
      video_id: 'V1',
      frame_id: 1,
    }));
  });

  it('immediately moves the Đang chọn indicator when frameId prop changes (0ms optimistic)', async () => {
    const { rerender } = render(<SurroundingFrames videoId="V1" frameId={2} onSelectFrame={vi.fn()} />);

    // Initially frame 2 is selected
    expect(await screen.findByLabelText('Khung hiện tại 2, 00:02')).toBeInTheDocument();

    // Rerender with frameId=3
    rerender(<SurroundingFrames videoId="V1" frameId={3} onSelectFrame={vi.fn()} />);

    // Frame 3 is immediately marked as current without waiting for new API resolution
    expect(screen.getByLabelText('Khung hiện tại 3, 00:03')).toBeInTheDocument();
    expect(screen.queryByLabelText('Khung hiện tại 2, 00:02')).not.toBeInTheDocument();
  });
});
