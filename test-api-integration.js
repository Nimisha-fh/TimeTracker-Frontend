const axios = require('axios');

// Configuration
const BASE_URL = 'http://192.168.178.157:5001';
const TEST_USER = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'TestPassword123!'
};

// Test results storage
const testResults = {
  successful: [],
  failed: [],
  issues: []
};

// Helper function to log test details
function logTest(testName, request, response, error = null) {
  const testResult = {
    name: testName,
    timestamp: new Date().toISOString(),
    request: {
      url: request.url,
      method: request.method,
      headers: request.headers,
      data: request.data
    },
    response: response ? {
      status: response.status,
      statusText: response.statusText,
      data: response.data,
      headers: response.headers
    } : null,
    error: error ? {
      message: error.message,
      code: error.code,
      response: error.response?.data,
      status: error.response?.status
    } : null
  };

  if (error) {
    testResults.failed.push(testResult);
  } else {
    testResults.successful.push(testResult);
  }

  return testResult;
}

// Helper function to validate response schema
function validateSchema(response, expectedSchema) {
  // Basic validation - in a real scenario, you'd use a JSON schema validator
  if (!response.data) {
    return { valid: false, reason: 'No response data' };
  }
  
  if (typeof response.data.success !== 'boolean') {
    return { valid: false, reason: 'Missing or invalid success field' };
  }
  
  return { valid: true, reason: 'Schema appears valid' };
}

