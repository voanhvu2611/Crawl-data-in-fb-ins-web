# VIVID - Virtual Violations Detector

Ứng dụng web phát hiện vi phạm tự động với backend Node.js và frontend Next.js.

## 🏗️ Cấu trúc dự án

```
vivid-project/
├── backend/                    # API Server (Node.js + Express)
│   ├── server.js              # Main server file
│   └── ...
├── frontend/vivid/            # Web Application (Next.js)
│   ├── src/
│   │   ├── app/               # Next.js App Router
│   │   ├── components/        # React Components
│   │   └── services/          # API Services
│   └── ...
├── models/                    # MongoDB Models
├── config/                    # Database Configuration
├── downloaded_images/         # Static Images Storage
├── scripts/                   # Data Import Scripts
└── README.md                  # This file
```

## 🚀 Cài đặt và chạy dự án

### 1. Prerequisites

Đảm bảo bạn đã cài đặt:
- **Node.js** (v18 hoặc cao hơn)
- **MongoDB** (local hoặc cloud)
- **npm** hoặc **yarn**

### 2. Backend Setup

#### 2.1. Cài đặt dependencies
```bash
# Từ thư mục root
npm install
```

#### 2.2. Cấu hình biến môi trường
Tạo file `.env` trong thư mục root:

```env
# Database Configuration
MONGODB_URI=mongodb://localhost:27017/scraper_case_study
# Hoặc sử dụng MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/scraper_case_study

# Server Configuration
PORT=3000
NODE_ENV=development
```

#### 2.3. Import dữ liệu mẫu (tùy chọn)
```bash
npm run import
```

#### 2.4. Chạy Backend Server
```bash
# Development mode (với auto-reload)
npm run dev

# Production mode
npm start
```

**Backend sẽ chạy tại:** `http://localhost:3000`

### 3. Frontend Setup

#### 3.1. Cài đặt dependencies
```bash
# Chuyển đến thư mục frontend
cd frontend/vivid

# Cài đặt dependencies
npm install
```

#### 3.2. Chạy Frontend Application
```bash
# Development mode
npm run dev

# Build cho production
npm run build
npm start
```

**Frontend sẽ chạy tại:** `http://localhost:3001`

## Biến môi trường cần thiết

### Backend (.env)
```env
# [BẮT BUỘC] MongoDB Connection String
MONGODB_URI=mongodb://localhost:27017/scraper_case_study

# [TÙY CHỌN] Server Port (default: 3000)
PORT=3000

# [TÙY CHỌN] Environment (default: development)
NODE_ENV=development
```

### Frontend (tự động cấu hình)
- Frontend tự động chạy trên port 3001
- API endpoint được hardcode: `http://localhost:3000`

## API Endpoints

Backend cung cấp các endpoints sau:

- `GET /` - Thông tin API server
- `GET /api/posts` - Danh sách bài viết (có pagination, search, filter)
- `GET /api/posts/:id` - Chi tiết bài viết
- `GET /api/platforms` - Danh sách platforms
- `GET /api/sources` - Danh sách sources
- `GET /api/stats` - Thống kê tổng quan
- `GET /api/images` - Danh sách images có sẵn
- `GET /images/:filename` - Serve static images

## 🧪 Testing

### Test Backend API
```bash
# Chạy script test API
npm run test-api

# Hoặc test manual
curl http://localhost:3000/api/posts?limit=5
```

### Test Frontend
Mở browser và truy cập `http://localhost:3001`

## 🗄️ Database

### MongoDB Collections
- `platforms` - Các nền tảng (Facebook, Instagram, etc.)
- `sources` - Các nguồn crawl cụ thể
- `posts` - Dữ liệu bài viết đã crawl

### Useful Commands
```bash
# Xem thống kê database
npm run stats

# Xóa toàn bộ dữ liệu
npm run clear

# Kiểm tra indexes
npm run indexes

# Export dữ liệu
npm run export
```

## 🎯 Tính năng chính

### Frontend Features
- ✅ Responsive dashboard với header và navigation
- ✅ Search và filter posts theo platform, country, violation type
- ✅ Data table hiển thị posts với images từ API
- ✅ Pagination với page numbers và thông tin chi tiết
- ✅ Avatar và speech bubble của moderator
- ✅ Loading states và error handling

### Backend Features
- ✅ RESTful API với Express.js
- ✅ MongoDB integration với Mongoose
- ✅ Image serving (static files + base64 trong API)
- ✅ Pagination, search, filtering
- ✅ CORS enabled cho cross-origin requests
- ✅ Error handling và input validation

## 🐛 Troubleshooting

### Backend không kết nối được MongoDB
```bash
# Kiểm tra MongoDB service
# Windows:
net start MongoDB

# macOS/Linux:
sudo systemctl start mongod
```

### Frontend không kết nối được Backend
- Đảm bảo backend đang chạy trên port 3000
- Kiểm tra CORS settings trong backend
- Xem console browser để kiểm tra network errors

### Images không hiển thị
- Kiểm tra thư mục `downloaded_images/` có tồn tại không
- Chạy `npm run import` để tạo dữ liệu mẫu
- Kiểm tra endpoint `http://localhost:3000/api/images`

## Production Deployment

### Backend
```bash
npm run build  # Nếu có build step
NODE_ENV=production npm start
```

### Frontend
```bash
cd frontend/vivid
npm run build
npm start
```

### Environment Variables cho Production
```env
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/production_db
PORT=80
NODE_ENV=production
```