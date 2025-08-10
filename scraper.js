const puppeteer = require("puppeteer");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const archiver = require("archiver");
const crypto = require("crypto");

class WebScraper {
  constructor() {
    this.downloadFolder = "downloaded_images";
    this.results = [];
    this.maxPosts = 5;
    this.downloadedImages = new Set();
    this.imageHashes = new Map();

    // Tạo thư mục download nếu chưa có
    if (!fs.existsSync(this.downloadFolder)) {
      fs.mkdirSync(this.downloadFolder, { recursive: true });
    }
  }

  // Hàm delay
  delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Tạo hash cho URL
  createUrlHash(url) {
    return crypto.createHash("md5").update(url).digest("hex").substring(0, 8);
  }

  // Kiểm tra URL ảnh hợp lệ
  isValidImageUrl(url) {
    if (!url) return false;
    const invalidPatterns = [
      /profile_pic/i,
      /avatar/i,
      /icon/i,
      /emoji/i,
      /reaction/i,
      /badge/i,
      /button/i,
      /logo/i,
      /16x16/i,
      /24x24/i,
      /32x32/i,
      /48x48/i,
      /64x64/i,
      /100x100/i,
      /data:image/i,
      /\.svg$/i,
      /spinner/i,
      /loading/i,
      /placeholder/i,
    ];
    return !invalidPatterns.some((pattern) => pattern.test(url));
  }

  // Tải ảnh về local
  async downloadImage(imageUrl, filename) {
    try {
      if (!this.isValidImageUrl(imageUrl)) {
        console.log(`Bỏ qua URL không hợp lệ: ${imageUrl}`);
        return null;
      }

      const urlHash = this.createUrlHash(imageUrl);
      if (this.downloadedImages.has(urlHash)) {
        console.log(`Ảnh đã tồn tại, bỏ qua: ${imageUrl}`);
        return this.imageHashes.get(urlHash);
      }

      const response = await axios({
        method: "GET",
        url: imageUrl,
        responseType: "stream",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        timeout: 10000,
      });

      const contentType = response.headers["content-type"];
      if (!contentType || !contentType.startsWith("image/")) {
        console.log(`Không phải file ảnh: ${imageUrl}`);
        return null;
      }

      const contentLength = response.headers["content-length"];
      if (contentLength && parseInt(contentLength) < 5000) {
        console.log(`File ảnh quá nhỏ: ${imageUrl}`);
        return null;
      }

      const timestamp = Date.now();
      const fileExtension = path.extname(filename) || ".jpg";
      const baseName = path.basename(filename, fileExtension);
      const uniqueFilename = `${baseName}_${urlHash}_${timestamp}${fileExtension}`;
      const filepath = path.join(this.downloadFolder, uniqueFilename);

      const writer = fs.createWriteStream(filepath);
      response.data.pipe(writer);

      return new Promise((resolve, reject) => {
        writer.on("finish", () => {
          this.downloadedImages.add(urlHash);
          this.imageHashes.set(urlHash, filepath);
          console.log(`Đã tải ảnh: ${uniqueFilename}`);
          resolve(filepath);
        });
        writer.on("error", reject);
      });
    } catch (error) {
      console.error(`Lỗi khi tải ảnh ${imageUrl}:`, error.message);
      return null;
    }
  }

  // Parse thời gian đăng bài - cải tiến với fallback
  parseTime(timeText) {
    if (!timeText) {
      console.log("Không có thời gian, sử dụng thời gian hiện tại");
      // Trả về chỉ ngày theo định dạng YYYY-MM-DD
      return new Date().toISOString().split("T")[0];
    }

    console.log(`Đang parse thời gian: "${timeText}"`);
    const now = new Date();
    const timeStr = timeText.toLowerCase().trim();

    // Kiểm tra nếu đã là ISO timestamp, chỉ lấy phần ngày
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(timeText)) {
      const dateOnly = timeText.split("T")[0];
      console.log(`✓ Đã là ISO format, lấy phần ngày: ${dateOnly}`);
      return dateOnly;
    }

    // Loại bỏ các ký tự đặc biệt và chuẩn hóa
    const cleanTimeStr = timeStr.replace(/[^\w\s:/-]/g, " ").trim();

    // 1. Thử parse thời gian tuyệt đối trước
    const absolutePatterns = [
      // ISO format
      /(\d{4})-(\d{1,2})-(\d{1,2})/,
      // dd/mm/yyyy
      /(\d{1,2})\/(\d{1,2})\/(\d{4})/,
      // dd-mm-yyyy
      /(\d{1,2})-(\d{1,2})-(\d{4})/,
      // dd.mm.yyyy
      /(\d{1,2})\.(\d{1,2})\.(\d{4})/,
      // dd tháng mm, yyyy
      /(\d{1,2})\s+th[aáàảãạăắằẳẵặâấầẩẫậ]ng\s+(\d{1,2})[,\s]+(\d{4})/,
      // dd thg mm, yyyy
      /(\d{1,2})\s+thg\s+(\d{1,2})[,\s]+(\d{4})/,
      // Month dd, yyyy
      /(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})[,\s]+(\d{4})/,
      // dd Month yyyy
      /(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/,
    ];

