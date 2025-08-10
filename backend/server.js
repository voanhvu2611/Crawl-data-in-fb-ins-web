const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { connectDB } = require('../config/database');
const { Post, Platform, Source } = require('../models');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static images from downloaded_images folder
app.use('/images', express.static(path.join(__dirname, '../downloaded_images')));

// Utility function to process images with base64 encoding
function processPostImages(post) {
  if (!post.images || post.images.length === 0) {
    return { ...post, images: [] };
  }

  const processedImages = post.images.map(image => {
    if (image.localPath && fs.existsSync(image.localPath)) {
      try {
        const imageBuffer = fs.readFileSync(image.localPath);
        const base64Image = imageBuffer.toString('base64');
        const mimeType = image.mimeType || 'image/jpeg';
        
        return {
          ...image,
          base64: `data:${mimeType};base64,${base64Image}`,
          hasLocalImage: true
        };
      } catch (error) {
        console.error(`Error reading image file: ${image.localPath}`, error);
        return { ...image, hasLocalImage: false };
      }
    }
    return { ...image, hasLocalImage: false };
  });

  return { ...post, images: processedImages };
}

// Utility function to build query filters
function buildPostQuery(queryParams) {
  const query = {};
  
  if (queryParams.status) {
    query.status = queryParams.status;
  }
  
  if (queryParams.search) {
    query.$or = [
      { title: { $regex: queryParams.search, $options: 'i' } },
      { content: { $regex: queryParams.search, $options: 'i' } }
    ];
  }
  
  return query;
}

// Utility function to validate pagination parameters
function validatePaginationParams(page, limit) {
  const parsedPage = Math.max(1, parseInt(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit) || 10));
  
  return { page: parsedPage, limit: parsedLimit };
}

// Connect to MongoDB
connectDB();

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'VIVID API Server is running',
    version: '1.0.0',
    endpoints: {
      posts: '/api/posts',
      postById: '/api/posts/:id',
      platforms: '/api/platforms',
      sources: '/api/sources',
      countries: '/api/countries',
      stats: '/api/stats',
      images: '/api/images'
    }
  });
});

// Test endpoint to list available images
app.get('/api/images', (req, res) => {
  const imagesPath = path.join(__dirname, '../downloaded_images');
  
  try {
    const files = fs.readdirSync(imagesPath);
    const imageFiles = files.filter(file => 
      file.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/i)
    );
    
    res.json({
      success: true,
      data: {
        count: imageFiles.length,
        images: imageFiles.slice(0, 10), // First 10 files
        path: imagesPath
      }
    });
  } catch (error) {
    console.error('Error reading images directory:', error);
    res.status(500).json({
      success: false,
      message: 'Error reading images directory',
      error: error.message
    });
  }
});

