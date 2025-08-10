const mongoose = require('mongoose');

// Schema cho ảnh - embedded trong Post
const imageSchema = new mongoose.Schema({
  originalUrl: {
    type: String,
    required: false
  },
  localPath: {
    type: String,
    required: false
  },
  filename: {
    type: String,
    required: false
  },
  fileSize: {
    type: Number,
    required: false
  },
  mimeType: {
    type: String,
    required: false
  },
  width: {
    type: Number,
    required: false
  },
  height: {
    type: Number,
    required: false
  },
  downloadedAt: {
    type: Date,
    default: Date.now
  },
  isValid: {
    type: Boolean,
    default: true
  }
}, { _id: false });

// Schema chính cho Post
const postSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: false,
    trim: true
  },
  articleUrl: {
    type: String,
    required: true
  },
  source: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Source',
    required: true
  },
  platform: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Platform',
    required: true
  },
  publishedAt: {
    type: Date,
    required: true,
    default: Date.now
  },
  crawledAt: {
    type: Date,
    required: true,
    default: Date.now
  },
  // Embedded images array
  images: [imageSchema],
  // Metadata
  metadata: {
    likes: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    },
    comments: {
      type: Number,
      default: 0
    },
    engagement: {
      type: Number,
      default: 0
    }
  },
  // Status tracking
  status: {
    type: String,
    enum: ['active', 'archived', 'deleted', 'error'],
    default: 'active'
  },
  // Hash để tránh duplicate
  contentHash: {
    type: String,
    required: false,
    unique: true,
    sparse: true
  },
  // Tags cho phân loại
  tags: [{
    type: String,
    trim: true
  }],
  // Sentiment analysis (có thể mở rộng sau)
  sentiment: {
    score: {
      type: Number,
      min: -1,
      max: 1,
      default: 0
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0
    }
  }
}, {
  timestamps: true
});

// Indexes cho tối ưu truy vấn
postSchema.index({ crawledAt: -1 }); // Yêu cầu chính
postSchema.index({ title: 'text', content: 'text' }); // Text search
postSchema.index({ publishedAt: -1 });
postSchema.index({ platform: 1, crawledAt: -1 });
postSchema.index({ source: 1, crawledAt: -1 });
postSchema.index({ status: 1, crawledAt: -1 });
postSchema.index({ contentHash: 1 });
postSchema.index({ tags: 1 });

// Compound indexes
postSchema.index({ platform: 1, publishedAt: -1 });
postSchema.index({ source: 1, publishedAt: -1 });
postSchema.index({ status: 1, platform: 1, crawledAt: -1 });

// Virtual để tính số lượng ảnh
postSchema.virtual('imageCount').get(function() {
  return this.images ? this.images.length : 0;
});

// Method để tạo content hash
postSchema.methods.generateContentHash = function() {
  const crypto = require('crypto');
  const content = this.title + this.articleUrl + this.publishedAt.toISOString();
  return crypto.createHash('md5').update(content).digest('hex');
};

// Pre-save middleware
postSchema.pre('save', function(next) {
  if (!this.contentHash) {
    this.contentHash = this.generateContentHash();
  }
  next();
});

// Static method để tìm duplicate
postSchema.statics.findDuplicate = function(title, articleUrl, publishedAt) {
  const crypto = require('crypto');
  const content = title + articleUrl + publishedAt.toISOString();
  const hash = crypto.createHash('md5').update(content).digest('hex');
  return this.findOne({ contentHash: hash });
};

module.exports = mongoose.model('Post', postSchema); 