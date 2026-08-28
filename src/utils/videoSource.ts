/**
 * Video source resolution.
 *
 * L28 videos (private on YouTube) are uploaded to Cloudflare R2 and served
 * via the custom domain below. When a candidate's video_id exists on R2 we
 * prefer the R2 MP4 (Range-streamed, no auth, private-proof) over YouTube.
 */
const R2_BASE_URL = 'https://r2.huudung.codes';

/** video_ids currently uploaded to R2 (L28 batch). */
const R2_AVAILABLE_VIDEO_IDS: Record<string, true> = {
	'L28_V001': true, 'L28_V002': true, 'L28_V003': true, 'L28_V004': true,
	'L28_V005': true, 'L28_V006': true, 'L28_V007': true, 'L28_V008': true,
	'L28_V009': true, 'L28_V010': true, 'L28_V011': true, 'L28_V012': true,
	'L28_V013': true, 'L28_V014': true, 'L28_V015': true, 'L28_V016': true,
	'L28_V017': true, 'L28_V018': true, 'L28_V019': true, 'L28_V020': true,
	'L28_V021': true, 'L28_V022': true, 'L28_V023': true, 'L28_V024': true,
};

/**
 * Return the R2 streaming URL for a video_id, or null when the video has not
 * been uploaded. Bucket layout: <FOLDER>/<VIDEO_ID>.mp4 (e.g. L28/L28_V001.mp4).
 */
export const getR2VideoUrl = (videoId: string | undefined | null): string | null => {
	if (!videoId || !(videoId in R2_AVAILABLE_VIDEO_IDS)) return null;
	const folder = videoId.slice(0, 3); // "L28"
	return `${R2_BASE_URL}/${folder}/${videoId}.mp4`;
};
