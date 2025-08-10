const axios = require('axios');

const API_BASE_URL = 'http://localhost:3000';

// Test functions
async function testAPI() {
  try {
    // 1. Test root endpoint
    console.log('1. Testing root endpoint (GET /)');
    const rootResponse = await axios.get(`${API_BASE_URL}/`);
    console.log('Root endpoint working');
    console.log('Response:', rootResponse.data);
    console.log('---\n');

    // 2. Test posts list
    console.log('2. Testing posts list (GET /api/posts)');
    const postsResponse = await axios.get(`${API_BASE_URL}/api/posts?limit=5`);
    console.log('Posts list working');
    console.log(`Found ${postsResponse.data.data.posts.length} posts`);
    console.log('Pagination:', postsResponse.data.data.pagination);
    console.log('---\n');

    // 3. Test post detail (if posts exist)
    if (postsResponse.data.data.posts.length > 0) {
      const firstPostId = postsResponse.data.data.posts[0]._id;
      console.log(`3. Testing post detail (GET /api/posts/${firstPostId})`);
      const postResponse = await axios.get(`${API_BASE_URL}/api/posts/${firstPostId}`);
      console.log('Post detail working');
      console.log('Post title:', postResponse.data.data.title);
      console.log('Platform:', postResponse.data.data.platform.name);
      console.log('---\n');
    }

    // 4. Test platforms
    console.log('4. Testing platforms (GET /api/platforms)');
    const platformsResponse = await axios.get(`${API_BASE_URL}/api/platforms`);
    console.log('Platforms working');
    console.log(`Found ${platformsResponse.data.data.length} platforms`);
    console.log('Platforms:', platformsResponse.data.data.map(p => p.name));
    console.log('---\n');

    // 5. Test sources
    console.log('5. Testing sources (GET /api/sources)');
    const sourcesResponse = await axios.get(`${API_BASE_URL}/api/sources`);
    console.log('Sources working');
    console.log(`Found ${sourcesResponse.data.data.length} sources`);
    console.log('---\n');

    // 6. Test stats
    console.log('6. Testing stats (GET /api/stats)');
    const statsResponse = await axios.get(`${API_BASE_URL}/api/stats`);
    console.log('Stats working');
    console.log('Overview:', statsResponse.data.data.overview);
    console.log('Platform stats:', statsResponse.data.data.platformStats);
    console.log('---\n');

    // 7. Test search
    console.log('7. Testing search (GET /api/posts?search=baby)');
    const searchResponse = await axios.get(`${API_BASE_URL}/api/posts?search=baby&limit=3`);
    console.log('Search working');
    console.log(`Found ${searchResponse.data.data.posts.length} posts matching "baby"`);
    console.log('---\n');

    // 8. Test platform filter
    if (platformsResponse.data.data.length > 0) {
      const firstPlatform = platformsResponse.data.data[0].name;
      console.log(`8. Testing platform filter (GET /api/posts?platform=${firstPlatform})`);
      const filteredResponse = await axios.get(`${API_BASE_URL}/api/posts?platform=${firstPlatform}&limit=3`);
      console.log('Platform filter working');
      console.log(`Found ${filteredResponse.data.data.posts.length} posts from ${firstPlatform}`);
      console.log('---\n');
    }

    console.log('All tests passed successfully!');

  } catch (error) {
    console.error('Test failed:', error.message);
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    } else if (error.request) {
      console.error('No response received. Is the server running?');
      console.error('Make sure to start the server with: npm start');
    }
  }
}

// Test error handling
async function testErrorHandling() {
  console.log('\n🔍 Testing Error Handling...\n');

  try {
    // Test invalid post ID
    console.log('1. Testing invalid post ID');
    try {
      await axios.get(`${API_BASE_URL}/api/posts/invalid-id`);
    } catch (error) {
      console.log('✅ Invalid ID handling:', error.response.data.message);
    }

    // Test non-existent post ID
    console.log('2. Testing non-existent post ID');
    try {
      await axios.get(`${API_BASE_URL}/api/posts/507f1f77bcf86cd799439011`);
    } catch (error) {
      console.log('✅ Non-existent ID handling:', error.response.data.message);
    }

    // Test invalid endpoint
    console.log('3. Testing invalid endpoint');
    try {
      await axios.get(`${API_BASE_URL}/api/invalid-endpoint`);
    } catch (error) {
      console.log('✅ Invalid endpoint handling:', error.response.data.message);
    }

  } catch (error) {
    console.error('❌ Error handling test failed:', error.message);
  }
}

// Run tests
async function runAllTests() {
  console.log('='.repeat(50));
  console.log('API SERVER TEST SUITE');
  console.log('='.repeat(50));

  await testAPI();
  await testErrorHandling();

  console.log('\n='.repeat(50));
  console.log('TEST COMPLETE');
  console.log('='.repeat(50));
}

// Command line interface
if (require.main === module) {
  console.log('Starting API tests...');
  console.log('Make sure the server is running on http://localhost:3000\n');
  
  runAllTests().catch(console.error);
}

module.exports = { testAPI, testErrorHandling, runAllTests }; 