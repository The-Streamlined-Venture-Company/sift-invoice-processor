# Security Implementation Guide

## Overview

This guide documents the comprehensive security measures implemented in the Sift application to protect against common web vulnerabilities and attacks.

## Security Components

### 1. Rate Limiting
Prevents abuse and DDoS attacks by limiting request frequency.

**Features:**
- Configurable per-endpoint limits
- Dynamic limits based on client tier
- IP and user-based tracking
- Automatic cleanup of old entries

**Implementation:**
```typescript
// Apply to authentication endpoints
app.use('/api/auth/login', rateLimiters.auth);

// Apply to general API
app.use('/api/', rateLimiters.api);

// Dynamic rate limiting based on client tier
app.use('/api/', createDynamicRateLimiter());
```

**Configuration:**
- Auth endpoints: 5 attempts per 15 minutes
- API endpoints: 100 requests per minute
- Webhook endpoints: 500 requests per minute
- Upload endpoints: 100 uploads per hour

### 2. Input Validation & Sanitization
Validates and sanitizes all incoming data to prevent injection attacks.

**Features:**
- Schema-based validation
- Type checking and coercion
- Pattern matching for formats
- HTML escaping
- SQL injection prevention
- XSS prevention

**Implementation:**
```typescript
// Apply validation to specific endpoints
app.use('/api/auth/login', validate('login'));
app.use('/api/clients/:id', validate('updateClient'));

// Global sanitization
app.use(sanitizeInputs);
```

**Protected Against:**
- SQL Injection
- Cross-Site Scripting (XSS)
- Command Injection
- Path Traversal
- Header Injection

### 3. Security Headers
Implements HTTP security headers to protect against various attacks.

**Headers Implemented:**
- **Content-Security-Policy**: Prevents XSS and data injection
- **Strict-Transport-Security**: Forces HTTPS connections
- **X-Frame-Options**: Prevents clickjacking
- **X-Content-Type-Options**: Prevents MIME sniffing
- **Referrer-Policy**: Controls referrer information
- **Permissions-Policy**: Restricts browser features

**Implementation:**
```typescript
// Apply security headers globally
app.use(securityHeaders());

// API-specific headers (stricter)
app.use('/api/', apiSecurityHeaders());
```

### 4. Webhook Security
Verifies webhook signatures to ensure authenticity.

**Features:**
- HMAC signature verification
- Timestamp validation
- Replay attack prevention
- Provider-specific configurations

**Implementation:**
```typescript
// AgentMail webhooks
app.use('/webhook/agentmail', webhookProviders.agentmail);

// Custom client webhooks
app.use('/webhook/*', webhookProviders.custom);
```

**Signature Generation:**
```typescript
const signature = generateWebhookSignature(payload, secret, 'sha256');
```

### 5. Security Monitoring
Tracks and alerts on suspicious activity.

**Features:**
- Pattern detection for attacks
- Threshold-based alerting
- Automatic alert notifications
- Activity logging

**Monitored Patterns:**
- SQL injection attempts
- XSS attempts
- Path traversal attempts
- Excessive error rates
- Unusual request patterns

## Implementation Checklist

### Environment Variables
```bash
# Required for production
JWT_SECRET=<random-64-char-string>
SESSION_SECRET=<random-64-char-string>
WEBHOOK_SECRET=<random-64-char-string>
ALLOWED_ORIGINS=https://app.sift.email,https://sift.email
FORCE_HTTPS=true

# Optional monitoring
ALERT_WEBHOOK_URL=https://alerts.example.com/webhook
ALERT_WEBHOOK_SECRET=<random-32-char-string>
```

### Server Configuration
```typescript
import { applySecurity, secureApiRoutes, securityErrorHandler, checkSecurityConfiguration } from './middleware/security';

// 1. Check security configuration
checkSecurityConfiguration();

// 2. Apply global security
applySecurity(app);

// 3. Secure API routes
secureApiRoutes(app);

// 4. Add error handler (should be last)
app.use(securityErrorHandler);
```

### Client-Side Implementation
```javascript
// Include signature in webhook requests
const timestamp = Math.floor(Date.now() / 1000);
const signature = generateSignature(`${timestamp}.${JSON.stringify(payload)}`, secret);

fetch(webhookUrl, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Sift-Signature': signature,
    'X-Sift-Timestamp': timestamp
  },
  body: JSON.stringify(payload)
});
```

## Security Best Practices

### 1. Authentication & Authorization
- Use JWT tokens with expiration
- Implement refresh token rotation
- Store sensitive data in httpOnly cookies
- Use secure session management

### 2. Data Protection
- Encrypt sensitive data at rest
- Use TLS for data in transit
- Implement field-level encryption for PII
- Regular security audits

### 3. API Security
- Version your APIs
- Use API keys for service-to-service
- Implement OAuth for third-party access
- Document security requirements

### 4. Error Handling
- Never expose stack traces in production
- Log security events
- Use generic error messages for clients
- Implement proper error boundaries

### 5. Dependencies
- Regular dependency updates
- Security vulnerability scanning
- Use lockfiles for consistency
- Audit third-party packages

## Testing Security

### Rate Limiting Test
```bash
# Test rate limiting
for i in {1..10}; do
  curl -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","password":"test"}'
done
```

### Validation Test
```bash
# Test SQL injection prevention
curl -X GET "http://localhost:3000/api/emails?status='; DROP TABLE users; --"

# Test XSS prevention
curl -X POST http://localhost:3000/api/clients \
  -H "Content-Type: application/json" \
  -d '{"company_name":"<script>alert(1)</script>"}'
```

### Webhook Signature Test
```javascript
// Generate test signature
const crypto = require('crypto');
const secret = 'your-webhook-secret';
const timestamp = Math.floor(Date.now() / 1000);
const payload = { test: 'data' };
const signature = crypto
  .createHmac('sha256', secret)
  .update(`${timestamp}.${JSON.stringify(payload)}`)
  .digest('hex');

console.log('Signature:', signature);
console.log('Timestamp:', timestamp);
```

## Security Incident Response

### 1. Detection
- Monitor logs for suspicious patterns
- Set up alerts for threshold breaches
- Regular security audits

### 2. Response
- Isolate affected systems
- Preserve evidence
- Notify stakeholders
- Apply emergency patches

### 3. Recovery
- Restore from clean backups
- Reset compromised credentials
- Update security measures
- Document lessons learned

## Compliance Considerations

### GDPR
- Data minimization
- Right to erasure
- Consent management
- Data portability

### CCPA
- Privacy notices
- Opt-out mechanisms
- Data access rights
- Non-discrimination

### SOC 2
- Access controls
- Encryption standards
- Audit logging
- Incident response

## Security Updates

Security measures should be regularly reviewed and updated:

- **Weekly**: Review security logs
- **Monthly**: Update dependencies
- **Quarterly**: Security audit
- **Annually**: Penetration testing

## Contact

For security concerns or vulnerability reports, please contact:
- Email: security@sift.email
- Use PGP encryption for sensitive reports