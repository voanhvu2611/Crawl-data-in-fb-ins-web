const mongoose = require('mongoose');

const sourceSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true,
    unique: true
  },
  platform: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Platform',
    required: true
  },
  name: {
    type: String,
    required: false
  },
  description: {
    type: String,
    required: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastCrawledAt: {
    type: Date,
    default: null
  },
  crawlCount: {
    type: Number,
    default: 0
  },
  successfulCrawls: {
    type: Number,
    default: 0
  },
  failedCrawls: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Indexes cho tối ưu truy vấn
sourceSchema.index({ url: 1 });
sourceSchema.index({ platform: 1 });
sourceSchema.index({ isActive: 1 });
sourceSchema.index({ lastCrawledAt: -1 });
sourceSchema.index({ platform: 1, isActive: 1 });

module.exports = mongoose.model('Source', sourceSchema); 