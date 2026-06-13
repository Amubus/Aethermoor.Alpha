# Aethermoor - Security Documentation

## Overview

Aethermoor implements multiple layers of security to protect player data, prevent cheating, and ensure fair gameplay.

---

## Encryption Architecture

### RSA/AES Hybrid Encryption

```
┌─────────────────────────────────────────────────────────────┐
│                    ENCRYPTION FLOW                           │
│                                                              │
│  1. Client generates RSA key pair (on first connection)      │
│  2. Server sends its RSA public key to client                │
│  3. Client generates AES-256 session key                     │
│  4. Client encrypts AES key with server's RSA public key     │
│  5. Server decrypts AES key with its RSA private key         │
│  6. All subsequent communication uses AES-256-GCM            │
│  7. Session key rotates every 30 minutes                     │
└─────────────────────────────────────────────────────────────┘
```

### RSA Key Management
- **Key Size**: 2048-bit minimum
- **Storage**: Private key stored server-side, never transmitted
- **Format**: PEM encoded
- **Location**: `server/login/keys/private.pem`

### AES Session Encryption
- **Algorithm**: AES-256-GCM (authenticated encryption)
- **Key Size**: 256 bits
- **IV**: 96-bit random nonce per message
- **Auth Tag**: 128-bit GCM authentication tag

### Key Rotation Procedure

```
┌──────────┐    ┌──────────┐    ┌──────────┐
│ 30 min   │───►│ Generate │───►│ Exchange │───►│ New AES  │
│ Timer    │    │ New Key  │    │ Keys     │    │ Session  │
└──────────┘    └──────────┘    └──────────┘    └──────────┘
```

1. Every 30 minutes, server generates new AES session key
2. New key is encrypted with client's RSA public key
3. Client decrypts and acknowledges
4. Old key is securely wiped from memory
5. All subsequent messages use the new key

### RSA Key Rotation (Quarterly)
1. Generate new RSA key pair
2. Deploy new public key to server
3. New connections use new public key
4. Existing sessions continue with current keys
5. Old private key is archived (not deleted) for 90 days
6. After 90 days, securely delete old private key

---

## Password Security

### Hashing
- **Algorithm**: bcrypt
- **Cost Factor**: 12 (adjusts based on server capability)
- **Salt**: Automatically generated per password
- **Storage**: Only the hash is stored, never the plaintext

### Password Requirements
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- Maximum 128 characters

### Password Reset
- Time-limited reset tokens (15 minutes)
- Single-use tokens
- Tokens are hashed before storage
- Old sessions are invalidated on password change

---

## Session Management

### Session Tokens
- Generated using cryptographically secure random bytes
- Stored as bcrypt hashes in the database
- Associated with user ID, IP address, and expiration
- Maximum session duration: 30 minutes (configurable)

### Session Security
```json
{
  "session": {
    "token_hash": "bcrypt_hash_of_token",
    "user_id": "uuid",
    "expires_at": "ISO8601",
    "ip_address": "string",
    "user_agent": "string",
    "created_at": "ISO8601"
  }
}
```

### Session Invalidation
- On logout: immediate invalidation
- On password change: all sessions invalidated
- On ban: all sessions invalidated
- On expiration: automatic invalidation
- On IP change: optional re-authentication

---

## Rate Limiting

### Login Server
| Endpoint | Window | Max Requests | Action on Exceed |
|----------|--------|-------------|-----------------|
| POST /auth/login | 15 minutes | 10 | Temporary lockout (30 minutes) |
| POST /auth/register | 1 hour | 5 | Temporary lockout (1 hour) |
| POST /auth/refresh | 5 minutes | 30 | Temporary lockout (5 minutes) |

### Game Server
| Endpoint | Window | Max Requests | Action on Exceed |
|----------|--------|-------------|-----------------|
| Combat actions | 1 second | 10 | Disconnect |
| Movement | 1 second | 20 | Disconnect |
| Trading | 1 minute | 30 | Temporary trade ban |
| Chat messages | 5 seconds | 5 | Message dropped |

### Chat Server
| Channel | Window | Max Messages | Action on Exceed |
|---------|--------|-------------|-----------------|
| Global | 10 seconds | 5 | Mute (5 minutes) |
| Trade | 10 seconds | 5 | Mute (5 minutes) |
| Whisper | 1 minute | 10 | Mute (10 minutes) |

### Implementation
```javascript
// Rate limiter configuration
const rateLimit = {
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 10,                    // 10 requests per window
  message: { error: 'Too many attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
};
```

---

## Anti-Cheat Measures

