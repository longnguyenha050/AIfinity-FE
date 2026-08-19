# AIfinity Frontend

React + Vite + TypeScript frontend cho AIfinity Video Keyframe Retrieval. Ứng dụng cho phép gửi truy vấn, theo dõi tiến trình retrieval, xem result cards/thumbnail và debug trace của từng engine.

## Tính năng

- Tìm kiếm KIS qua API backend.
- Hiển thị Query Understanding, query plan và trạng thái workflow.
- Result card gọn với score RRF/rerank, nguồn retrieval và thumbnail keyframe.
- Candidate detail cho caption, OCR, object và frame lân cận.
- Trace drawer hiển thị engine, backend dữ liệu, hit count, latency, query và lỗi/fallback.
- Review workflow: chỉnh parsed query, approve và thực thi record đã duyệt.

## Yêu cầu

- Node.js 18+
- Backend AIfinity đang chạy tại `http://127.0.0.1:8000`

## Cài đặt và chạy

```powershell
npm install
npm run dev
```

Mở `http://localhost:3000`.

Vite chạy tại cổng `3000` và proxy `/api` đến `http://127.0.0.1:8000`. Vì vậy chạy backend trước:

```powershell
cd ../backend
python -m uvicorn app.main:app --reload --port 8000
```

## Kiểm thử và build

```powershell
npm run build
npm test
```

## Cấu trúc chính

```text
src/
  api/        # Typed API client và contracts
  features/   # Search, results, query plan, candidate, debug trace
  components/ # UI primitives
  hooks/      # Data-fetching và interaction hooks
```

## API backend cần dùng

| Endpoint | Mục đích |
| --- | --- |
| `POST /api/v1/search` | Search tự động end-to-end |
| `POST /api/v1/queries` | Tạo review record |
| `POST /api/v1/queries/{id}/understand` | Query Understanding |
| `POST /api/v1/queries/{id}/execute` | Chạy query đã approve |
| `GET /api/v1/queries/{id}/trace` | Debug trace/latency |
| `GET /api/v1/keyframes/{video}/{frame}/image` | Thumbnail keyframe |

Nếu backend không chạy, Vite sẽ báo proxy error cho request `/api`. Kiểm tra nhanh backend bằng `http://localhost:8000/health`.

## Git

`node_modules/`, build output, Vite cache, coverage và Playwright artifacts được `.gitignore` loại trừ. Không commit các file sinh ra cục bộ này.
