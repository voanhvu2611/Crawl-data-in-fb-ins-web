# VIVID - Virtual Violations Detector

Full-stack web application for automatic violation detection.

## 🚀 Quick Start

### Prerequisites
- Node.js (v18+)
- MongoDB (local or cloud)

### 1. Backend Setup

```bash
# Install dependencies
npm install

# Environment variables (.env file)
MONGODB_URI=mongodb://localhost:27017/scraper_case_study
PORT=3000
NODE_ENV=development

# Import sample data
npm run import

# Start backend server
npm run dev
```
**Backend runs at:** http://localhost:3000

### 2. Frontend Setup

```bash
# Go to frontend directory
cd frontend/vivid

# Install dependencies
npm install

# Start frontend
npm run dev
```
**Frontend runs at:** http://localhost:3001

## 🔧 Environment Variables

### Required (.env in root folder):
```env
MONGODB_URI=mongodb://localhost:27017/scraper_case_study
PORT=3000
NODE_ENV=development
```

## 📋 API Endpoints

- `GET /api/posts` - List posts (with pagination, search, filter)
- `GET /api/posts/:id` - Get post details  
- `GET /api/platforms` - List platforms
- `GET /api/sources` - List sources
- `GET /api/stats` - Get statistics

## ✅ Features

### Frontend
- ✅ Responsive dashboard
- ✅ Search & filter posts
- ✅ Data table with images from API
- ✅ Smart pagination
- ✅ Loading states & error handling

### Backend  
- ✅ RESTful API with Express.js
- ✅ MongoDB integration
- ✅ Image serving (base64 in API)
- ✅ CORS enabled
- ✅ Input validation

## 🧪 Test

```bash
# Test backend API
npm run test-api

# Test frontend
Open: http://localhost:3001
```

## 🗄️ Database

Collections: `platforms`, `sources`, `posts`

```bash
# View stats
npm run stats

# Clear all data
npm run clear
```

## 🐛 Troubleshooting

**MongoDB not connecting?**
- Check MongoDB service is running
- Verify MONGODB_URI in .env

**Frontend can't connect to Backend?**
- Ensure backend runs on port 3000
- Check CORS settings

**Images not showing?**
- Run `npm run import` for sample data
- Check `http://localhost:3000/api/images`

---

**Author:** Vivid Development Team 