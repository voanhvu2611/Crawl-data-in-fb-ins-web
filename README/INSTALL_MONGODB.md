# Hướng dẫn cài đặt MongoDB trên Windows

## 🎯 Các cách cài đặt MongoDB

### 1. Cách 1: Cài đặt MongoDB Community Server (Khuyến nghị)

#### Download và cài đặt:
1. Truy cập: https://www.mongodb.com/try/download/community
2. Chọn:
   - Version: Latest
   - Platform: Windows
   - Package: MSI
3. Download và chạy file `.msi`
4. Trong quá trình cài đặt:
   - Chọn "Complete" installation
   - Tick "Install MongoDB as a Service"
   - Tick "Install MongoDB Compass" (GUI tool)

#### Khởi động service:
```powershell
# Khởi động MongoDB service
net start MongoDB

# Kiểm tra service đang chạy
sc query MongoDB

# Dừng service (nếu cần)
net stop MongoDB
```

### 2. Cách 2: Sử dụng Chocolatey

```powershell
# Cài đặt Chocolatey (nếu chưa có)
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Cài đặt MongoDB
choco install mongodb

# Khởi động service
net start MongoDB
```

### 3. Cách 3: Sử dụng Docker (Dễ nhất)

```powershell
# Cài đặt Docker Desktop từ: https://www.docker.com/products/docker-desktop/

# Chạy MongoDB container
docker run -d -p 27017:27017 --name mongodb mongo:latest

# Kiểm tra container
docker ps

# Dừng container
docker stop mongodb

# Khởi động lại container
docker start mongodb
```

## 🔧 Kiểm tra cài đặt

### Kiểm tra MongoDB đang chạy:
```powershell
# Cách 1: Kiểm tra service
sc query MongoDB

# Cách 2: Kiểm tra port
netstat -an | findstr :27017

# Cách 3: Test connection
mongosh --eval "db.adminCommand('ping')"
```

### Nếu mongosh không có:
```powershell
# Cài đặt MongoDB Shell riêng
# Download từ: https://www.mongodb.com/try/download/shell

# Hoặc sử dụng mongo legacy (đã có sẵn)
mongo --eval "db.adminCommand('ping')"
```

## 🐛 Troubleshooting

### Lỗi "mongosh is not recognized":
```powershell
# Thêm MongoDB vào PATH
# Thêm đường dẫn sau vào System PATH:
C:\Program Files\MongoDB\Server\7.0\bin

# Hoặc sử dụng mongo thay vì mongosh
mongo --eval "db.adminCommand('ping')"
```

### Lỗi "MongoDB service not found":
```powershell
# Khởi động MongoDB thủ công
mongod --dbpath "C:\data\db"

# Tạo thư mục data nếu chưa có
mkdir C:\data\db
```

### Lỗi "Access denied":
```powershell
# Chạy PowerShell as Administrator
# Hoặc sử dụng Docker thay thế
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

## ✅ Xác nhận cài đặt thành công

```powershell
# 1. Kiểm tra service
net start MongoDB

# 2. Test connection
mongosh --eval "db.adminCommand('ping')"
# Expected output: { ok: 1 }

# 3. Kết nối và tạo test data
mongosh
use test
db.testCollection.insertOne({message: "Hello MongoDB"})
db.testCollection.find()
exit
```

## 🚀 Sẵn sàng chạy project

Sau khi MongoDB đã chạy thành công:

```powershell
# Quay lại thư mục project
cd "E:\Software Engineer Case Study"

# Chạy import dữ liệu
npm run import

# Kiểm tra kết quả
mongosh scraper_case_study
show collections
```

## 📚 Tài liệu tham khảo

- [MongoDB Windows Installation](https://docs.mongodb.com/manual/tutorial/install-mongodb-on-windows/)
- [MongoDB Shell (mongosh)](https://docs.mongodb.com/mongodb-shell/)
- [MongoDB Compass GUI](https://docs.mongodb.com/compass/) 