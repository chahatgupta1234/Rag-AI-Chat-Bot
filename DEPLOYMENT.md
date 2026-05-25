# Production Deployment Guide - Multi-User RAG System

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup
```bash
cp .env.production .env
# Edit .env with your production credentials
```

### 3. Run Server
```bash
npm start
```

---

## API Documentation

### Authentication
All requests (except `/health`) require JWT token in Authorization header:
```
Authorization: Bearer <JWT_TOKEN>
```

**Get Token (implement login endpoint):**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}'
```

---

### Upload File
**Endpoint:** `POST /api/upload`

**Headers:**
```
Authorization: Bearer <TOKEN>
Content-Type: multipart/form-data
```

**Request:**
```bash
curl -X POST http://localhost:3000/api/upload \
  -H "Authorization: Bearer <TOKEN>" \
  -F "file=@resume.pdf"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "uploadId": "user123_1715507200000",
    "fileName": "resume.pdf",
    "chunks": 45,
    "timestamp": "2024-05-12T10:00:00Z"
  }
}
```

---

### Query Documents
**Endpoint:** `POST /api/query`

**Request:**
```bash
curl -X POST http://localhost:3000/api/query \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"query":"What are my experiences?"}'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "queryId": "user123_1715507300000",
    "answer": "Based on your documents, you have experience in...",
    "sources": [
      {
        "fileName": "resume.pdf",
        "score": 0.89
      }
    ],
    "timestamp": "2024-05-12T10:05:00Z"
  }
}
```

---

### Get Conversation History
**Endpoint:** `GET /api/query/history`

```bash
curl -X GET http://localhost:3000/api/query/history \
  -H "Authorization: Bearer <TOKEN>"
```

---

### Clear History
**Endpoint:** `DELETE /api/query/history`

```bash
curl -X DELETE http://localhost:3000/api/query/history \
  -H "Authorization: Bearer <TOKEN>"
```

---

### Delete All User Files
**Endpoint:** `DELETE /api/upload/files`

```bash
curl -X DELETE http://localhost:3000/api/upload/files \
  -H "Authorization: Bearer <TOKEN>"
```

---

## Security Checklist

### Pre-Deployment ✅

- [ ] Environment variables configured in `.env`
- [ ] JWT_SECRET changed from default value
- [ ] Database credentials secured (use AWS Secrets Manager)
- [ ] CORS origins configured for your domain(s)
- [ ] HTTPS/TLS enabled on all endpoints
- [ ] NPM audit: `npm audit` - resolve all vulnerabilities
- [ ] Dependency scanning: `npm run test:security`
- [ ] Credentials not committed to git: `git secrets install`

### Runtime Monitoring

- [ ] Set up Sentry for error tracking
- [ ] Enable structured logging
- [ ] Monitor API response times
- [ ] Set up alerts for high error rates
- [ ] Monitor token/API usage costs

### Data Protection

- [ ] Encryption at rest enabled
- [ ] Encryption in transit (TLS 1.2+)
- [ ] Data retention policy configured
- [ ] User data deletion workflow implemented
- [ ] Regular backups scheduled

### Access Control

- [ ] JWT token expiration: 24 hours
- [ ] Refresh token rotation implemented
- [ ] Rate limiting enabled: 100 req/15min per IP
- [ ] File upload rate limit: 10 files/min per IP
- [ ] Admin panel access restricted

---

## Deployment Options

### Option 1: Docker (Recommended)

**Dockerfile:**
```dockerfile
FROM node:18-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000
CMD ["node", "server.js"]
```

**Build & Run:**
```bash
docker build -t rag-server:1.0.0 .
docker run -p 3000:3000 --env-file .env rag-server:1.0.0
```

### Option 2: Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rag-server
spec:
  replicas: 3
  selector:
    matchLabels:
      app: rag-server
  template:
    metadata:
      labels:
        app: rag-server
    spec:
      containers:
      - name: rag-server
        image: rag-server:1.0.0
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        envFrom:
        - secretRef:
            name: rag-secrets
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
```

### Option 3: Cloud Platforms

**Heroku:**
```bash
heroku create your-app-name
heroku config:set $(cat .env)
git push heroku main
```

**AWS Lambda + API Gateway:**
- Use serverless framework
- Configure API Gateway with rate limiting
- Store secrets in AWS Secrets Manager

**Google Cloud Run:**
```bash
gcloud run deploy rag-server \
  --source . \
  --platform managed \
  --region us-central1 \
  --set-env-vars NODE_ENV=production,GEMINI_API_KEY=xxx
```

---

## Monitoring & Logging

### View Logs
```bash
# Real-time logs
tail -f ./logs/app.log

# Filter by level
grep "ERROR" ./logs/app.log
```

### Key Metrics to Monitor
1. **API Response Times** - Target: <1s for queries
2. **Error Rate** - Target: <0.5%
3. **Vector Store Latency** - Target: <500ms
4. **Embedding Generation** - Monitor cost/token usage
5. **Concurrent Users** - Track for scaling decisions

---

## Troubleshooting

### Issue: "GEMINI_API_KEY not found"
```bash
# Check env
echo $GEMINI_API_KEY

# If empty, update .env
source .env
```

### Issue: "Pinecone connection failed"
- Verify PINECONE_API_KEY
- Check network connectivity
- Verify index name

### Issue: "Rate limit exceeded"
- Wait 15 minutes or upgrade rate limits
- Implement request queuing for batches

### Issue: "Out of memory"
- Reduce chunk size (CHUNK_SIZE = 400)
- Reduce conversation history limit
- Implement pagination for results

---

## Scaling Considerations

### Horizontal Scaling
- Use load balancer (NGINX, AWS ALB)
- Session affinity for conversation history (use Redis)
- Centralized file storage (S3, GCS)

### Vertical Scaling
- Increase server memory for larger models
- CPU optimization for batch processing
- Database indexing optimization

### Cost Optimization
- Cache embeddings for repeated queries
- Batch API calls where possible
- Implement tiered pricing for users

---

## Maintenance

### Regular Tasks
- [ ] Review logs weekly
- [ ] Update dependencies monthly: `npm update`
- [ ] Security audit quarterly: `npm audit`
- [ ] Database optimization: Run VACUUM/ANALYZE
- [ ] Backup verification: Test restore procedures

### Incident Response
1. Check logs immediately
2. Identify affected users
3. Notify support team
4. Implement hotfix if critical
5. Deploy fix to production
6. Post-incident review

---

## Support & Contact

- **Issues:** Create GitHub issue
- **Security:** Email security@yourdomain.com
- **Support:** support@yourdomain.com

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-05-12 | Initial production release |