// Test Authentication APIs
async function testAuthAPIs() {
  console.log('\n🔐 Testing Authentication APIs...');
  
  // Test 1: Register
  try {
    console.log('Testing POST /auth/register...');
    const registerResponse = await axios.post(`${BASE_URL}/auth/register`, {
      username: TEST_USER.username,
      email: TEST_USER.email,
      password: TEST_USER.password
    });
    
    const result = logTest('POST /auth/register', {
      url: `${BASE_URL}/auth/register`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { username: TEST_USER.username, email: TEST_USER.email, password: '***' }
    }, registerResponse);
    
    const validation = validateSchema(registerResponse, 'auth_register_schema');
    if (validation.valid) {
      console.log('✅ POST /auth/register - SUCCESS');
    } else {
      console.log(`❌ POST /auth/register - SCHEMA MISMATCH: ${validation.reason}`);
      testResults.issues.push({ endpoint: 'POST /auth/register', issue: validation.reason });
    }
    
  } catch (error) {
    const result = logTest('POST /auth/register', {
      url: `${BASE_URL}/auth/register`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { username: TEST_USER.username, email: TEST_USER.email, password: '***' }
    }, null, error);
    
    if (error.response?.status === 404) {
      console.log('❌ POST /auth/register - ENDPOINT NOT FOUND (404)');
    } else if (error.response?.status === 400) {
      console.log('❌ POST /auth/register - BAD REQUEST (400)');
    } else if (error.response?.status === 401) {
      console.log('❌ POST /auth/register - UNAUTHORIZED (401)');
    } else {
      console.log(`❌ POST /auth/register - ERROR: ${error.message}`);
    }
  }

  // Test 2: Login
  try {
    console.log('Testing POST /auth/login...');
    const loginResponse = await axios.post(`${BASE_URL}/auth/login`, {
      username: TEST_USER.username,
      password: TEST_USER.password
    });
    
    const result = logTest('POST /auth/login', {
      url: `${BASE_URL}/auth/login`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { username: TEST_USER.username, password: '***' }
    }, loginResponse);
    
    const validation = validateSchema(loginResponse, 'auth_login_schema');
    if (validation.valid) {
      console.log('✅ POST /auth/login - SUCCESS');
      // Store tokens for subsequent tests
      global.accessToken = loginResponse.data.data?.access_token;
      global.refreshToken = loginResponse.data.data?.refresh_token;
    } else {
      console.log(`❌ POST /auth/login - SCHEMA MISMATCH: ${validation.reason}`);
      testResults.issues.push({ endpoint: 'POST /auth/login', issue: validation.reason });
    }
    
  } catch (error) {
    const result = logTest('POST /auth/login', {
      url: `${BASE_URL}/auth/login`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { username: TEST_USER.username, password: '***' }
    }, null, error);
    
    if (error.response?.status === 404) {
      console.log('❌ POST /auth/login - ENDPOINT NOT FOUND (404)');
    } else if (error.response?.status === 400) {
      console.log('❌ POST /auth/login - BAD REQUEST (400)');
    } else if (error.response?.status === 401) {
      console.log('❌ POST /auth/login - UNAUTHORIZED (401)');
    } else {
      console.log(`❌ POST /auth/login - ERROR: ${error.message}`);
    }
  }

  // Test 3: Get Profile (requires authentication)
  if (global.accessToken) {
    try {
      console.log('Testing GET /auth/profile...');
      const profileResponse = await axios.get(`${BASE_URL}/auth/profile`, {
        headers: {
          'Authorization': `Bearer ${global.accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      const result = logTest('GET /auth/profile', {
        url: `${BASE_URL}/auth/profile`,
        method: 'GET',
        headers: { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' },
        data: null
      }, profileResponse);
      
      const validation = validateSchema(profileResponse, 'auth_profile_schema');
      if (validation.valid) {
        console.log('✅ GET /auth/profile - SUCCESS');
      } else {
        console.log(`❌ GET /auth/profile - SCHEMA MISMATCH: ${validation.reason}`);
        testResults.issues.push({ endpoint: 'GET /auth/profile', issue: validation.reason });
      }
      
    } catch (error) {
      const result = logTest('GET /auth/profile', {
        url: `${BASE_URL}/auth/profile`,
        method: 'GET',
        headers: { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' },
        data: null
      }, null, error);
      
      if (error.response?.status === 404) {
        console.log('❌ GET /auth/profile - ENDPOINT NOT FOUND (404)');
      } else if (error.response?.status === 401) {
        console.log('❌ GET /auth/profile - UNAUTHORIZED (401)');
      } else {
        console.log(`❌ GET /auth/profile - ERROR: ${error.message}`);
      }
    }
  }
}

// Test Workday APIs
async function testWorkdayAPIs() {
  console.log('\n🏢 Testing Workday APIs...');
  
  // Test 1: Get Current Workday
  try {
    console.log('Testing GET /workday/current...');
    const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
    const currentWorkdayResponse = await axios.get(`${BASE_URL}/workday/current`, { headers });
    
    const result = logTest('GET /workday/current', {
      url: `${BASE_URL}/workday/current`,
      method: 'GET',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
      data: null
    }, currentWorkdayResponse);
    
    const validation = validateSchema(currentWorkdayResponse, 'workday_current_schema');
    if (validation.valid) {
      console.log('✅ GET /workday/current - SUCCESS');
    } else {
      console.log(`❌ GET /workday/current - SCHEMA MISMATCH: ${validation.reason}`);
      testResults.issues.push({ endpoint: 'GET /workday/current', issue: validation.reason });
    }
    
  } catch (error) {
    const result = logTest('GET /workday/current', {
      url: `${BASE_URL}/workday/current`,
      method: 'GET',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
      data: null
    }, null, error);
    
    if (error.response?.status === 404) {
      console.log('❌ GET /workday/current - ENDPOINT NOT FOUND (404)');
    } else if (error.response?.status === 401) {
      console.log('❌ GET /workday/current - UNAUTHORIZED (401)');
    } else {
      console.log(`❌ GET /workday/current - ERROR: ${error.message}`);
    }
  }

  // Test 2: Start Workday
  try {
    console.log('Testing POST /workday/start...');
    const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
    const startWorkdayResponse = await axios.post(`${BASE_URL}/workday/start`, {
      start_time: new Date().toISOString()
    }, { headers });
    
    const result = logTest('POST /workday/start', {
      url: `${BASE_URL}/workday/start`,
      method: 'POST',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
      data: { start_time: new Date().toISOString() }
    }, startWorkdayResponse);
    
    const validation = validateSchema(startWorkdayResponse, 'workday_start_schema');
    if (validation.valid) {
      console.log('✅ POST /workday/start - SUCCESS');
      // Store workday ID for subsequent tests
      global.workdayId = startWorkdayResponse.data.data?.workday?.id;
    } else {
      console.log(`❌ POST /workday/start - SCHEMA MISMATCH: ${validation.reason}`);
      testResults.issues.push({ endpoint: 'POST /workday/start', issue: validation.reason });
    }
    
  } catch (error) {
    const result = logTest('POST /workday/start', {
      url: `${BASE_URL}/workday/start`,
      method: 'POST',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
      data: { start_time: new Date().toISOString() }
    }, null, error);
    
    if (error.response?.status === 404) {
      console.log('❌ POST /workday/start - ENDPOINT NOT FOUND (404)');
    } else if (error.response?.status === 400) {
      console.log('❌ POST /workday/start - BAD REQUEST (400)');
    } else if (error.response?.status === 401) {
      console.log('❌ POST /workday/start - UNAUTHORIZED (401)');
    } else {
      console.log(`❌ POST /workday/start - ERROR: ${error.message}`);
    }
  }

  // Test 3: Get Workday by ID
  if (global.workdayId) {
    try {
      console.log(`Testing GET /workday/${global.workdayId}...`);
      const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
      const workdayResponse = await axios.get(`${BASE_URL}/workday/${global.workdayId}`, { headers });
      
      const result = logTest(`GET /workday/${global.workdayId}`, {
        url: `${BASE_URL}/workday/${global.workdayId}`,
        method: 'GET',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
        data: null
      }, workdayResponse);
      
      const validation = validateSchema(workdayResponse, 'workday_get_schema');
      if (validation.valid) {
        console.log(`✅ GET /workday/${global.workdayId} - SUCCESS`);
      } else {
        console.log(`❌ GET /workday/${global.workdayId} - SCHEMA MISMATCH: ${validation.reason}`);
        testResults.issues.push({ endpoint: `GET /workday/${global.workdayId}`, issue: validation.reason });
      }
      
    } catch (error) {
      const result = logTest(`GET /workday/${global.workdayId}`, {
        url: `${BASE_URL}/workday/${global.workdayId}`,
        method: 'GET',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
        data: null
      }, null, error);
      
      if (error.response?.status === 404) {
        console.log(`❌ GET /workday/${global.workdayId} - ENDPOINT NOT FOUND (404)`);
      } else if (error.response?.status === 401) {
        console.log(`❌ GET /workday/${global.workdayId} - UNAUTHORIZED (401)`);
      } else {
        console.log(`❌ GET /workday/${global.workdayId} - ERROR: ${error.message}`);
      }
    }
  }

  // Test 4: Get Workday Logs
  if (global.workdayId) {
    try {
      console.log(`Testing GET /workday/${global.workdayId}/logs...`);
      const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
      const workdayLogsResponse = await axios.get(`${BASE_URL}/workday/${global.workdayId}/logs`, { headers });
      
      const result = logTest(`GET /workday/${global.workdayId}/logs`, {
        url: `${BASE_URL}/workday/${global.workdayId}/logs`,
        method: 'GET',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
        data: null
      }, workdayLogsResponse);
      
      const validation = validateSchema(workdayLogsResponse, 'workday_logs_schema');
      if (validation.valid) {
        console.log(`✅ GET /workday/${global.workdayId}/logs - SUCCESS`);
      } else {
        console.log(`❌ GET /workday/${global.workdayId}/logs - SCHEMA MISMATCH: ${validation.reason}`);
        testResults.issues.push({ endpoint: `GET /workday/${global.workdayId}/logs`, issue: validation.reason });
      }
      
    } catch (error) {
      const result = logTest(`GET /workday/${global.workdayId}/logs`, {
        url: `${BASE_URL}/workday/${global.workdayId}/logs`,
        method: 'GET',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
        data: null
      }, null, error);
      
      if (error.response?.status === 404) {
        console.log(`❌ GET /workday/${global.workdayId}/logs - ENDPOINT NOT FOUND (404)`);
      } else if (error.response?.status === 401) {
        console.log(`❌ GET /workday/${global.workdayId}/logs - UNAUTHORIZED (401)`);
      } else {
        console.log(`❌ GET /workday/${global.workdayId}/logs - ERROR: ${error.message}`);
      }
    }
  }
}

// Test Activities APIs
async function testActivitiesAPIs() {
  console.log('\n🎯 Testing Activities APIs...');
  
  // Test 1: Start Activity
  if (global.workdayId) {
    try {
      console.log('Testing POST /activities/start...');
      const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
      const startActivityResponse = await axios.post(`${BASE_URL}/activities/start`, {
        workday_id: global.workdayId,
        activity_type: 'walking',
        start_time: new Date().toISOString()
      }, { headers });
      
      const result = logTest('POST /activities/start', {
        url: `${BASE_URL}/activities/start`,
        method: 'POST',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        data: { workday_id: global.workdayId, activity_type: 'walking', start_time: new Date().toISOString() }
      }, startActivityResponse);
      
      const validation = validateSchema(startActivityResponse, 'activities_start_schema');
      if (validation.valid) {
        console.log('✅ POST /activities/start - SUCCESS');
        // Store activity ID for subsequent tests
        global.activityId = startActivityResponse.data.data?.activity?.id;
      } else {
        console.log(`❌ POST /activities/start - SCHEMA MISMATCH: ${validation.reason}`);
        testResults.issues.push({ endpoint: 'POST /activities/start', issue: validation.reason });
      }
      
    } catch (error) {
      const result = logTest('POST /activities/start', {
        url: `${BASE_URL}/activities/start`,
        method: 'POST',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        data: { workday_id: global.workdayId, activity_type: 'walking', start_time: new Date().toISOString() }
      }, null, error);
      
      if (error.response?.status === 404) {
        console.log('❌ POST /activities/start - ENDPOINT NOT FOUND (404)');
      } else if (error.response?.status === 400) {
        console.log('❌ POST /activities/start - BAD REQUEST (400)');
      } else if (error.response?.status === 401) {
        console.log('❌ POST /activities/start - UNAUTHORIZED (401)');
      } else {
        console.log(`❌ POST /activities/start - ERROR: ${error.message}`);
      }
    }
  }

  // Test 2: End Activity
  if (global.activityId) {
    try {
      console.log('Testing POST /activities/end...');
      const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
      const endActivityResponse = await axios.post(`${BASE_URL}/activities/end`, {
        end_time: new Date().toISOString(),
        reason: 'Test completion'
      }, { headers });
      
      const result = logTest('POST /activities/end', {
        url: `${BASE_URL}/activities/end`,
        method: 'POST',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        data: { end_time: new Date().toISOString(), reason: 'Test completion' }
      }, endActivityResponse);
      
      const validation = validateSchema(endActivityResponse, 'activities_end_schema');
      if (validation.valid) {
        console.log('✅ POST /activities/end - SUCCESS');
      } else {
        console.log(`❌ POST /activities/end - SCHEMA MISMATCH: ${validation.reason}`);
        testResults.issues.push({ endpoint: 'POST /activities/end', issue: validation.reason });
      }
      
    } catch (error) {
      const result = logTest('POST /activities/end', {
        url: `${BASE_URL}/activities/end`,
        method: 'POST',
        headers: global.accessToken ? { 'Authorization': 'Bearer ***', 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
        data: { end_time: new Date().toISOString(), reason: 'Test completion' }
      }, null, error);
      
      if (error.response?.status === 404) {
        console.log('❌ POST /activities/end - ENDPOINT NOT FOUND (404)');
      } else if (error.response?.status === 400) {
        console.log('❌ POST /activities/end - BAD REQUEST (400)');
      } else if (error.response?.status === 401) {
        console.log('❌ POST /activities/end - UNAUTHORIZED (401)');
      } else {
        console.log(`❌ POST /activities/end - ERROR: ${error.message}`);
      }
    }
  }
}

// Test Activity Logs APIs
async function testActivityLogsAPIs() {
  console.log('\n📍 Testing Activity Logs APIs...');
  
  // Test 1: Get Active Activities
  try {
    console.log('Testing GET /activity-logs/active...');
    const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
    const activeActivitiesResponse = await axios.get(`${BASE_URL}/activity-logs/active`, { headers });
    
    const result = logTest('GET /activity-logs/active', {
      url: `${BASE_URL}/activity-logs/active`,
      method: 'GET',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
      data: null
    }, activeActivitiesResponse);
    
    const validation = validateSchema(activeActivitiesResponse, 'activity_logs_active_schema');
    if (validation.valid) {
      console.log('✅ GET /activity-logs/active - SUCCESS');
    } else {
      console.log(`❌ GET /activity-logs/active - SCHEMA MISMATCH: ${validation.reason}`);
      testResults.issues.push({ endpoint: 'GET /activity-logs/active', issue: validation.reason });
    }
    
  } catch (error) {
    const result = logTest('GET /activity-logs/active', {
      url: `${BASE_URL}/activity-logs/active`,
      method: 'GET',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
      data: null
    }, null, error);
    
    if (error.response?.status === 404) {
      console.log('❌ GET /activity-logs/active - ENDPOINT NOT FOUND (404)');
    } else if (error.response?.status === 401) {
      console.log('❌ GET /activity-logs/active - UNAUTHORIZED (401)');
    } else {
      console.log(`❌ GET /activity-logs/active - ERROR: ${error.message}`);
    }
  }

  // Test 2: Get Today's Activities
  try {
    console.log('Testing GET /activity-logs/today...');
    const headers = global.accessToken ? { 'Authorization': `Bearer ${global.accessToken}` } : {};
    const todayActivitiesResponse = await axios.get(`${BASE_URL}/activity-logs/today`, { headers });
    
    const result = logTest('GET /activity-logs/today', {
      url: `${BASE_URL}/activity-logs/today`,
      method: 'GET',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
      data: null
    }, todayActivitiesResponse);
    
    const validation = validateSchema(todayActivitiesResponse, 'activity_logs_today_schema');
    if (validation.valid) {
      console.log('✅ GET /activity-logs/today - SUCCESS');
    } else {
      console.log(`❌ GET /activity-logs/today - SCHEMA MISMATCH: ${validation.reason}`);
      testResults.issues.push({ endpoint: 'GET /activity-logs/today', issue: validation.reason });
    }
    
  } catch (error) {
    const result = logTest('GET /activity-logs/today', {
      url: `${BASE_URL}/activity-logs/today`,
      method: 'GET',
      headers: global.accessToken ? { 'Authorization': 'Bearer ***' } : {},
      data: null
    }, null, error);
    
    if (error.response?.status === 404) {
      console.log('❌ GET /activity-logs/today - ENDPOINT NOT FOUND (404)');
    } else if (error.response?.status === 401) {
      console.log('❌ GET /activity-logs/today - UNAUTHORIZED (401)');
    } else {
      console.log(`❌ GET /activity-logs/today - ERROR: ${error.message}`);
    }
  }
}

// Main test execution
async function runAllTests() {
  console.log('🚀 Starting API Integration Tests...');
  console.log(`📡 Backend URL: ${BASE_URL}`);
  console.log(`⏰ Test started at: ${new Date().toISOString()}`);
  
  try {
    await testAuthAPIs();
    await testWorkdayAPIs();
    await testActivitiesAPIs();
    await testActivityLogsAPIs();
    
    // Generate summary
    console.log('\n📊 Test Results Summary:');
    console.log(`✅ Successful API calls: ${testResults.successful.length}`);
    console.log(`❌ Failed API calls: ${testResults.failed.length}`);
    console.log(`🔧 Issues found: ${testResults.issues.length}`);
    
    // Save detailed results to file
    const fs = require('fs');
    const reportData = {
      timestamp: new Date().toISOString(),
      backendUrl: BASE_URL,
      summary: {
        successful: testResults.successful.length,
        failed: testResults.failed.length,
        issues: testResults.issues.length
      },
      successful: testResults.successful,
      failed: testResults.failed,
      issues: testResults.issues
    };
    
    fs.writeFileSync('api-test-results.json', JSON.stringify(reportData, null, 2));
    console.log('\n📄 Detailed results saved to: api-test-results.json');
    
  } catch (error) {
    console.error('❌ Test execution failed:', error.message);
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  runAllTests,
  testResults
};


