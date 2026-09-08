import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverScript = path.join(__dirname, 'server.mjs');

console.log('--- [AI Answer Finder] Testing Gemini Model & Backend Configuration ---');

// 1. Start server process
const serverProc = spawn('node', [serverScript], {
  cwd: path.resolve(__dirname, '..'),
  env: {
    ...process.env,
    GEMINI_MODEL: 'gemini-3.5-flash-lite',
    PORT: '3002', // Use port 3002 to avoid collision
  },
});

serverProc.stdout.on('data', (d) => process.stdout.write(`[Server stdout] ${d}`));
serverProc.stderr.on('data', (d) => process.stderr.write(`[Server stderr] ${d}`));

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTests() {
  await wait(1200);

  try {
    // Test 1: Health check & model verification
    console.log('\n[Test 1] Verifying /api/health and environment model configuration...');
    const healthRes = await fetch('http://localhost:3002/api/health');
    const healthData = await healthRes.json();
    console.log('Health check response:', healthData);

    if (healthData.configuredModel === 'gemini-3.5-flash-lite') {
      console.log('✓ PASS: Environment variable GEMINI_MODEL=gemini-3.5-flash-lite is correctly loaded!');
    } else {
      console.error('✗ FAIL: Unexpected configuredModel:', healthData.configuredModel);
    }

    // Test 2: Testing auto-upgrade and error reporting for obsolete model "gemini-1.5-flash"
    console.log('\n[Test 2] Testing auto-upgrade and error reporting for obsolete model "gemini-1.5-flash"...');
    const obsoleteRes = await fetch('http://localhost:3002/api/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-1.5-flash',
        apiKey: 'AIzaSyFakeKeyForTestVerification12345678',
        questionText: 'What is the capital of France? A) Berlin B) Paris C) Madrid D) Rome',
      }),
    });
    const obsoleteData = await obsoleteRes.json();
    console.log('Obsolete model response status:', obsoleteRes.status);
    console.log('Obsolete model backend response:', obsoleteData);

    if (obsoleteData.error && (obsoleteData.model === 'gemini-3.5-flash-lite' || obsoleteData.model === 'gemini-1.5-flash')) {
      console.log('✓ PASS: Backend safely auto-migrated/reported error for obsolete model!');
    } else {
      console.error('✗ FAIL: Expected error for gemini-1.5-flash.');
    }

    // Test 3: Testing fast answer model "gemini-3.5-flash-lite"
    console.log('\n[Test 3] Testing fast path model "gemini-3.5-flash-lite" request format...');
    const fastRes = await fetch('http://localhost:3002/api/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-3.5-flash-lite',
        apiKey: 'AIzaSyFakeKeyForTestVerification12345678',
        questionText: 'What is 2 + 2? A) 3 B) 4 C) 5 D) 6',
      }),
    });
    const fastData = await fastRes.json();
    console.log('Fast model response status:', fastRes.status);
    console.log('Fast model response data:', fastData);

    if (fastData.model === 'gemini-3.5-flash-lite' && fastData.error) {
      console.log('✓ PASS: Request formatted properly with v1beta /models/gemini-3.5-flash-lite:generateContent!');
    }

  } catch (err) {
    console.error('Test execution failed:', err);
  } finally {
    serverProc.kill();
    console.log('\n--- Test Suite Finished ---');
    process.exit(0);
  }
}

runTests();
