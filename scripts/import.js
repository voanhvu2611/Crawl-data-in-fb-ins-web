const fs = require("fs");
const path = require("path");
const { connectDB, disconnectDB } = require("../config/database");
const { Platform, Source, Post } = require("../models");

class DataImporter {
  constructor() {
    this.stats = {
      platforms: { created: 0, updated: 0, errors: 0 },
      sources: { created: 0, updated: 0, errors: 0 },
      posts: { created: 0, updated: 0, skipped: 0, errors: 0 },
    };
  }

  async importData(jsonFilePath = "../scraped_data.json") {
    try {
      // Kết nối database
      await connectDB();

      // Đọc dữ liệu từ JSON file
      const jsonData = this.readJsonFile(jsonFilePath);

      if (!jsonData || jsonData.length === 0) {
        throw new Error("Không có dữ liệu để import");
      }

      // Import từng bước
      await this.importPlatforms(jsonData);
      await this.importSources(jsonData);
      await this.importPosts(jsonData);

      // In thống kê
      this.printImportStats();
    } catch (error) {
      console.error("Lỗi khi import dữ liệu:", error);
    } finally {
      await disconnectDB();
    }
  }

  readJsonFile(filePath) {
    try {
      const fullPath = path.resolve(__dirname, filePath);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`File không tồn tại: ${fullPath}`);
      }