### Server-Side Validation
- **All game logic runs server-side**: Client only sends input commands
- **Movement validation**: Server verifies position changes are physically possible
- **Combat validation**: Server calculates damage, not the client
- **Inventory validation**: Server verifies all item transactions
- **Speed hack detection**: Server tracks movement speed and flags anomalies

### Detection Systems

| Detection | Method | Action |
|-----------|--------|--------|
| **Speed Hacking** | Compare movement speed to max allowed | Warn → Kick → Ban |
| **Packet Injection** | Validate message format and sequence | Disconnect → Flag |
| **Bot Detection** | Analyze input patterns for automation | Flag for review |
| **Exploit Detection** | Monitor for impossible game states | Ban + Rollback |
| **Duplication** | Track item instance IDs | Ban + Remove duplicates |
| **Wall Hacking** | Verify line-of-sight for actions | Disconnect |

### Input Validation
```
Client Input ──► Server Validation ──► Game Logic
                      │
                 ┌─────┴─────┐
                 │  Reject   │  If invalid:
                 │  & Log    │  - Disconnect
                              │  - Flag account
                              │  - Log for review
```

### All inputs are validated for:
- Type correctness (number is number, string is string)
- Range bounds (damage within possible range)
- State consistency (player can't attack while dead)
- Rate limits (not sending too many actions)
- Sequence validity (can't use skill before learning it)

---

## Input Validation

### API Input Validation
All API endpoints validate input using schema validation:

```javascript
// Example validation schema
const registerSchema = {
  username: { type: 'string', minLength: 3, maxLength: 20, pattern: /^[a-zA-Z0-9_]+$/ },
  email: { type: 'string', format: 'email' },
  password: { type: 'string', minLength: 8, maxLength: 128 }
};
```

### WebSocket Message Validation
```javascript
// All WebSocket messages are validated before processing
const messageSchema = {
  type: { type: 'string', enum: ['move', 'attack', 'use_item', 'chat'] },
  data: { type: 'object' },
  timestamp: { type: 'number', maxAge: 5000 }  // Reject old messages
};
```

### SQL Injection Prevention
- All database queries use parameterized statements
- No string concatenation in SQL queries
- ORM/Query builder with built-in escaping
- Input is never directly interpolated into SQL

### XSS Prevention
- All output is HTML-encoded
- Content Security Policy headers
- No eval() or innerHTML with user data
- Sanitize all user-generated content

---

## Data Protection

### Personal Data
- Email addresses are encrypted at rest
- IP addresses are logged but anonymized after 90 days
- Password hashes are never accessible via API
- Player data is never shared with third parties

### Data Retention
| Data Type | Retention Period | Deletion Method |
|-----------|-----------------|-----------------|
| User accounts | Until deletion requested | Hard delete |
| Character data | Until character deleted | Hard delete |
| Chat messages | 30 days | Soft delete, then purge |
| Transaction logs | 1 year | Archive, then purge |
| Bug reports | Until resolved + 90 days | Soft delete |
| IP logs | 90 days | Anonymize |

### GDPR Compliance
- Users can request data export
- Users can request account deletion
- Users can opt out of analytics
- Privacy policy is accessible in-game

---

## Network Security

### TLS/SSL
- All HTTP traffic uses HTTPS (TLS 1.3)
- All WebSocket traffic uses WSS (TLS 1.3)
- HSTS headers enforce HTTPS
- Certificate pinning for mobile clients (if applicable)

### Firewall Rules
```
# Allow only necessary ports
ALLOW: 443 (HTTPS)
ALLOW: 3001 (Login Server - internal)
ALLOW: 3002 (Game Server - internal)
ALLOW: 3003 (Chat Server - internal)
ALLOW: 3004 (Admin Panel - internal, restricted IP)
DENY:  All other ports
```

### DDoS Protection
- Rate limiting at the network level
- Connection limits per IP
- SYN flood protection
- Consider using Cloudflare or similar CDN for DDoS mitigation

---

## Security Checklist

### Before Launch
- [ ] RSA keys generated and stored securely
- [ ] All API endpoints have input validation
- [ ] Rate limiting configured and tested
- [ ] SQL injection testing completed
- [ ] XSS testing completed
- [ ] TLS/SSL certificates installed
- [ ] Admin panel access restricted
- [ ] Backup system configured
- [ ] Audit logging enabled
- [ ] Password requirements enforced

### Ongoing
- [ ] Monitor for suspicious activity
- [ ] Review audit logs weekly
- [ ] Update dependencies monthly
- [ ] Rotate RSA keys quarterly
- [ ] Review and update rate limits
- [ ] Test backup restoration quarterly
- [ ] Security audit annually
