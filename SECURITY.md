# Security Best Practices & Implementation Guide

## 1. AUTHENTICATION & AUTHORIZATION

### JWT Implementation
```javascript
// Login endpoint (add to your API)
app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    
    // Verify credentials against database
    const user = await User.findOne({ email });
    if (!user || !await user.comparePassword(password)) {
        return res.status(401).json({ error: "Invalid credentials" });
    }
    
    // Generate JWT
    const token = generateToken(user.id, user.email);
    res.json({ token, expiresIn: "24h" });
});
```

### Token Refresh Strategy
```javascript
// Implement refresh tokens for better security
const refreshTokens = new Map(); // Use Redis in production

app.post("/api/auth/refresh", (req, res) => {
    const { refreshToken } = req.body;
    
    if (!refreshTokens.has(refreshToken)) {
        return res.status(401).json({ error: "Invalid refresh token" });
    }
    
    // Generate new access token
    const accessToken = generateToken(userId, email);
    res.json({ accessToken, expiresIn: "1h" });
});
```

---

## 2. DATA ISOLATION & NAMESPACING

### Pinecone User Isolation
```javascript
// Always use user namespace
const userNamespace = `user_${userId}`;
await pineconeIndex.query({
    vector: embedding,
    namespace: userNamespace,  // Critical!
    topK: 5,
});
```

### Database Query Guards
```javascript
// Always filter by userId
app.get("/api/files", authMiddleware, async (req, res) => {
    // ✅ CORRECT: Filtered by user
    const files = await Document.find({ userId: req.userId });
    
    // ❌ WRONG: Would expose all files!
    // const files = await Document.find({});
});
```

---

## 3. INPUT VALIDATION & SANITIZATION

### XSS Prevention
```javascript
// Sanitize all user input
function preventXSS(input) {
    return input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#x27;");
}

// Use in responses
res.json({
    fileName: preventXSS(file.name),
});
```

### SQL Injection Prevention
```javascript
// Use parameterized queries (ORM automatically does this)
// ✅ CORRECT: Using Mongoose/sequelize
const user = await User.findById(userId);

// ❌ WRONG: Vulnerable to injection
// const result = db.query(`SELECT * FROM users WHERE id = ${userId}`);
```

### File Upload Security
```javascript
import isSvg from "is-svg";

function isValidPDF(file) {
    // Check MIME type
    if (file.mimetype !== "application/pdf") return false;
    
    // Check magic bytes (file signature)
    const magicBytes = file.data.slice(0, 4);
    const pdfSignature = Buffer.from("%PDF", "utf8");
    
    if (!magicBytes.equals(pdfSignature.slice(0, 4))) {
        return false; // Crafted non-PDF file
    }
    
    // Check file size
    if (file.size > 50 * 1024 * 1024) return false; // 50MB max
    
    return true;
}
```

---

## 4. API SECURITY

### Rate Limiting Per User
```javascript
import RedisStore from "rate-limit-redis";
import redis from "redis";

const redisClient = redis.createClient();

const userLimiter = rateLimit({
    store: new RedisStore({
        client: redisClient,
        prefix: "rl:",
    }),
    keyGenerator: (req) => req.userId, // Per user, not per IP
    windowMs: 60 * 1000, // 1 minute
    max: 10, // 10 requests per user per minute
});

app.use(userLimiter);
```

### CORS Configuration
```javascript
const corsOptions = {
    origin: ["https://yourdomain.com", "https://www.yourdomain.com"],
    credentials: true,
    methods: ["GET", "POST", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 3600,
};

app.use(cors(corsOptions));
```

### Security Headers
```javascript
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
        },
    },
    hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true,
    },
    noSniff: true,
    xssFilter: true,
}));
```

---

## 5. SECRETS MANAGEMENT

### AWS Secrets Manager (Recommended)
```javascript
import AWS from "aws-sdk";

const secretsManager = new AWS.SecretsManager();

async function getSecrets() {
    const secret = await secretsManager.getSecretValue({
        SecretId: "rag-app/production"
    }).promise();
    
    return JSON.parse(secret.SecretString);
}
```

### Environment Variables (Never commit!)
```bash
# .gitignore
.env
.env.local
.env.production
.env.*.local
```

### Rotate Secrets Regularly
```javascript
// Implement secret rotation every 90 days
async function rotateSecrets() {
    const newSecret = generateRandomSecret();
    await secretsManager.putSecretValue({
        SecretId: "rag-app/jwt-secret",
        SecretString: newSecret,
    }).promise();
    
    logger.info("Secrets rotated successfully");
}
```

---

## 6. LOGGING & AUDIT TRAILS

### What NOT to Log
```javascript
// ❌ NEVER log:
logger.info(`User login with password: ${password}`); // SECURITY ISSUE!
logger.info(`API Key: ${apiKey}`); // SECURITY ISSUE!
logger.info(`JWT Token: ${token}`); // SECURITY ISSUE!
```

