# Backend API Documentation

## Cấu trúc Backend

```
backend/
├── server.js          # Main Express server
├── test-api.js        # API testing script
└── README.md         # This documentation
```

## Cài đặt và chạy server

### 1. Cài đặt dependencies (từ root folder)
```bash
npm install
```

### 2. Cấu hình MongoDB
Tạo file `.env` trong thư mục root với nội dung:
```
MONGODB_URI=mongodb://localhost:27017/scraper_case_study
PORT=3000
NODE_ENV=development
```

### 3. Import dữ liệu (nếu cần)
```bash
npm run import
```

### 4. Chạy server
```bash
# Production
npm start

# Development (with nodemon)
npm run dev
```

Server sẽ chạy tại: `http://localhost:3000`

## API Endpoints

### Root Endpoint
```
GET /
```
Trả về thông tin về API server và danh sách endpoints có sẵn.

### Posts Endpoints

#### 1. Lấy danh sách bài viết
```
GET /api/posts
```

**Query Parameters:**
- `page` (number, default: 1): Trang hiện tại
- `limit` (number, default: 10): Số lượng bài viết mỗi trang
- `sort` (string, default: 'crawledAt'): Trường để sắp xếp
- `order` (string, default: 'desc'): Thứ tự sắp xếp (asc/desc)
- `status` (string, default: 'active'): Trạng thái bài viết
- `platform` (string): Lọc theo platform name
- `search` (string): Tìm kiếm trong title và content

**Response:**
```json
{
  "success": true,
  "data": {
    "posts": [
      {
        "_id": "...",
        "title": "...",
        "content": "...",
        "articleUrl": "...",
        "publishedAt": "...",
        "crawledAt": "...",
        "platform": {
          "name": "Facebook",
          "description": "...",
          "baseUrl": "..."
        },
        "source": {
          "name": "...",
          "url": "..."
        },
        "images": [...],
        "metadata": {...},
        "tags": [...]
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 100,
      "pages": 10
    }
  }
}
```

#### 2. Lấy chi tiết bài viết
```
GET /api/posts/:id
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "...",
    "title": "...",
    "content": "...",
    "articleUrl": "...",
    "publishedAt": "...",
    "crawledAt": "...",
    "platform": {
      "name": "Facebook",
      "description": "...",
      "baseUrl": "..."
    },
    "source": {
      "name": "...",
      "url": "...",
      "description": "..."
    },
    "images": [...],
    "metadata": {...},
    "tags": [...],
    "sentiment": {...}
  }
}
```

### Platform Endpoints

#### 3. Lấy danh sách platforms
```
GET /api/platforms
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "name": "Facebook",
      "description": "...",
      "baseUrl": "..."
    }
  ]
}
```

### Source Endpoints

#### 4. Lấy danh sách sources
```
GET /api/sources
```

**Query Parameters:**
- `platform` (string): Lọc theo platform name

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "name": "...",
      "url": "...",
      "description": "...",
      "lastCrawledAt": "...",
      "crawlCount": 10,
      "platform": {
        "name": "Facebook",
        "description": "..."
      }
    }
  ]
}
```

### Stats Endpoint

#### 5. Lấy thống kê tổng quan
```
GET /api/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalPosts": 1000,
      "activePosts": 950,
      "totalPlatforms": 6,
      "totalSources": 15,
      "recentPosts": 25
    },
    "platformStats": [
      {
        "platformName": "Facebook",
        "count": 500
      },
      {
        "platformName": "Instagram",
        "count": 300
      }
    ]
  }
}
```

## Testing API

### Chạy test script
```bash
npm run test-api
```

### Manual testing với curl

#### Lấy 5 bài viết mới nhất từ Facebook
```bash
curl "http://localhost:3000/api/posts?limit=5&platform=Facebook&sort=crawledAt&order=desc"
```

#### Tìm kiếm bài viết chứa từ "baby"
```bash
curl "http://localhost:3000/api/posts?search=baby&limit=20"
```

#### Lấy chi tiết bài viết
```bash
curl "http://localhost:3000/api/posts/507f1f77bcf86cd799439011"
```

#### Lấy thống kê tổng quan
```bash
curl "http://localhost:3000/api/stats"
```

## Error Handling

Tất cả endpoints đều trả về error theo format:
```json
{
  "success": false,
  "message": "Mô tả lỗi",
  "error": "Chi tiết lỗi (chỉ trong development mode)"
}
```

**Common HTTP Status Codes:**
- `200`: Success
- `400`: Bad Request (invalid ID, invalid parameters)
- `404`: Not Found
- `500`: Internal Server Error

## Database Models

API này sử dụng các models từ case study 2:
- **Post**: Bài viết được crawl (`../models/Post.js`)
- **Platform**: Các platform như Facebook, Instagram, etc. (`../models/Platform.js`)
- **Source**: Các nguồn cụ thể trong từng platform (`../models/Source.js`)

## Development Notes

- Server sử dụng Express.js framework
- CORS enabled để hỗ trợ cross-origin requests
- Sử dụng Mongoose để kết nối MongoDB
- Có middleware error handling
- Pagination để tránh overload
- Input validation và sanitization 