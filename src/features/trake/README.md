# TRAKE v2 UI — hướng dẫn sử dụng

Ghép với backend nhánh `feat/trake-v2` (xem `AIfinity-BE/app/trake/README.md`
cho pipeline + yêu cầu máy chạy). Backend cũ vẫn hiển thị được (chỉ thiếu
bảng xếp hạng — response cũ không có `sequences`).

## Có gì trên màn hình TRAKE

1. **Header** — video top-1 + số sự kiện phát hiện.
2. **Timeline + thẻ sự kiện** — mỗi sự kiện một frame, ảnh keyframe thật
   (máy dev không có bộ WebP cục bộ: backend tự proxy ảnh nếu đặt
   `KEYFRAME_REMOTE_BASE`).
3. **Danh Sách Xếp Hạng** (mới) — toàn bộ `sequences[]` (tối đa 100 dòng),
   mỗi dòng: hạng, video, dãy frame, badge nguồn, độ phủ sự kiện, điểm
   validation.

### Ý nghĩa badge nguồn (`source`)

| Badge | Nghĩa | Tin cậy frame |
|---|---|---|
| `refine` | VLM xác định frame trên frame THẬT của video (yt-dlp) | cao nhất (±1–2 frame) |
| `dp` | căn chỉnh DP trên keyframe đã index | tốt (±2–5s) |
| `dp_alt` | đường DP thay thế (k-best) | như dp |
| `lineup` | frame do judge filmstrip trích dẫn panel | tham khảo |
| `hedge` | dịch ±frame quanh một dòng mạnh | phủ cửa sổ GT hẹp |
| `vote` | fallback khi DP bất khả thi trên video đó | thấp — chỉ tin video |

- `Nev` = số sự kiện độc lập đã tìm thấy video đó (bằng chứng đa sự kiện —
  4ev đáng tin hơn 2ev).
- `✓x.x` = điểm validation của LLM (0–10) — CHỈ để tham khảo, không quyết
  định thứ hạng.

## Quy trình thao tác đề xuất (vòng thi)

1. Chạy query TRAKE → nhìn **ảnh** các thẻ sự kiện của dòng #1: đúng video?
2. Đúng video → `Thêm Top 20` (hoặc `Thêm Tất Cả`) vào giỏ nộp — điểm thi
   lấy max trong top-k nên thêm dòng là "vé số miễn phí".
3. Sai video → lướt Danh Sách Xếp Hạng, ảnh của từng dòng giúp nhận ra
   video đúng (các video gần-giống nằm sát nhau); bấm `+` trên dòng đúng
   rồi kéo lên đầu giỏ nộp.
4. Query chạy LẦN ĐẦU mất ~1–2 phút (backend tải video + gọi vision);
   chạy lại là tức thì (backend cache verdict) — kết quả giống hệt.

## Contract types (`src/api/types.ts`)

```ts
interface TRAKESequence {
  video_id: string;
  frame_ids: number[];
  score: number;
  source: "dp" | "dp_alt" | "hedge" | "vote" | "lineup" | "refine";
  event_coverage: number;
  validation_score?: number | null;
}
// TRAKEResult giữ nguyên video_id/frame_ids (top-1) để tương thích cũ;
// events?/sequences? là trường mới, optional.
```

## File thay đổi so với main

- `src/features/trake/TrakePanel.tsx` — thêm bảng xếp hạng + nút thêm giỏ
- `src/api/types.ts` — thêm `TRAKESequence`, `events?`, `sequences?`

Test: `npx vitest run src/features/trake/TrakePanel.test.tsx`