    for (const pattern of absolutePatterns) {
      const match = cleanTimeStr.match(pattern);
      if (match) {
        try {
          let date;
          if (
            pattern.source.includes("th[aáàảãạăắằẳẵặâấầẩẫậ]ng") ||
            pattern.source.includes("thg")
          ) {
            // dd tháng mm, yyyy
            date = new Date(match[3], match[2] - 1, match[1]);
          } else if (
            pattern.source.includes("(\\d{4})-(\\d{1,2})-(\\d{1,2})")
          ) {
            // yyyy-mm-dd
            date = new Date(match[1], match[2] - 1, match[3]);
          } else if (pattern.source.includes("january|february")) {
            // Month dd, yyyy
            const months = {
              january: 0,
              february: 1,
              march: 2,
              april: 3,
              may: 4,
              june: 5,
              july: 6,
              august: 7,
              september: 8,
              october: 9,
              november: 10,
              december: 11,
            };
            date = new Date(match[3], months[match[1]], match[2]);
          } else {
            // dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy
            date = new Date(match[3], match[2] - 1, match[1]);
          }

          if (!isNaN(date.getTime())) {
            // Trả về chỉ phần ngày theo định dạng YYYY-MM-DD
            const dateOnly = date.toISOString().split("T")[0];
            console.log(`✓ Parse thành công thời gian tuyệt đối: ${dateOnly}`);
            return dateOnly;
          }
        } catch (e) {
          continue;
        }
      }
    }

    // 2. Thử parse thời gian tương đối
    const relativePatterns = [
      { pattern: /(\d+)\s*(giây|second|sec|s)/, unit: "seconds" },
      { pattern: /(\d+)\s*(phút|minute|min|m)/, unit: "minutes" },
      { pattern: /(\d+)\s*(giờ|hour|hr|h)/, unit: "hours" },
      { pattern: /(\d+)\s*(ngày|day|d)/, unit: "days" },
      { pattern: /(\d+)\s*(tuần|week|w)/, unit: "weeks" },
      { pattern: /(\d+)\s*(tháng|month|mo)/, unit: "months" },
      { pattern: /(\d+)\s*(năm|year|yr|y)/, unit: "years" },
    ];

    for (const { pattern, unit } of relativePatterns) {
      const match = cleanTimeStr.match(pattern);
      if (match) {
        const value = parseInt(match[1]);
        let date;

        switch (unit) {
          case "seconds":
            date = new Date(now.getTime() - value * 1000);
            break;
          case "minutes":
            date = new Date(now.getTime() - value * 60 * 1000);
            break;
          case "hours":
            date = new Date(now.getTime() - value * 60 * 60 * 1000);
            break;
          case "days":
            date = new Date(now.getTime() - value * 24 * 60 * 60 * 1000);
            break;
          case "weeks":
            date = new Date(now.getTime() - value * 7 * 24 * 60 * 60 * 1000);
            break;
          case "months":
            date = new Date(
              now.getFullYear(),
              now.getMonth() - value,
              now.getDate()
            );
            break;
          case "years":
            date = new Date(
              now.getFullYear() - value,
              now.getMonth(),
              now.getDate()
            );
            break;
        }

        // Trả về chỉ phần ngày theo định dạng YYYY-MM-DD
        const dateOnly = date.toISOString().split("T")[0];
        console.log(`✓ Parse thành công thời gian tương đối: ${dateOnly}`);
        return dateOnly;
      }
    }

    // 3. Thử parse với Date constructor
    try {
      const date = new Date(timeText);
      if (!isNaN(date.getTime())) {
        // Trả về chỉ phần ngày theo định dạng YYYY-MM-DD
        const dateOnly = date.toISOString().split("T")[0];
        console.log(`✓ Parse thành công với Date constructor: ${dateOnly}`);
        return dateOnly;
      }
    } catch (e) {
      // Ignore
    }