      const data = fs.readFileSync(fullPath, "utf8");
      return JSON.parse(data);
    } catch (error) {
      console.error("Lỗi đọc file JSON:", error);
      return null;
    }
  }

  async importPlatforms(jsonData) {
    // Tạo platforms mặc định dựa trên source URLs
    const platformNames = this.detectPlatformsFromSources(jsonData);

    for (const platformName of platformNames) {
      try {
        const existingPlatform = await Platform.findOne({ name: platformName });

        if (!existingPlatform) {
          // Tạo platform mới
          const platform = new Platform({
            name: platformName,
            description: this.getPlatformDescription(platformName),
            baseUrl: this.getPlatformBaseUrl(platformName),
            isActive: true,
            crawlSettings: {
              maxPosts: 5,
              delayBetweenRequests: 2000,
            },
          });

          await platform.save();
          this.stats.platforms.created++;
          console.log(`Tạo platform: ${platformName}`);
        } else {
          this.stats.platforms.updated++;
          console.log(`Platform đã tồn tại: ${platformName}`);
        }
      } catch (error) {
        this.stats.platforms.errors++;
        console.error(`Lỗi import platform ${platformName}:`, error.message);
      }
    }
  }

  async importSources(jsonData) {

    // Lấy danh sách sources unique từ dữ liệu
    const sourceUrls = [...new Set(jsonData.map((item) => item.source))];

    for (const sourceUrl of sourceUrls) {
      try {
        const existingSource = await Source.findOne({ url: sourceUrl });

        if (!existingSource) {
          // Tìm platform tương ứng dựa trên URL
          const platformName = this.detectPlatformFromUrl(sourceUrl);
          const platform = await Platform.findOne({ name: platformName });

          if (!platform) {
            throw new Error(`Không tìm thấy platform: ${platformName}`);
          }

          // Tạo source mới
          const source = new Source({
            url: sourceUrl,
            platform: platform._id,
            name: this.extractSourceName(sourceUrl),
            description: `Nguồn dữ liệu từ ${platformName}`,
            isActive: true,
            lastCrawledAt: new Date(),
            crawlCount: 1,
            successfulCrawls: 0,
            failedCrawls: 0,
          });

          await source.save();
          this.stats.sources.created++;
          console.log(`Tạo source: ${this.extractSourceName(sourceUrl)}`);
        } else {
          // Cập nhật thông tin source
          existingSource.lastCrawledAt = new Date();
          existingSource.crawlCount += 1;
          await existingSource.save();

          this.stats.sources.updated++;
          console.log(`Source đã tồn tại: ${existingSource.name}`);
        }
      } catch (error) {
        this.stats.sources.errors++;
        console.error(`Lỗi import source ${sourceUrl}:`, error.message);
      }
    }
  }

  async importPosts(jsonData) {
    console.log("\nImport Posts...");

    for (let i = 0; i < jsonData.length; i++) {
      const item = jsonData[i];

      try {
        // Tìm platform và source references
        const platformName = this.detectPlatformFromUrl(item.source);
        const platform = await Platform.findOne({ name: platformName });
        const source = await Source.findOne({ url: item.source });

        if (!platform || !source) {
          throw new Error(
            `Không tìm thấy platform hoặc source cho item ${i + 1}`
          );
        }

        // Xử lý thời gian
        const publishedAt = new Date(item.date);
        const crawledAt = new Date();

        // Kiểm tra duplicate bằng contentHash
        const duplicate = await Post.findDuplicate(
          item.title,
          item.articleUrl,
          publishedAt
        );

        if (duplicate) {
          this.stats.posts.skipped++;
          console.log(`Bỏ qua duplicate: ${item.title.substring(0, 50)}...`);
          continue;
        }

        // Xử lý images
        const images = [];
        if (item.imageUrl || item.localImagePath) {
          const imageData = {
            originalUrl: item.imageUrl || null,
            localPath: item.localImagePath || null,
            filename: item.localImagePath
              ? path.basename(item.localImagePath)
              : null,
            downloadedAt: crawledAt,
            isValid: true,
          };

          // Thêm thông tin file nếu có
          if (item.localImagePath && fs.existsSync(item.localImagePath)) {
            try {
              const stats = fs.statSync(item.localImagePath);
              imageData.fileSize = stats.size;
              imageData.mimeType = this.getMimeType(item.localImagePath);
            } catch (e) {
              // Ignore file stat errors
            }
          }

          images.push(imageData);
        }

        // Tạo post mới
        const post = new Post({
          title: item.title,
          content: item.title, // Sử dụng title làm content
          articleUrl: item.articleUrl,
          source: source._id,
          platform: platform._id,
          publishedAt: publishedAt,
          crawledAt: crawledAt,
          images: images,
          status: "active",
          tags: this.extractTags(item.title),
          metadata: {
            likes: 0,
            shares: 0,
            comments: 0,
            engagement: 0,
          },
        });

        await post.save();
        this.stats.posts.created++;

        // Cập nhật source statistics
        source.successfulCrawls += 1;
        await source.save();

        console.log(
          `Import post ${i + 1}/${jsonData.length}: ${item.title.substring(
            0,
            50
          )}...`
        );
      } catch (error) {
        this.stats.posts.errors++;
        console.error(`Lỗi import post ${i + 1}:`, error.message);

        // Cập nhật failed crawl stats
        try {
          const source = await Source.findOne({ url: item.source });
          if (source) {
            source.failedCrawls += 1;
            await source.save();
          }
        } catch (e) {
          // Ignore nested errors
        }
      }
    }
  }

  // Helper methods
  detectPlatformsFromSources(jsonData) {
    const sourceUrls = [...new Set(jsonData.map(item => item.source))];
    const platforms = new Set();
    
    sourceUrls.forEach(url => {
      const platform = this.detectPlatformFromUrl(url);
      platforms.add(platform);
    });
    
    return Array.from(platforms);
  }

  detectPlatformFromUrl(url) {
    if (!url) return 'Generic';
    
    const urlLower = url.toLowerCase();
    
    if (urlLower.includes('facebook.com')) return 'Facebook';
    if (urlLower.includes('instagram.com')) return 'Instagram';
    if (urlLower.includes('jivh-hurgelt.mn')) return 'JIVH';
    if (urlLower.includes('emonos.mn')) return 'Emonos';
    if (urlLower.includes('babyworld.mn')) return 'BabyWorld';
    if (urlLower.includes('nomin.mn')) return 'Nomin';
    
    return 'Generic';
  }

  getPlatformDescription(platformName) {
    const descriptions = {
      Facebook: " Facebook",
      Instagram: "Instagram ",
      JIVH: "Website thương mại điện tử JIVH - sản phẩm mẹ và bé",
      Emonos: "Website thương mại điện tử Emonos - sản phẩm đa dạng",
      BabyWorld: "Website thương mại điện tử BabyWorld - sản phẩm mẹ và bé",
      Nomin: "Website thương mại điện tử Nomin - sản phẩm đa dạng",
      Generic: "Các website tổng quát khác",
    };
    return descriptions[platformName] || `Platform ${platformName}`;
  }

  getPlatformBaseUrl(platformName) {
    const baseUrls = {
      Facebook: "https://facebook.com",
      Instagram: "https://instagram.com",
      JIVH: "https://jivh-hurgelt.mn",
      Emonos: "https://emonos.mn",
      BabyWorld: "https://babyworld.mn",
      Nomin: "https://nomin.mn",
      Generic: null,
    };
    return baseUrls[platformName] || null;
  }

  extractSourceName(url) {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname;

      // Xử lý các trường hợp đặc biệt
      if (hostname.includes("facebook.com")) {
        const pathParts = urlObj.pathname.split("/").filter((p) => p);
        return pathParts[0] || "Facebook Page";
      }

      if (hostname.includes("instagram.com")) {
        const pathParts = urlObj.pathname.split("/").filter((p) => p);
        return pathParts[0] || "Instagram Account";
      }

      // Trường hợp khác
      return hostname.replace("www.", "").replace(/\./g, "_");
    } catch (error) {
      return "Unknown Source";
    }
  }

  extractTags(title) {
    const tags = [];

    // Trích xuất hashtags
    const hashtags = title.match(/#\w+/g);
    if (hashtags) {
      tags.push(...hashtags);
    }

    // Keywords phổ biến trong domain mẹ và bé
    const keywords = [
      "baby",
      "mom",
      "kid",
      "child",
      "product",
      "sale",
      "new",
      "discount",
      "mamako",
      "nestle",
      "pigeon",
      "dr browns",
      "baboo",
      "twistshake",
      "nuby",
      "munchkin",
      "haakaa",
      "humana",
      "babybio",
    ];

    for (const keyword of keywords) {
      if (title.toLowerCase().includes(keyword.toLowerCase())) {
        tags.push(keyword);
      }
    }

    return [...new Set(tags)]; // Remove duplicates
  }

  getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".bmp": "image/bmp",
    };
    return mimeTypes[ext] || "image/jpeg";
  }

  printImportStats() {
    console.log("\nTHỐNG KÊ IMPORT:");
    console.log("==================");

    console.log("\nPlatforms:");
    console.log(`Tạo mới: ${this.stats.platforms.created}`);
    console.log(`Cập nhật: ${this.stats.platforms.updated}`);
    console.log(`Lỗi: ${this.stats.platforms.errors}`);

    console.log("\nSources:");
    console.log(`Tạo mới: ${this.stats.sources.created}`);
    console.log(`Cập nhật: ${this.stats.sources.updated}`);
    console.log(`Lỗi: ${this.stats.sources.errors}`);

    console.log("\nPosts:");
    console.log(`Tạo mới: ${this.stats.posts.created}`);
    console.log(`Cập nhật: ${this.stats.posts.updated}`);
    console.log(`Bỏ qua (duplicate): ${this.stats.posts.skipped}`);
    console.log(`Lỗi: ${this.stats.posts.errors}`);

    const totalProcessed =
      this.stats.posts.created +
      this.stats.posts.updated +
      this.stats.posts.skipped +
      this.stats.posts.errors;
    console.log(`\nTổng cộng xử lý: ${totalProcessed} items`);
  }
}

// Command line interface
if (require.main === module) {
  const importer = new DataImporter();
  const jsonFile = process.argv[2] || "../scraped_data.json";

  console.log(`Đọc dữ liệu từ: ${jsonFile}`);
  importer.importData(jsonFile);
}

module.exports = DataImporter;
