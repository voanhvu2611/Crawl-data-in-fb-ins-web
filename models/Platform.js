const mongoose = require('mongoose');

const platformSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    enum: ['Facebook', 'Instagram', 'JIVH', 'Emonos', 'Generic']
  },
  description: {
    type: String,
    required: false
  },
  baseUrl: {
    type: String,
    required: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  crawlSettings: {
    maxPosts: {
      type: Number,
      default: 5
    },
    delayBetweenRequests: {
      type: Number,
      default: 2000
    }
  }
}, {
  timestamps: true
});

// Index cho tìm kiếm nhanh
platformSchema.index({ name: 1 });
platformSchema.index({ isActive: 1 });

module.exports = mongoose.model('Platform', platformSchema); 