    // 4. Fallback - sử dụng thời gian hiện tại
    console.log(
      `⚠️ Không thể parse thời gian "${timeText}", sử dụng thời gian hiện tại`
    );
    return new Date().toISOString().split("T")[0]; // Trả về chỉ phần ngày
  }

  // Crawl Facebook page
  async scrapeFacebookPage(url) {
    console.log(`Đang crawl Facebook: ${url}`);

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
      });

      const page = await browser.newPage();
      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
      );
      await page.goto(url, { waitUntil: "networkidle2" });

      await this.delay(5000);

      // Scroll để load thêm bài viết
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        await this.delay(2000);
      }

      const posts = await page.evaluate((maxPosts) => {
        // Hàm helper để trích xuất text từ cấu trúc phức tạp
        function extractTextContent(element) {
          if (!element) return "";
          
          // Nếu là nút text, trả về nội dung
          if (element.nodeType === 3) return element.textContent.trim();
          
          // Nếu phần tử bị ẩn, bỏ qua
          const style = window.getComputedStyle(element);
          if (style.display === "none" || style.visibility === "hidden") {
            return "";
          }

          // Thu thập text từ tất cả các con (kể cả các phần tử ẩn)
          let text = "";
          const childNodes = element.childNodes;
          for (let i = 0; i < childNodes.length; i++) {
            if (childNodes[i].nodeType === 3) {
              // Nút text
              text += childNodes[i].textContent.trim() + " ";
            } else if (childNodes[i].nodeType === 1) {
              // Phần tử
              const childStyle = window.getComputedStyle(childNodes[i]);
              if (childStyle.display !== "none" && childStyle.visibility !== "hidden") {
                text += extractTextContent(childNodes[i]) + " ";
              }
            }
          }

          return text.trim();
        }
        
        // Hàm để chuyển đổi timestamp thành định dạng YYYY-MM-DD
        function formatDateOnly(dateObj) {
          if (!dateObj || isNaN(dateObj)) return null;
          const year = dateObj.getFullYear();
          const month = String(dateObj.getMonth() + 1).padStart(2, '0');
          const day = String(dateObj.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        }

        const postElements = Array.from(
          document.querySelectorAll(
            '[data-pagelet*="FeedUnit"], [role="article"], div[data-testid="fbfeed_story"]'
          )
        );

        const results = [];
        const seenImages = new Set();

        for (let i = 0; i < Math.min(postElements.length, maxPosts); i++) {
          const post = postElements[i];
          const postData = {};

          // Lấy tiêu đề/caption
          const captionSelectors = [
            '[data-ad-preview="message"]',
            '[data-testid="post_message"]',
            'div[data-testid="post_message"] span',
            'div[dir="auto"]:not([data-testid="reactions"]) span',
            'div[style*="text-align: start"] span:first-child',
            ".userContent",
            'div[data-testid="post_message"] div[dir="auto"]',
          ];

          let captionText = "";
          for (const selector of captionSelectors) {
            const element = post.querySelector(selector);
            if (element) {
              const text = element.innerText || element.textContent;
              if (
                text &&
                text.trim().length > 10 &&
                !text.includes("Thích") &&
                !text.includes("Bình luận") &&
                !text.includes("Chia sẻ")
              ) {
                captionText = text.trim();
                break;
              }
            }
          }

          postData.title = captionText || `Bài viết Facebook ${i + 1}`;

          // Lấy URL ảnh
          const imageSelectors = [
            'img[src*="scontent"][width][height]:not([src*="profile_pic"]):not([src*="avatar"])',
            'img[src*="fbcdn"][width][height]:not([src*="profile_pic"]):not([src*="avatar"])',
            'div[data-testid="post_message"] ~ div img[src*="scontent"]',
            'div[role="img"] img[src*="scontent"]',
            'a[href*="/photo/"] img',
          ];

          let mainImage = null;
          for (const selector of imageSelectors) {
            const imgs = post.querySelectorAll(selector);
            for (const img of imgs) {
              const src = img.src;
              const width = parseInt(img.width) || 0;
              const height = parseInt(img.height) || 0;

              if (src && width > 200 && height > 200 && !seenImages.has(src)) {
                if (
                  !src.includes("profile_pic") &&
                  !src.includes("avatar") &&
                  !src.includes("icon") &&
                  !src.includes("emoji") &&
                  !src.includes("reaction")
                ) {
                  mainImage = src;
                  seenImages.add(src);
                  break;
                }
              }
            }
            if (mainImage) break;
          }

          postData.imageUrl = mainImage;

          // Lấy link bài viết
          const linkSelectors = [
            'a[href*="/posts/"]',
            'a[href*="/photo/"]',
            'a[href*="/videos/"]',
            'a[aria-label*="time"]',
            'a[role="link"][tabindex="0"]',
          ];

          for (const selector of linkSelectors) {
            const linkElement = post.querySelector(selector);
            if (
              linkElement &&
              linkElement.href &&
              linkElement.href.includes("/")
            ) {
              postData.articleUrl = linkElement.href;
              break;
            }
          }

          postData.articleUrl = postData.articleUrl || window.location.href;

          // Lấy thời gian - CHỈ LẤY NGÀY THÁNG NĂM
          let dateText = null;
          let dateOnly = null;

          // 1. Ưu tiên tìm timestamp từ data-utime attribute
          const dataTimeElement = post.querySelector('[data-utime]');
          if (dataTimeElement) {
            const utime = dataTimeElement.getAttribute('data-utime');
            if (utime) {
              // utime là timestamp Unix seconds, chuyển thành YYYY-MM-DD
              const date = new Date(parseInt(utime) * 1000);
              dateOnly = formatDateOnly(date);
              if (dateOnly) {
                console.log(`✓ Lấy được ngày từ data-utime: ${dateOnly}`);
                postData.rawDate = dateOnly;
                results.push(postData);
                continue;
              }
            }
          }
          
          // 2. Nếu không có timestamp, tìm từ thuộc tính datetime của thẻ time
          if (!dateOnly) {
            const timeElement = post.querySelector('time[datetime]');
            if (timeElement) {
              const datetime = timeElement.getAttribute('datetime');
              if (datetime) {
                // Chuyển datetime thành YYYY-MM-DD
                const date = new Date(datetime);
                dateOnly = formatDateOnly(date);
                if (dateOnly) {
                  console.log(`✓ Lấy được ngày từ time tag: ${dateOnly}`);
                  postData.rawDate = dateOnly;
                  results.push(postData);
                  continue;
                }
              }
            }
          }

          // 3. Tìm kiếm trong các thẻ span có cấu trúc phức tạp
          if (!dateOnly) {
            const timeSpanSelectors = [
              'a[href*="/posts/"] span[class*="xdj266r"]',
              'a[role="link"] span[class*="x"]',
              'a[aria-label*="time"] span', 
              'span[id*="jsc_"]',
              'span[data-testid="story-subtitle"] a span',
            ];

            for (const selector of timeSpanSelectors) {
              const elements = post.querySelectorAll(selector);
              if (elements.length > 0) {
                for (const element of elements) {
                  const extractedText = extractTextContent(element);
                  if (extractedText && extractedText.trim().length > 0) {
                    const hasTimePattern = /\d{1,2}[:\.]\d{1,2}/.test(extractedText) ||
                                         /\d{1,2}\s*(giờ|hour|h|phút|min|m|ngày|day|d)/.test(extractedText) ||
                                         /\d{1,2}\/\d{1,2}\/\d{4}/.test(extractedText) ||
                                         /\d{1,2}-\d{1,2}-\d{4}/.test(extractedText);
                    
                    if (hasTimePattern) {
                      dateText = extractedText.trim();
                      break;
                    }
                  }
                }
                if (dateText) break;
              }
            }
          }

          // 4. Thử với các selector thông thường
          if (!dateText && !dateOnly) {
            const dateSelectors = [
              'a[role="link"] abbr[title]',
              'a[role="link"] span[title]',
              'a[aria-label*="time"] abbr[title]',
              'a[aria-label*="time"] span[title]',
              'a[href*="/posts/"] span',
              'a[href*="/photo/"] span',
            ];

            for (const selector of dateSelectors) {
              const dateElement = post.querySelector(selector);
              if (dateElement) {
                dateText = dateElement.getAttribute("title") ||
                           dateElement.innerText ||
                           dateElement.textContent;

                if (dateText && dateText.trim().length > 0) {
                  break;
                }
              }
            }
          }

          postData.rawDate = dateOnly || dateText || new Date().toISOString().split('T')[0];
          results.push(postData);
        }

        return results;
      }, this.maxPosts);

      // Xử lý kết quả
      const processedPosts = [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];

        // Parse thời gian - CHỈ LẤY NGÀY
        const parsedDate = this.parseTime(post.rawDate);
        console.log(`Bài viết FB ${i + 1}: Ngày đăng "${parsedDate}"`);

        // Tải ảnh nếu có
        let localImagePath = null;
        if (post.imageUrl) {
          const filename = `fb_${url
            .split("/")
            .pop()
            .replace(/[^a-zA-Z0-9]/g, "_")}_${i + 1}.jpg`;
          localImagePath = await this.downloadImage(post.imageUrl, filename);
        }

        // Chỉ giữ lại các trường cần thiết
        const finalPost = {
          title: post.title,
          imageUrl: post.imageUrl || null,
          articleUrl: post.articleUrl,
          date: parsedDate,
          source: url,
          localImagePath: localImagePath,
        };

        processedPosts.push(finalPost);
      }

      // Sắp xếp theo thời gian mới nhất
      processedPosts.sort((a, b) => new Date(b.date) - new Date(a.date));

      await browser.close();
      return processedPosts.slice(0, this.maxPosts);
    } catch (error) {
      console.error(`Lỗi khi crawl Facebook ${url}:`, error.message);
      return [];
    }
  }

  // Crawl Instagram page
  async scrapeInstagramPage(url) {
    console.log(`Đang crawl Instagram: ${url}`);

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
      });

      const page = await browser.newPage();
      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
      );
      await page.goto(url, { waitUntil: "networkidle2" });

      await this.delay(5000);

      // Scroll để load thêm bài viết
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        await this.delay(2000);
      }

      const posts = await page.evaluate((maxPosts) => {
        // Hàm để chỉ lấy phần ngày từ timestamp
        function formatDateOnly(dateObj) {
          if (!dateObj || isNaN(dateObj)) return null;
          const year = dateObj.getFullYear();
          const month = String(dateObj.getMonth() + 1).padStart(2, '0');
          const day = String(dateObj.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        }
        
        const postLinks = Array.from(
          document.querySelectorAll(
            'article a[href*="/p/"], article a[href*="/reel/"]'
          )
        );

        const results = [];
        const seenImages = new Set();

        for (let i = 0; i < Math.min(postLinks.length, maxPosts); i++) {
          const link = postLinks[i];
          const postData = {};

          postData.articleUrl = link.href;

          // Lấy ảnh
          const imgElement = link.querySelector("img");
          if (imgElement) {
            const src = imgElement.src;
            const alt = imgElement.alt || "";

            if (
              src &&
              !src.includes("profile_pic") &&
              !alt.includes("profile picture") &&
              !seenImages.has(src)
            ) {
              const width = parseInt(imgElement.width) || 0;
              const height = parseInt(imgElement.height) || 0;

              if (width > 150 && height > 150) {
                postData.imageUrl = src;
                seenImages.add(src);
              }
            }
          }

          // Lấy tiêu đề
          const caption =
            imgElement && imgElement.alt && imgElement.alt.length > 10
              ? imgElement.alt
              : `Bài viết Instagram ${i + 1}`;
          postData.title = caption;

          // Lấy thời gian đăng bài - CHỈ LẤY NGÀY THÁNG NĂM
          const article = link.closest("article");
          let dateOnly = null;
          
          if (article) {
            // Ưu tiên tìm thẻ time với attribute datetime
            const timeElements = article.querySelectorAll('time');
            for (const timeElement of timeElements) {
              if (timeElement.hasAttribute('datetime')) {
                // Lấy datetime và chuyển thành YYYY-MM-DD
                const datetime = timeElement.getAttribute('datetime');
                const date = new Date(datetime);
                if (!isNaN(date.getTime())) {
                  dateOnly = formatDateOnly(date);
                  if (dateOnly) {
                    console.log(`✓ Lấy được ngày từ datetime: ${dateOnly}`);
                    break;
                  }
                }
              }
            }
            
            // Nếu không tìm thấy datetime hợp lệ, thử lấy text hiển thị
            if (!dateOnly) {
              for (const timeElement of timeElements) {
                const displayText = timeElement.textContent.trim();
                if (displayText) {
                  // Lưu text để parse sau
                  postData.rawDateText = displayText;
                  break;
                }
              }
            }
          }

          // Gán ngày đăng
          postData.rawDate = dateOnly || postData.rawDateText || new Date().toISOString().split('T')[0];
          delete postData.rawDateText; // Xóa trường tạm

          results.push(postData);
        }

        return results;
      }, this.maxPosts);

      // Xử lý kết quả
      const processedPosts = [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];

        // Parse thời gian - CHỈ LẤY NGÀY
        const parsedDate = this.parseTime(post.rawDate);
        console.log(`Bài viết Instagram ${i + 1}: Ngày đăng "${parsedDate}"`);

        // Tải ảnh nếu có
        let localImagePath = null;
        if (post.imageUrl) {
          const filename = `ig_${url
            .split("/")
            .pop()
            .replace(/[^a-zA-Z0-9]/g, "_")}_${i + 1}.jpg`;
          localImagePath = await this.downloadImage(post.imageUrl, filename);
        }

        // Chỉ giữ lại các trường cần thiết
        const finalPost = {
          title: post.title,
          imageUrl: post.imageUrl || null,
          articleUrl: post.articleUrl,
          date: parsedDate,
          source: url,
          localImagePath: localImagePath,
        };

        processedPosts.push(finalPost);
      }

      // Sắp xếp theo thời gian mới nhất
      processedPosts.sort((a, b) => new Date(b.date) - new Date(a.date));

      await browser.close();
      return processedPosts.slice(0, this.maxPosts);
    } catch (error) {
      console.error(`Lỗi khi crawl Instagram ${url}:`, error.message);
      return [];
    }
  }

  // Crawl Emonos website
  async scrapeEmonosPage(url) {
    console.log(`Đang crawl Emonos: ${url}`);

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
      });

      const page = await browser.newPage();
      await page.goto(url, { waitUntil: "networkidle2" });
      await this.delay(3000);

      // Scroll để load thêm sản phẩm
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        await this.delay(2000);
      }

      const posts = await page.evaluate((maxPosts) => {
        const productSelectors = [
          ".product-item",
          ".product-card",
          ".product-box",
          ".item-product",
          ".grid-item",
          "div[data-product-id]",
        ];

        let productElements = [];
        for (const selector of productSelectors) {
          productElements = Array.from(document.querySelectorAll(selector));
          if (productElements.length > 0) break;
        }

        const results = [];
        const seenImages = new Set();

        for (let i = 0; i < Math.min(productElements.length, maxPosts); i++) {
          const product = productElements[i];
          const postData = {};

          // Lấy tên sản phẩm
          const titleSelectors = [
            ".product-title",
            ".product-name",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "a[title]",
            ".title",
            ".name",
          ];

          for (const selector of titleSelectors) {
            const titleElement = product.querySelector(selector);
            if (titleElement) {
              const text =
                titleElement.innerText ||
                titleElement.textContent ||
                titleElement.title;
              if (text && text.trim().length > 0) {
                postData.title = text.trim();
                break;
              }
            }
          }

          postData.title = postData.title || `Sản phẩm Emonos ${i + 1}`;

          // Lấy ảnh sản phẩm
          const imgSelectors = [
            ".product-image img",
            ".product-thumb img",
            ".image-main img",
            'img[src*="product"]',
            'img[alt*="product"]',
            "img",
          ];

          for (const selector of imgSelectors) {
            const imgElement = product.querySelector(selector);
            if (imgElement) {
              let imageUrl =
                imgElement.src || imgElement.getAttribute("data-src");
              if (imageUrl && !seenImages.has(imageUrl)) {
                if (!imageUrl.startsWith("http")) {
                  imageUrl = new URL(imageUrl, window.location.origin).href;
                }

                if (
                  !imageUrl.includes("icon") &&
                  !imageUrl.includes("placeholder") &&
                  !imageUrl.includes("loading")
                ) {
                  postData.imageUrl = imageUrl;
                  seenImages.add(imageUrl);
                  break;
                }
              }
            }
          }

          // Lấy link sản phẩm
          const linkElement = product.querySelector("a[href]");
          if (linkElement) {
            let productUrl = linkElement.href;
            if (!productUrl.startsWith("http")) {
              productUrl = new URL(productUrl, window.location.origin).href;
            }
            postData.articleUrl = productUrl;
          } else {
            postData.articleUrl = window.location.href;
          }

          // Cho sản phẩm e-commerce, sử dụng ngày hiện tại
          postData.rawDate = new Date().toISOString();

          results.push(postData);
        }

        return results;
      }, this.maxPosts);

      // Xử lý kết quả
      const processedPosts = [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];

        // Tải ảnh nếu có
        let localImagePath = null;
        if (post.imageUrl) {
          const filename = `emonos_${i + 1}.jpg`;
          localImagePath = await this.downloadImage(post.imageUrl, filename);
        }

        // Chỉ giữ lại các trường cần thiết
        const finalPost = {
          title: post.title,
          imageUrl: post.imageUrl || null,
          articleUrl: post.articleUrl,
          date: post.rawDate,
          source: url,
          localImagePath: localImagePath,
        };

        processedPosts.push(finalPost);
      }

      await browser.close();
      return processedPosts.slice(0, this.maxPosts);
    } catch (error) {
      console.error(`Lỗi khi crawl Emonos ${url}:`, error.message);
      return [];
    }
  }

  // Crawl JIVH website
  async scrapeJivhPage(url) {
    console.log(`Đang crawl JIVH: ${url}`);

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
      });

      const page = await browser.newPage();
      await page.goto(url, { waitUntil: "networkidle2" });
      await this.delay(3000);

      // Scroll để load thêm sản phẩm
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        await this.delay(2000);
      }

      const posts = await page.evaluate((maxPosts) => {
        const productSelectors = [
          ".product-item",
          ".product-card",
          ".product-box",
          ".item-product",
          ".grid-item",
          "div[data-product-id]",
        ];

        let productElements = [];
        for (const selector of productSelectors) {
          productElements = Array.from(document.querySelectorAll(selector));
          if (productElements.length > 0) break;
        }

        const results = [];
        const seenImages = new Set();

        for (let i = 0; i < Math.min(productElements.length, maxPosts); i++) {
          const product = productElements[i];
          const postData = {};

          // Lấy tên sản phẩm
          const titleSelectors = [
            ".product-title",
            ".product-name",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "a[title]",
            ".title",
            ".name",
          ];

          for (const selector of titleSelectors) {
            const titleElement = product.querySelector(selector);
            if (titleElement) {
              const text =
                titleElement.innerText ||
                titleElement.textContent ||
                titleElement.title;
              if (text && text.trim().length > 0) {
                postData.title = text.trim();
                break;
              }
            }
          }

          postData.title = postData.title || `Sản phẩm JIVH ${i + 1}`;

          // Lấy ảnh sản phẩm
          const imgSelectors = [
            ".product-image img",
            ".product-thumb img",
            ".image-main img",
            'img[src*="product"]',
            'img[alt*="product"]',
            "img",
          ];

          for (const selector of imgSelectors) {
            const imgElement = product.querySelector(selector);
            if (imgElement) {
              let imageUrl =
                imgElement.src || imgElement.getAttribute("data-src");
              if (imageUrl && !seenImages.has(imageUrl)) {
                if (!imageUrl.startsWith("http")) {
                  imageUrl = new URL(imageUrl, window.location.origin).href;
                }

                if (
                  !imageUrl.includes("icon") &&
                  !imageUrl.includes("placeholder") &&
                  !imageUrl.includes("loading")
                ) {
                  postData.imageUrl = imageUrl;
                  seenImages.add(imageUrl);
                  break;
                }
              }
            }
          }

          // Lấy link sản phẩm
          const linkElement = product.querySelector("a[href]");
          if (linkElement) {
            let productUrl = linkElement.href;
            if (!productUrl.startsWith("http")) {
              productUrl = new URL(productUrl, window.location.origin).href;
            }
            postData.articleUrl = productUrl;
          } else {
            postData.articleUrl = window.location.href;
          }

          // Cho sản phẩm e-commerce, sử dụng ngày hiện tại
          postData.rawDate = new Date().toISOString();

          results.push(postData);
        }

        return results;
      }, this.maxPosts);

      // Xử lý kết quả
      const processedPosts = [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];

        // Tải ảnh nếu có
        let localImagePath = null;
        if (post.imageUrl) {
          const filename = `jivh_${i + 1}.jpg`;
          localImagePath = await this.downloadImage(post.imageUrl, filename);
        }

        // Chỉ giữ lại các trường cần thiết
        const finalPost = {
          title: post.title,
          imageUrl: post.imageUrl || null,
          articleUrl: post.articleUrl,
          date: post.rawDate,
          source: url,
          localImagePath: localImagePath,
        };

        processedPosts.push(finalPost);
      }

      await browser.close();
      return processedPosts.slice(0, this.maxPosts);
    } catch (error) {
      console.error(`Lỗi khi crawl JIVH ${url}:`, error.message);
      return [];
    }
  }

  // Crawl website tổng quát
  async scrapeGenericWebsite(url) {
    console.log(`Đang crawl website: ${url}`);

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
      });

      const page = await browser.newPage();
      await page.goto(url, { waitUntil: "networkidle2" });
      await this.delay(3000);

      // Scroll để load thêm nội dung
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        await this.delay(2000);
      }

      const posts = await page.evaluate((maxPosts) => {
        const contentSelectors = [
          "article",
          ".post",
          ".product",
          ".item",
          ".card",
          ".content-item",
          ".news-item",
        ];

        let contentElements = [];
        for (const selector of contentSelectors) {
          contentElements = Array.from(document.querySelectorAll(selector));
          if (contentElements.length > 0) break;
        }

        // Nếu không tìm thấy, tìm div có chứa hình ảnh
        if (contentElements.length === 0) {
          const allDivs = document.querySelectorAll("div");
          contentElements = Array.from(allDivs).filter((div) => {
            const img = div.querySelector("img");
            return img && img.src && !img.src.includes("icon");
          });
        }

        const results = [];
        const seenImages = new Set();

        for (let i = 0; i < Math.min(contentElements.length, maxPosts); i++) {
          const element = contentElements[i];
          const postData = {};

          // Lấy tiêu đề
          const titleSelectors = [
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
            ".title",
            ".name",
            ".heading",
            "a[title]",
          ];

          for (const selector of titleSelectors) {
            const titleElement = element.querySelector(selector);
            if (titleElement) {
              const text =
                titleElement.innerText ||
                titleElement.textContent ||
                titleElement.title;
              if (text && text.trim().length > 0) {
                postData.title = text.trim();
                break;
              }
            }
          }

          postData.title = postData.title || `Nội dung ${i + 1}`;

          // Lấy ảnh
          const imgSelectors = [
            'img[src*="content"]',
            'img[src*="image"]',
            'img[src*="photo"]',
            'img:not([src*="icon"]):not([src*="logo"]):not([src*="avatar"])',
            "img",
          ];

          for (const selector of imgSelectors) {
            const imgElement = element.querySelector(selector);
            if (imgElement) {
              let imageUrl =
                imgElement.src || imgElement.getAttribute("data-src");
              if (imageUrl && !seenImages.has(imageUrl)) {
                if (!imageUrl.startsWith("http")) {
                  imageUrl = new URL(imageUrl, window.location.origin).href;
                }

                if (
                  !imageUrl.includes("icon") &&
                  !imageUrl.includes("logo") &&
                  !imageUrl.includes("avatar") &&
                  !imageUrl.includes("placeholder")
                ) {
                  postData.imageUrl = imageUrl;
                  seenImages.add(imageUrl);
                  break;
                }
              }
            }
          }

          // Lấy link
          const linkElement = element.querySelector("a[href]");
          if (linkElement) {
            let itemUrl = linkElement.href;
            if (!itemUrl.startsWith("http")) {
              itemUrl = new URL(itemUrl, window.location.origin).href;
            }
            postData.articleUrl = itemUrl;
          } else {
            postData.articleUrl = window.location.href;
          }

          // Cho website tổng quát, sử dụng ngày hiện tại
          postData.rawDate = new Date().toISOString();

          results.push(postData);
        }

        return results;
      }, this.maxPosts);

      // Xử lý kết quả
      const processedPosts = [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];

        // Tải ảnh nếu có
        let localImagePath = null;
        if (post.imageUrl) {
          const domain = new URL(url).hostname.replace(/\./g, "_");
          const filename = `${domain}_${i + 1}.jpg`;
          localImagePath = await this.downloadImage(post.imageUrl, filename);
        }

        // Chỉ giữ lại các trường cần thiết
        const finalPost = {
          title: post.title,
          imageUrl: post.imageUrl || null,
          articleUrl: post.articleUrl,
          date: post.rawDate,
          source: url,
          localImagePath: localImagePath,
        };

        processedPosts.push(finalPost);
      }

      await browser.close();
      return processedPosts.slice(0, this.maxPosts);
    } catch (error) {
      console.error(`Lỗi khi crawl website ${url}:`, error.message);
      return [];
    }
  }

  // Crawl tất cả URLs
  async scrapeAllUrls(urls) {
    for (const url of urls) {
      try {
        console.log(`\n=== Đang xử lý: ${url} ===`);

        let posts = [];

        if (url.includes("facebook.com")) {
          posts = await this.scrapeFacebookPage(url);
        } else if (url.includes("instagram.com")) {
          posts = await this.scrapeInstagramPage(url);
        } else if (url.includes("emonos.mn")) {
          posts = await this.scrapeEmonosPage(url);
        } else if (url.includes("jivh-hurgelt.mn")) {
          posts = await this.scrapeJivhPage(url);
        } else {
          posts = await this.scrapeGenericWebsite(url);
        }

        // Thêm kết quả vào danh sách chung
        this.results.push(...posts);

        console.log(`✓ Đã thu thập ${posts.length} bài viết từ ${url}`);

        // Hiển thị chi tiết
        posts.forEach((post, index) => {
          console.log(`  ${index + 1}. ${post.title.substring(0, 50)}...`);
          console.log(`     - Ngày: ${post.date}`);
          console.log(`     - Ảnh: ${post.imageUrl ? "Có" : "Không"}`);
          console.log(`     - Link: ${post.articleUrl}`);
        });

        // Nghỉ 2 giây giữa các request
        await this.delay(2000);
      } catch (error) {
        console.error(`❌ Lỗi khi xử lý ${url}:`, error.message);
        continue;
      }
    }

    // Sắp xếp tất cả kết quả theo thời gian mới nhất
    this.results.sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  // Lưu kết quả - chỉ giữ lại format đơn giản
  saveResults(filename = "scraped_data.json") {
    const jsonData = JSON.stringify(this.results, null, 2);
    fs.writeFileSync(filename, jsonData, "utf8");
    console.log(`✓ Kết quả đã được lưu vào ${filename}`);
  }

  // Tạo file ZIP
  async createZipPackage(zipFilename = "scraper_package.zip") {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipFilename);
      const archive = archiver("zip", { zlib: { level: 9 } });

      output.on("close", () => {
        console.log(
          `✓ Package đã được tạo: ${zipFilename} (${archive.pointer()} bytes)`
        );
        resolve();
      });

      archive.on("error", (err) => {
        reject(err);
      });

      archive.pipe(output);

      // Thêm các file
      archive.file(__filename, { name: "scraper.js" });
      if (fs.existsSync("scraped_data.json")) {
        archive.file("scraped_data.json", { name: "scraped_data.json" });
      }
      if (fs.existsSync(this.downloadFolder)) {
        archive.directory(this.downloadFolder, "downloaded_images");
      }

      archive.finalize();
    });
  }
}

