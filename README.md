# Feedback Analyzer - Cloudflare PM Intern Assignment

**AI-Powered Customer Feedback Aggregation & Analysis Platform**

Built with Cloudflare Workers, D1 Database, and Workers AI to help product managers extract meaningful insights from scattered customer feedback.

## Project Overview

This tool addresses the challenge of aggregating feedback from multiple sources (Support tickets, Discord, GitHub, Twitter, Email, Forums) and using AI to automatically:
- Analyze sentiment (positive/negative/neutral)
- Extract key themes
- Assess urgency levels
- Generate summaries
- Provide actionable insights

## Architecture

### Cloudflare Products Used:

1. **Cloudflare Workers** (Hosting & Compute)
   - Hosts the entire application
   - Handles API requests and serves the web interface
   - Provides edge compute for low-latency responses globally

2. **Workers AI** (AI Processing)
   - Uses Llama 3.1 8B model for sentiment analysis
   - Extracts themes from feedback content
   - Generates summaries and urgency assessments
   - Processes each feedback submission in real-time

3. **D1 Database** (Data Storage)
   - Stores all feedback entries with analysis results
   - Enables fast querying for insights and aggregations
   - Serverless SQL database with zero configuration

### Data Flow:
```
User Submit Feedback → Worker receives request → Workers AI analyzes content → 
Store in D1 Database → Display on dashboard → Aggregate insights
```


## Usage

### Submit Feedback
1. Visit your deployed Worker URL
2. Select a source (Support, Discord, GitHub, etc.)
3. Enter feedback content
4. Click "Analyze & Submit"
5. AI will automatically analyze sentiment, themes, and urgency

### View Insights
- **Dashboard Stats**: See total feedback, positive sentiment %, high urgency count
- **Top Themes Chart**: Visualize most common themes across feedback
- **Recent Feedback**: Browse all submitted feedback with AI analysis

### API Endpoints

**Submit Feedback:**
```bash
POST /api/feedback
Content-Type: application/json

{
  "source": "support",
  "content": "Your feedback text here",
  "email": "optional@email.com"
}
```

**Get All Feedback:**
```bash
GET /api/feedback
```

**Get Aggregated Insights:**
```bash
GET /api/insights
```

## 🔧 Development

### Local Development
```bash
npx wrangler dev
```
This starts a local server at `http://localhost:8787`

### Check D1 Database Contents
```bash
npx wrangler d1 execute feedback-db --remote --command="SELECT * FROM feedback"
```

### View Logs
```bash
npx wrangler tail
```

## Project Structure

```
feedback-analyzer/
├── src/
│   └── index.js              # Main Worker code
├── wrangler.toml             # Cloudflare configuration
├── schema.sql                # D1 database schema
├── package.json              # Node dependencies
├── submit-mock-data.js       # Mock data generator
├── .gitignore               # Git ignore rules
└── README.md                 # This file
```

**Built for the Cloudflare Product Manager Intern Assignment**
*Estimated build time: 3 hours*