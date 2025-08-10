const { connectDB, disconnectDB } = require('../config/database');
const { Platform, Source, Post } = require('../models');

class DatabaseManager {
  constructor() {
    this.collections = ['platforms', 'sources', 'posts'];
  }

  async clearDatabase() {
    console.log('🗑️  Xóa toàn bộ dữ liệu database...');
    
    try {
      await connectDB();
      
      // Xóa tất cả collections
      await Post.deleteMany({});
      console.log('  ✅ Xóa collection: posts');
      
      await Source.deleteMany({});
      console.log('  ✅ Xóa collection: sources');
      
      await Platform.deleteMany({});
      console.log('  ✅ Xóa collection: platforms');
      
      console.log('🎉 Database đã được xóa sạch!');
      
    } catch (error) {
      console.error('❌ Lỗi khi xóa database:', error);
    } finally {
      await disconnectDB();
    }
  }

  async getDatabaseStats() {
    console.log('📊 Thống kê database...');
    
    try {
      await connectDB();
      
      // Đếm documents
      const platformCount = await Platform.countDocuments();
      const sourceCount = await Source.countDocuments();
      const postCount = await Post.countDocuments();
      const activePostCount = await Post.countDocuments({ status: 'active' });
      const postsWithImages = await Post.countDocuments({ 
        images: { $exists: true, $not: { $size: 0 } } 
      });
      
      // Thống kê theo platform
      const platformStats = await Post.aggregate([
        { $match: { status: 'active' } },
        { $lookup: { from: 'platforms', localField: 'platform', foreignField: '_id', as: 'platformInfo' } },
        { $unwind: '$platformInfo' },
        { $group: { _id: '$platformInfo.name', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]);
      
      // Thống kê theo ngày
      const dailyStats = await Post.aggregate([
        { $match: { status: 'active' } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$crawledAt" } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: -1 } },
        { $limit: 7 }
      ]);
      
      // In kết quả
      console.log('\n📈 THỐNG KÊ TỔNG QUAN:');
      console.log('====================');
      console.log(`🏢 Platforms: ${platformCount}`);
      console.log(`🌐 Sources: ${sourceCount}`);
      console.log(`📝 Posts: ${postCount} (${activePostCount} active)`);
      console.log(`🖼️  Posts có ảnh: ${postsWithImages}`);
      
      console.log('\n📊 THỐNG KÊ THEO PLATFORM:');
      console.log('==========================');
      platformStats.forEach(stat => {
        console.log(`  ${stat._id}: ${stat.count} posts`);
      });
      
      console.log('\n📅 THỐNG KÊ 7 NGÀY GẦN ĐÂY:');
      console.log('============================');
      dailyStats.forEach(stat => {
        console.log(`  ${stat._id}: ${stat.count} posts`);
      });
      
      return {
        platforms: platformCount,
        sources: sourceCount,
        posts: postCount,
        activePosts: activePostCount,
        postsWithImages: postsWithImages,
        platformStats,
        dailyStats
      };
      
    } catch (error) {
      console.error('❌ Lỗi khi lấy thống kê:', error);
      return null;
    } finally {
      await disconnectDB();
    }
  }

  async createIndexes() {
    console.log('🔍 Tạo indexes...');
    
    try {
      await connectDB();
      
      // Tạo indexes cho Post collection
      await Post.collection.createIndex({ crawledAt: -1 });
      console.log('  ✅ Index: crawledAt');
      
      await Post.collection.createIndex({ title: 'text', content: 'text' });
      console.log('  ✅ Index: text search');
      
      await Post.collection.createIndex({ platform: 1, crawledAt: -1 });
      console.log('  ✅ Index: platform + crawledAt');
      
      await Post.collection.createIndex({ source: 1, crawledAt: -1 });
      console.log('  ✅ Index: source + crawledAt');
      
      await Post.collection.createIndex({ status: 1, crawledAt: -1 });
      console.log('  ✅ Index: status + crawledAt');
      
      // Tạo indexes cho Source collection
      await Source.collection.createIndex({ url: 1 });
      console.log('  ✅ Index: source url');
      
      await Source.collection.createIndex({ platform: 1 });
      console.log('  ✅ Index: source platform');
      
      // Tạo indexes cho Platform collection
      await Platform.collection.createIndex({ name: 1 });
      console.log('  ✅ Index: platform name');
      
      console.log('🎉 Tất cả indexes đã được tạo!');
      
    } catch (error) {
      console.error('❌ Lỗi khi tạo indexes:', error);
    } finally {
      await disconnectDB();
    }
  }

  async validateData() {
    console.log('🔍 Kiểm tra tính toàn vẹn dữ liệu...');
    
    try {
      await connectDB();
      
      const issues = [];
      
      // Kiểm tra posts không có platform
      const postsWithoutPlatform = await Post.find({ platform: null });
      if (postsWithoutPlatform.length > 0) {
        issues.push(`${postsWithoutPlatform.length} posts không có platform`);
      }
      
      // Kiểm tra posts không có source
      const postsWithoutSource = await Post.find({ source: null });
      if (postsWithoutSource.length > 0) {
        issues.push(`${postsWithoutSource.length} posts không có source`);
      }
      
      // Kiểm tra posts có title rỗng
      const postsWithoutTitle = await Post.find({ 
        $or: [{ title: null }, { title: '' }] 
      });
      if (postsWithoutTitle.length > 0) {
        issues.push(`${postsWithoutTitle.length} posts không có title`);
      }
      
      // Kiểm tra duplicate contentHash
      const duplicateHashes = await Post.aggregate([
        { $match: { contentHash: { $ne: null } } },
        { $group: { _id: '$contentHash', count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } }
      ]);
      if (duplicateHashes.length > 0) {
        issues.push(`${duplicateHashes.length} duplicate contentHash`);
      }
      
      // Kiểm tra sources không có platform
      const sourcesWithoutPlatform = await Source.find({ platform: null });
      if (sourcesWithoutPlatform.length > 0) {
        issues.push(`${sourcesWithoutPlatform.length} sources không có platform`);
      }
      
      // In kết quả
      if (issues.length === 0) {
        console.log('✅ Dữ liệu hoàn toàn hợp lệ!');
      } else {
        console.log('⚠️  Phát hiện các vấn đề:');
        issues.forEach(issue => {
          console.log(`  - ${issue}`);
        });
      }
      
      return issues;
      
    } catch (error) {
      console.error('❌ Lỗi khi kiểm tra dữ liệu:', error);
      return [];
    } finally {
      await disconnectDB();
    }
  }

  async exportData(filename = 'database_export.json') {
    console.log(`📤 Export dữ liệu ra file ${filename}...`);
    
    try {
      await connectDB();
      
      // Lấy tất cả dữ liệu
      const platforms = await Platform.find({});
      const sources = await Source.find({}).populate('platform');
      const posts = await Post.find({}).populate('platform source');
      
      const exportData = {
        timestamp: new Date().toISOString(),
        stats: {
          platforms: platforms.length,
          sources: sources.length,
          posts: posts.length
        },
        data: {
          platforms,
          sources,
          posts
        }
      };
      
      // Ghi file
      const fs = require('fs');
      fs.writeFileSync(filename, JSON.stringify(exportData, null, 2));
      
      console.log(`✅ Đã export ${posts.length} posts, ${sources.length} sources, ${platforms.length} platforms`);
      console.log(`📁 File: ${filename}`);
      
    } catch (error) {
      console.error('❌ Lỗi khi export dữ liệu:', error);
    } finally {
      await disconnectDB();
    }
  }

  async showHelp() {
    console.log(`
🛠️  DATABASE MANAGER COMMANDS:
===============================

node utils/db-manager.js stats    - Xem thống kê database
node utils/db-manager.js clear    - Xóa toàn bộ dữ liệu  
node utils/db-manager.js indexes  - Tạo indexes
node utils/db-manager.js validate - Kiểm tra tính toàn vẹn
node utils/db-manager.js export   - Export dữ liệu ra JSON
node utils/db-manager.js help     - Hiển thị help

Ví dụ:
  npm run stats
  npm run clear
  node utils/db-manager.js export backup.json
`);
  }
}

// Command line interface
if (require.main === module) {
  const manager = new DatabaseManager();
  const command = process.argv[2];
  
  switch (command) {
    case 'stats':
      manager.getDatabaseStats();
      break;
    case 'clear':
      manager.clearDatabase();
      break;
    case 'indexes':
      manager.createIndexes();
      break;
    case 'validate':
      manager.validateData();
      break;
    case 'export':
      const filename = process.argv[3] || 'database_export.json';
      manager.exportData(filename);
      break;
    case 'help':
    default:
      manager.showHelp();
      break;
  }
}

module.exports = DatabaseManager; 