// Hàm chính
async function main() {
  const urls = [
    "https://www.facebook.com/mamako.mgl/",
    "https://www.facebook.com/novomgl",
    "https://www.facebook.com/jivhbabymomsuperstore",
    "https://www.facebook.com/pigeonmongolia",
    "https://www.facebook.com/DrBrownsMongolia",
    "https://www.facebook.com/baboomongolia",
    "https://www.facebook.com/Twistshakemongolia",
    "https://www.facebook.com/nuby.monos",
    "https://www.facebook.com/AsiaPharmaDistributionllc",
    "https://www.facebook.com/MunchkinMongolia",
    "https://www.facebook.com/HaakaaMongolia/",
    "https://www.facebook.com/@humana.mongolei/",
    "https://www.facebook.com/tubabyshopping/",
    "https://www.facebook.com/babybiomn",
    "https://www.facebook.com/www.nomin.mn",
    "https://www.facebook.com/babyworldmn/",
    "https://www.instagram.com/jivhkhurgelt/",
    "https://www.instagram.com/tushopping2/",
    "https://www.instagram.com/nominmn.official/",
    "https://www.instagram.com/haakaamongolia/",
    "https://www.instagram.com/baby_world_mongolia/",
    "https://www.instagram.com/mamako.mgl/",
    "https://www.emonos.mn/product/41074",
    "https://www.emonos.mn/category/259",
    "https://emonos.mn/category/258",
    "https://www.emonos.mn/category/243",
    "https://jivh-hurgelt.mn/products?category_id=13252",
    "https://jivh-hurgelt.mn/products?category_id=13253",
    "https://jivh-hurgelt.mn/products?category_id=13254",
    "https://babyworld.mn/",
    "https://nomin.mn/",
    "https://nomin.mn/t/28164",
  ];

  const scraper = new WebScraper();

  console.log("Bắt đầu crawl dữ liệu...");
  console.log(` Tổng cộng ${urls.length} URL cần xử lý`);
  await scraper.scrapeAllUrls(urls);

  scraper.saveResults();
  await scraper.createZipPackage();
}

// Chạy chương trình
if (require.main === module) {
  main().catch(console.error);
}

module.exports = WebScraper;