// GET /api/countries -> get unique countries from sources
app.get('/api/countries', async (req, res) => {
  try {
    // Get all sources to extract countries from their names/URLs
    const sources = await Source.find({ isActive: true })
      .select('name url')
      .lean();

    const countries = new Set();
    
    // Extract country information from source names and URLs
    sources.forEach(source => {
      const sourceText = (source.name || source.url || '').toLowerCase();
      
      // Define country patterns to match
      const countryPatterns = {
        'Mongolia': ['mongolia', 'mn', 'ulaanbaatar'],
        'Australia': ['australia', 'au', 'sydney', 'melbourne'],
        'Vietnam': ['vietnam', 'vn', 'hanoi', 'saigon', 'hcmc']
      };
      
      // Check each pattern
      Object.entries(countryPatterns).forEach(([country, patterns]) => {
        if (patterns.some(pattern => sourceText.includes(pattern))) {
          countries.add(country);
        }
      });
    });

    // Convert Set to Array and sort
    const countryList = Array.from(countries).sort();

    res.json({
      success: true,
      data: countryList
    });

  } catch (error) {
    console.error('Error fetching countries:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching countries',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// Utility function to build query filters (updated to include country)
function buildPostQuery(queryParams) {
  const query = {};
  
  if (queryParams.status) {
    query.status = queryParams.status;
  }
  
  if (queryParams.search) {
    query.$or = [
      { title: { $regex: queryParams.search, $options: 'i' } },
      { content: { $regex: queryParams.search, $options: 'i' } }
    ];
  }
  
  return query;
}

// Helper function to get sources by country
async function getSourcesByCountry(country) {
  if (!country) return null;
  
  const sources = await Source.find({ isActive: true })
    .select('_id name url')
    .lean();

  const countryPatterns = {
    'Mongolia': ['mongolia', 'mn', 'ulaanbaatar'],
    'Australia': ['australia', 'au', 'sydney', 'melbourne'],
    'Vietnam': ['vietnam', 'vn', 'hanoi', 'saigon', 'hcmc']
  };

  const patterns = countryPatterns[country];
  if (!patterns) return null;

  const matchingSources = sources.filter(source => {
    const sourceText = (source.name || source.url || '').toLowerCase();
    return patterns.some(pattern => sourceText.includes(pattern));
  });

  return matchingSources.map(source => source._id);
}

// GET /api/posts -> list posts with pagination and filters (updated)
app.get('/api/posts', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      sort = 'crawledAt',
      order = 'desc',
      status = 'active',
      platform,
      country,
      search
    } = req.query;

    // Validate pagination parameters
    const { page: validPage, limit: validLimit } = validatePaginationParams(page, limit);

    // Build query object
    const query = buildPostQuery({ status, search });
    
    // Add platform filter if provided
    if (platform) {
      const platformDoc = await Platform.findOne({ name: platform });
      if (platformDoc) {
        query.platform = platformDoc._id;
      }
    }

         // Add country filter if provided
     if (country) {
       const sourceIds = await getSourcesByCountry(country);
       if (sourceIds && sourceIds.length > 0) {
         query.source = { $in: sourceIds };
       } else {
         // If no sources found for this country, return empty result
         return res.json({
           success: true,
           data: {
             posts: [],
             pagination: {
               page: validPage,
               limit: validLimit,
               total: 0,
               pages: 0
             }
           }
         });
       }
     }
    if (country) {
      const sourceIds = await getSourcesByCountry(country);
      if (sourceIds && sourceIds.length > 0) {
        query.source = { $in: sourceIds };
      } else {
        // If no sources found for this country, return empty result
        return res.json({
          success: true,
          data: {
            posts: [],
            pagination: {
              page: validPage,
              limit: validLimit,
              total: 0,
              pages: 0
            }
          }
        });
      }
    }

    // Build sort object
    const sortOrder = order === 'desc' ? -1 : 1;
    const sortObj = { [sort]: sortOrder };

    // Calculate pagination
    const skip = (validPage - 1) * validLimit;

    // Execute query with optimized select
    const posts = await Post.find(query)
      .populate('platform', 'name description baseUrl')
      .populate('source', 'name url')
      .sort(sortObj)
      .skip(skip)
      .limit(validLimit)
      .select('-contentHash -metadata -sentiment')
      .lean(); // Use lean() for better performance

    // Process images for API response
    const postsWithImages = posts.map(post => processPostImages(post));

    // Count total documents for pagination
    const total = await Post.countDocuments(query);

    res.json({
      success: true,
      data: {
        posts: postsWithImages,
        pagination: {
          page: validPage,
          limit: validLimit,
          total,
          pages: Math.ceil(total / validLimit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching posts',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// GET /api/posts/:id -> get post details
app.get('/api/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ObjectId format
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID format'
      });
    }

    const post = await Post.findById(id)
      .populate('platform', 'name description baseUrl')
      .populate('source', 'name url description')
      .select('-contentHash -metadata -sentiment')
      .lean();

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    // Process images for API response
    const postWithImages = processPostImages(post);

    res.json({
      success: true,
      data: postWithImages
    });

  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching post details',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// GET /api/platforms -> list platforms
app.get('/api/platforms', async (req, res) => {
  try {
    const platforms = await Platform.find({ isActive: true })
      .select('name description baseUrl')
      .lean();

    res.json({
      success: true,
      data: platforms
    });

  } catch (error) {
    console.error('Error fetching platforms:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching platforms',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// GET /api/sources -> list sources
app.get('/api/sources', async (req, res) => {
  try {
    const { platform } = req.query;
    const query = { isActive: true };
    
    if (platform) {
      const platformDoc = await Platform.findOne({ name: platform });
      if (platformDoc) {
        query.platform = platformDoc._id;
      }
    }

    const sources = await Source.find(query)
      .populate('platform', 'name description')
      .select('name url description lastCrawledAt crawlCount')
      .lean();

    res.json({
      success: true,
      data: sources
    });

  } catch (error) {
    console.error('Error fetching sources:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sources',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// GET /api/stats -> get overview statistics
app.get('/api/stats', async (req, res) => {
  try {
    const [
      totalPosts,
      activePosts,
      totalPlatforms,
      totalSources,
      recentPosts
    ] = await Promise.all([
      Post.countDocuments(),
      Post.countDocuments({ status: 'active' }),
      Platform.countDocuments({ isActive: true }),
      Source.countDocuments({ isActive: true }),
      Post.countDocuments({ 
        crawledAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      })
    ]);

    // Platform statistics
    const platformStats = await Post.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$platform', count: { $sum: 1 } } },
      { $lookup: {
        from: 'platforms',
        localField: '_id',
        foreignField: '_id',
        as: 'platform'
      }},
      { $unwind: '$platform' },
      { $project: {
        platformName: '$platform.name',
        count: 1
      }}
    ]);

    res.json({
      success: true,
      data: {
        overview: {
          totalPosts,
          activePosts,
          totalPlatforms,
          totalSources,
          recentPosts
        },
        platformStats
      }
    });

  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// GET /api/countries -> get unique countries from sources
app.get('/api/countries', async (req, res) => {
  try {
    // Get all sources to extract countries from their names/URLs
    const sources = await Source.find({ isActive: true })
      .select('name url')
      .lean();

    const countries = new Set();
    
    // Extract country information from source names and URLs
    sources.forEach(source => {
      const sourceText = (source.name || source.url || '').toLowerCase();
      
      // Define country patterns to match
      const countryPatterns = {
        'Mongolia': ['mongolia', 'mn', 'ulaanbaatar'],
        'Australia': ['australia', 'au', 'sydney', 'melbourne'],
        'Vietnam': ['vietnam', 'vn', 'hanoi', 'saigon', 'hcmc']
      };
      
      // Check each pattern
      Object.entries(countryPatterns).forEach(([country, patterns]) => {
        if (patterns.some(pattern => sourceText.includes(pattern))) {
          countries.add(country);
        }
      });
    });

    // Convert Set to Array and sort
    const countryList = Array.from(countries).sort();

    res.json({
      success: true,
      data: countryList
    });

  } catch (error) {
    console.error('Error fetching countries:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching countries',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`VIVID API Server is running on port ${PORT}`);
  console.log(`API Documentation: http://localhost:${PORT}/`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app; 