### What TO Log
```javascript
// ✅ DO log:
logger.info("User login attempt", {
    userId: user.id,
    email: user.email,
    ipAddress: req.ip,
    timestamp: new Date().toISOString(),
    success: true,
});

logger.warn("Unauthorized access attempt", {
    attemptedResource: "/api/admin",
    userId: req.userId,
    ipAddress: req.ip,
});

logger.info("File uploaded", {
    uploadId: id,
    userId: req.userId,
    fileName: file.name,
    size: file.size,
    timestamp: new Date().toISOString(),
});
```

### Centralized Logging
```javascript
import winston from "winston";
import WinstonCloudwatch from "winston-cloudwatch";

const logger = winston.createLogger({
    transports: [
        new WinstonCloudwatch({
            logGroupName: "rag-app-logs",
            logStreamName: `rag-${process.env.NODE_ENV}`,
            region: "us-east-1",
        }),
    ],
});
```

---

## 7. ENCRYPTION

### Data at Rest
```javascript
import crypto from "crypto";

function encryptSensitiveData(data, key) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(key), iv);
    
    let encrypted = cipher.update(data, "utf8", "hex");
    encrypted += cipher.final("hex");
    
    return iv.toString("hex") + ":" + encrypted;
}

function decryptSensitiveData(encrypted, key) {
    const [iv, data] = encrypted.split(":");
    const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(key), Buffer.from(iv, "hex"));
    
    let decrypted = decipher.update(data, "hex", "utf8");
    decrypted += decipher.final("utf8");
    
    return decrypted;
}
```

### HTTPS Only
```javascript
// Force HTTPS in production
app.use((req, res, next) => {
    if (process.env.NODE_ENV === "production" && req.header("x-forwarded-proto") !== "https") {
        return res.redirect(`https://${req.header("host")}${req.url}`);
    }
    next();
});
```

---

## 8. DEPENDENCY SECURITY

### Regular Audits
```bash
# Check for vulnerabilities
npm audit

# Fix automatically
npm audit fix

# Check with Snyk
npx snyk test

# Pin exact versions in production
npm ci  # Use package-lock.json
```

### Minimal Dependencies
```bash
# Always check what packages do
npm info <package-name>

# Review package.json before installing
```

---

## 9. DATABASE SECURITY

### Connection String Security
```javascript
// ❌ NEVER expose credentials
const url = "postgresql://admin:password123@host/db";

// ✅ DO use environment variables
const url = process.env.DATABASE_URL;

// ✅ Connection pooling
const pool = new Pool({
    connectionString: url,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});
```

### Prepared Statements
```javascript
// ✅ CORRECT: Parameterized queries
const result = await pool.query(
    "SELECT * FROM documents WHERE userId = $1",
    [userId]
);

// ❌ WRONG: String concatenation vulnerable to SQL injection
// const result = await pool.query(`SELECT * FROM documents WHERE userId = '${userId}'`);
```

---

## 10. COMPLIANCE & LEGAL

### GDPR Compliance
```javascript
// Right to be forgotten
app.delete("/api/user/data", authMiddleware, async (req, res) => {
    // 1. Delete all user documents from Pinecone
    await uploadService.deleteUserFiles(req.userId);
    
    // 2. Delete from database
    await User.deleteOne({ _id: req.userId });
    await Document.deleteMany({ userId: req.userId });
    await ConversationHistory.deleteMany({ userId: req.userId });
    
    logger.info(`User data deleted: ${req.userId}`);
    res.json({ success: true, message: "All data deleted" });
});

// Data export
app.get("/api/user/export", authMiddleware, async (req, res) => {
    const userData = {
        user: await User.findById(req.userId),
        documents: await Document.find({ userId: req.userId }),
        conversations: await ConversationHistory.find({ userId: req.userId }),
    };
    
    res.json(userData);
});
```

### Terms of Service & Privacy Policy
- Keep terms accessible at `/terms`
- Update privacy policy for GDPR compliance
- Document data retention policies

---

## Security Checklist

### Before Each Deployment
- [ ] Run `npm audit` - no vulnerabilities
- [ ] Check for hardcoded secrets: `git diff HEAD~1`
- [ ] Review `.env` file (never commit)
- [ ] Verify all API keys are environment variables
- [ ] Test authentication/authorization
- [ ] Verify rate limiting works
- [ ] Check CORS is properly configured
- [ ] Verify HTTPS is enforced
- [ ] Review recent logs for anomalies
- [ ] Test user data isolation

### Quarterly
- [ ] Security audit by external team
- [ ] Penetration testing
- [ ] Dependency updates & vulnerability scans
- [ ] Access control review
- [ ] Backup & disaster recovery tests

---

## Incident Response

### If Data Breach Suspected
1. **Isolate** - Take affected systems offline
2. **Investigate** - Review logs, identify scope
3. **Notify** - Inform affected users within 72 hours
4. **Remediate** - Fix vulnerability, rotate secrets
5. **Document** - Post-incident review, update security

---

## Resources
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- Node.js Security: https://nodejs.org/en/docs/guides/security/
- AWS Security Best Practices: https://aws.amazon.com/security/best-practices/
