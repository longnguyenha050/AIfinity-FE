import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SurroundingFrames } from './SurroundingFrames';

vi.mock('../../api/client', () => ({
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
});
