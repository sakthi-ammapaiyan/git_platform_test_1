// Verification test for vanilla JS session / auth logic
const fs = require('fs');

console.log("==================================================");
console.log("  TESTING VANILLA JS & HTML AUTHENTICATION FLOWS  ");
console.log("==================================================");

// 1. Check register.html does not contain OTP elements
const regHtml = fs.readFileSync('./pages/register.html', 'utf8');
const regOtpMatches = regHtml.match(/reg-otp-modal|inline-otp-box|Send OTP|Verify OTP/gi);
console.log("1. Checking pages/register.html for OTP elements:");
if (regOtpMatches) {
  console.error("FAIL: Found OTP matches in pages/register.html:", regOtpMatches);
  process.exit(1);
} else {
  console.log("✓ Zero OTP elements in pages/register.html (PASS)");
}

// 2. Check login.html does not contain OTP elements
const loginHtml = fs.readFileSync('./pages/login.html', 'utf8');
const loginOtpMatches = loginHtml.match(/method-tab-otp|otp-field-container|Send Login OTP|Quick OTP Login/gi);
console.log("\n2. Checking pages/login.html for OTP elements:");
if (loginOtpMatches) {
  console.error("FAIL: Found OTP matches in pages/login.html:", loginOtpMatches);
  process.exit(1);
} else {
  console.log("✓ Zero OTP elements in pages/login.html (PASS)");
}

// 3. Check js/register.js does not enforce OTP verification
const regJs = fs.readFileSync('./js/register.js', 'utf8');
const regJsOtpMatches = regJs.match(/isInlineMobileVerified|handleSendInlineOtp|handleVerifyInlineOtp/gi);
console.log("\n3. Checking js/register.js for OTP enforcement:");
if (regJsOtpMatches) {
  console.error("FAIL: Found OTP matches in js/register.js:", regJsOtpMatches);
  process.exit(1);
} else {
  console.log("✓ Zero OTP verification requirements in js/register.js (PASS)");
}

// 4. Check js/login.js does not enforce OTP
const loginJs = fs.readFileSync('./js/login.js', 'utf8');
const loginJsOtpMatches = loginJs.match(/sendLoginOtp|loginOtpTimer|currentLoginSimulatedOtp/gi);
console.log("\n4. Checking js/login.js for OTP login:");
if (loginJsOtpMatches) {
  console.error("FAIL: Found OTP matches in js/login.js:", loginJsOtpMatches);
  process.exit(1);
} else {
  console.log("✓ Zero OTP login requirements in js/login.js (PASS)");
}

// 5. Check index.html does not link to OTP or advertise OTP
const indexHtml = fs.readFileSync('./index.html', 'utf8');
const indexOtpMatches = indexHtml.match(/Safe OTP Job-Start/gi);
console.log("\n5. Checking index.html for OTP copy:");
if (indexOtpMatches) {
  console.error("FAIL: Found OTP references in index.html:", indexOtpMatches);
  process.exit(1);
} else {
  console.log("✓ Zero OTP advertising in index.html (PASS)");
}

console.log("\n==================================================");
console.log("  ALL VANILLA FRONTEND AUTH CHECKS PASSED (100%)  ");
console.log("==================================================");
