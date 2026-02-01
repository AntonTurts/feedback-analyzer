/**
 * Feedback Analyzer - Cloudflare Workers Application
 * Aggregates and analyzes customer feedback using Workers AI
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    
    // CORS headers for API requests
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // Route handling
    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(getHTML(), {
        headers: { 'Content-Type': 'text/html' }
      });
    }

    if (url.pathname === '/api/feedback' && request.method === 'POST') {
      return handleSubmitFeedback(request, env, corsHeaders);
    }

    if (url.pathname === '/api/feedback' && request.method === 'GET') {
      return handleGetFeedback(env, corsHeaders);
    }

    if (url.pathname === '/api/analyze' && request.method === 'POST') {
      return handleAnalyzeFeedback(request, env, corsHeaders);
    }

    if (url.pathname === '/api/insights' && request.method === 'GET') {
      return handleGetInsights(env, corsHeaders);
    }

    return new Response('Not Found', { status: 404 });
  }
};

/**
 * Submit new feedback and analyze with AI
 */
async function handleSubmitFeedback(request, env, corsHeaders) {
  try {
    const { source, content, email } = await request.json();
    
    if (!source || !content) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Run AI sentiment analysis
    const aiResponse = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        {
          role: 'system',
          content: 'You are a customer feedback analyzer. Analyze the sentiment (positive/negative/neutral) and extract key themes. Respond in JSON format: {"sentiment": "positive/negative/neutral", "themes": ["theme1", "theme2"], "summary": "brief summary", "urgency": "low/medium/high"}'
        },
        {
          role: 'user',
          content: `Analyze this feedback: "${content}"`
        }
      ]
    });

    let analysis = {
      sentiment: 'neutral',
      themes: [],
      summary: content.substring(0, 100),
      urgency: 'low'
    };

    // Parse AI response
    try {
      const aiText = aiResponse.response || '';
      const jsonMatch = aiText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = { ...analysis, ...JSON.parse(jsonMatch[0]) };
      }
    } catch (e) {
      console.error('AI parsing error:', e);
    }

    // Store in D1 database
    const timestamp = new Date().toISOString();
    await env.DB.prepare(
      'INSERT INTO feedback (source, content, email, sentiment, themes, summary, urgency, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      source,
      content,
      email || null,
      analysis.sentiment,
      JSON.stringify(analysis.themes),
      analysis.summary,
      analysis.urgency,
      timestamp
    ).run();

    return new Response(JSON.stringify({ 
      success: true, 
      analysis,
      message: 'Feedback submitted and analyzed successfully'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Get all feedback entries
 */
async function handleGetFeedback(env, corsHeaders) {
  try {
    const { results } = await env.DB.prepare(
      'SELECT * FROM feedback ORDER BY created_at DESC LIMIT 50'
    ).all();

    return new Response(JSON.stringify({ feedback: results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Analyze specific feedback with AI
 */
async function handleAnalyzeFeedback(request, env, corsHeaders) {
  try {
    const { content } = await request.json();

    const aiResponse = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        {
          role: 'system',
          content: 'Provide a detailed analysis of this customer feedback including sentiment, urgency, and actionable insights.'
        },
        {
          role: 'user',
          content: content
        }
      ]
    });

    return new Response(JSON.stringify({ 
      analysis: aiResponse.response 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

/**
 * Get aggregated insights from all feedback
 */
async function handleGetInsights(env, corsHeaders) {
  try {
    // Get sentiment distribution
    const sentimentStats = await env.DB.prepare(
      'SELECT sentiment, COUNT(*) as count FROM feedback GROUP BY sentiment'
    ).all();

    // Get source distribution
    const sourceStats = await env.DB.prepare(
      'SELECT source, COUNT(*) as count FROM feedback GROUP BY source'
    ).all();

    // Get urgency distribution
    const urgencyStats = await env.DB.prepare(
      'SELECT urgency, COUNT(*) as count FROM feedback GROUP BY urgency'
    ).all();

    // Get recent feedback for theme analysis
    const recentFeedback = await env.DB.prepare(
      'SELECT themes FROM feedback ORDER BY created_at DESC LIMIT 100'
    ).all();

    // Aggregate themes
    const themeCount = {};
    recentFeedback.results.forEach(row => {
      try {
        const themes = JSON.parse(row.themes || '[]');
        themes.forEach(theme => {
          themeCount[theme] = (themeCount[theme] || 0) + 1;
        });
      } catch (e) {}
    });

    const topThemes = Object.entries(themeCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([theme, count]) => ({ theme, count }));

    return new Response(JSON.stringify({
      sentiment: sentimentStats.results,
      sources: sourceStats.results,
      urgency: urgencyStats.results,
      topThemes: topThemes
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
}

/**
 * HTML interface for the feedback analyzer
 */
function getHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Feedback Analyzer - Cloudflare Workers</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    .container {
      max-width: 1400px;
      margin: 0 auto;
    }
    header {
      text-align: center;
      color: white;
      margin-bottom: 40px;
    }
    h1 {
      font-size: 2.5em;
      margin-bottom: 10px;
    }
    .subtitle {
      font-size: 1.1em;
      opacity: 0.9;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 20px;
    }
    @media (max-width: 968px) {
      .grid { grid-template-columns: 1fr; }
    }
    .card {
      background: white;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    }
    .card h2 {
      margin-bottom: 16px;
      color: #333;
      font-size: 1.5em;
    }
    .form-group {
      margin-bottom: 16px;
    }
    label {
      display: block;
      margin-bottom: 6px;
      font-weight: 600;
      color: #555;
    }
    input, select, textarea {
      width: 100%;
      padding: 10px;
      border: 2px solid #e0e0e0;
      border-radius: 6px;
      font-size: 14px;
      transition: border 0.3s;
    }
    input:focus, select:focus, textarea:focus {
      outline: none;
      border-color: #667eea;
    }
    textarea {
      resize: vertical;
      min-height: 100px;
    }
    button {
      background: #667eea;
      color: white;
      border: none;
      padding: 12px 24px;
      border-radius: 6px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.3s;
      width: 100%;
    }
    button:hover {
      background: #5568d3;
    }
    button:disabled {
      background: #ccc;
      cursor: not-allowed;
    }
    .stat-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .stat-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }
    .stat-number {
      font-size: 2.5em;
      font-weight: bold;
    }
    .stat-label {
      font-size: 0.9em;
      opacity: 0.9;
      margin-top: 4px;
    }
    .feedback-item {
      border-bottom: 1px solid #e0e0e0;
      padding: 16px 0;
    }
    .feedback-item:last-child {
      border-bottom: none;
    }
    .feedback-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
    }
    .badge-positive { background: #d4edda; color: #155724; }
    .badge-negative { background: #f8d7da; color: #721c24; }
    .badge-neutral { background: #d1ecf1; color: #0c5460; }
    .badge-high { background: #f8d7da; color: #721c24; }
    .badge-medium { background: #fff3cd; color: #856404; }
    .badge-low { background: #d4edda; color: #155724; }
    .feedback-source {
      color: #666;
      font-size: 14px;
    }
    .feedback-content {
      color: #333;
      margin: 8px 0;
    }
    .feedback-summary {
      color: #666;
      font-size: 14px;
      font-style: italic;
    }
    .themes {
      margin-top: 8px;
    }
    .theme-tag {
      display: inline-block;
      background: #e0e7ff;
      color: #4c51bf;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      margin-right: 6px;
      margin-top: 4px;
    }
    .loading {
      text-align: center;
      color: #666;
      padding: 20px;
    }
    .success-message {
      background: #d4edda;
      color: #155724;
      padding: 12px;
      border-radius: 6px;
      margin-bottom: 16px;
    }
    .chart-container {
      margin: 20px 0;
    }
    .bar {
      display: flex;
      align-items: center;
      margin-bottom: 12px;
    }
    .bar-label {
      width: 120px;
      font-size: 14px;
      color: #666;
    }
    .bar-fill {
      flex: 1;
      height: 30px;
      background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
      border-radius: 4px;
      display: flex;
      align-items: center;
      padding: 0 10px;
      color: white;
      font-weight: 600;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>🎯 Feedback Analyzer</h1>
      <p class="subtitle">AI-Powered Customer Feedback Aggregation & Analysis</p>
    </header>

    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-number" id="totalFeedback">0</div>
        <div class="stat-label">Total Feedback</div>
      </div>
      <div class="stat-card">
        <div class="stat-number" id="positivePercent">0%</div>
        <div class="stat-label">Positive Sentiment</div>
      </div>
      <div class="stat-card">
        <div class="stat-number" id="highUrgency">0</div>
        <div class="stat-label">High Urgency Items</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h2>📝 Submit Feedback</h2>
        <div id="successMessage" style="display:none;" class="success-message"></div>
        <form id="feedbackForm">
          <div class="form-group">
            <label for="source">Source</label>
            <select id="source" required>
              <option value="">Select source...</option>
              <option value="support">Customer Support</option>
              <option value="discord">Discord</option>
              <option value="github">GitHub Issues</option>
              <option value="twitter">Twitter/X</option>
              <option value="email">Email</option>
              <option value="forum">Community Forum</option>
            </select>
          </div>
          <div class="form-group">
            <label for="email">Email (Optional)</label>
            <input type="email" id="email" placeholder="customer@example.com">
          </div>
          <div class="form-group">
            <label for="content">Feedback Content</label>
            <textarea id="content" required placeholder="Describe the feedback..."></textarea>
          </div>
          <button type="submit" id="submitBtn">Analyze & Submit</button>
        </form>
      </div>

      <div class="card">
        <h2>📊 Top Themes</h2>
        <div id="themesChart" class="chart-container">
          <div class="loading">Loading themes...</div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2>💬 Recent Feedback</h2>
      <div id="feedbackList">
        <div class="loading">Loading feedback...</div>
      </div>
    </div>
  </div>

  <script>
    let feedbackData = [];

    // Load initial data
    async function loadData() {
      try {
        const [feedbackRes, insightsRes] = await Promise.all([
          fetch('/api/feedback'),
          fetch('/api/insights')
        ]);
        
        const feedbackJson = await feedbackRes.json();
        const insightsJson = await insightsRes.json();
        
        feedbackData = feedbackJson.feedback || [];
        displayFeedback(feedbackData);
        displayInsights(insightsJson);
      } catch (error) {
        console.error('Error loading data:', error);
      }
    }

    // Display feedback list
    function displayFeedback(feedback) {
      const container = document.getElementById('feedbackList');
      
      if (feedback.length === 0) {
        container.innerHTML = '<div class="loading">No feedback yet. Submit the first one!</div>';
        return;
      }

      container.innerHTML = feedback.map(item => {
        const themes = JSON.parse(item.themes || '[]');
        return \`
          <div class="feedback-item">
            <div class="feedback-header">
              <span class="feedback-source"><strong>\${item.source}</strong> • \${new Date(item.created_at).toLocaleDateString()}</span>
              <div>
                <span class="badge badge-\${item.sentiment}">\${item.sentiment}</span>
                <span class="badge badge-\${item.urgency}">\${item.urgency}</span>
              </div>
            </div>
            <div class="feedback-content">\${item.content}</div>
            <div class="feedback-summary">AI Summary: \${item.summary}</div>
            <div class="themes">
              \${themes.map(theme => \`<span class="theme-tag">\${theme}</span>\`).join('')}
            </div>
          </div>
        \`;
      }).join('');
    }

    // Display insights
    function displayInsights(insights) {
      // Update stats
      const total = feedbackData.length;
      document.getElementById('totalFeedback').textContent = total;
      
      const positiveCount = insights.sentiment?.find(s => s.sentiment === 'positive')?.count || 0;
      const positivePercent = total > 0 ? Math.round((positiveCount / total) * 100) : 0;
      document.getElementById('positivePercent').textContent = positivePercent + '%';
      
      const highUrgency = insights.urgency?.find(u => u.urgency === 'high')?.count || 0;
      document.getElementById('highUrgency').textContent = highUrgency;

      // Display themes chart
      const themesContainer = document.getElementById('themesChart');
      const topThemes = insights.topThemes || [];
      
      if (topThemes.length === 0) {
        themesContainer.innerHTML = '<div class="loading">No themes yet.</div>';
        return;
      }

      const maxCount = Math.max(...topThemes.map(t => t.count));
      themesContainer.innerHTML = topThemes.map(item => \`
        <div class="bar">
          <div class="bar-label">\${item.theme}</div>
          <div class="bar-fill" style="width: \${(item.count / maxCount) * 100}%">
            \${item.count}
          </div>
        </div>
      \`).join('');
    }

    // Submit feedback
    document.getElementById('feedbackForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const submitBtn = document.getElementById('submitBtn');
      const successMessage = document.getElementById('successMessage');
      
      submitBtn.disabled = true;
      submitBtn.textContent = 'Analyzing...';
      successMessage.style.display = 'none';

      const formData = {
        source: document.getElementById('source').value,
        email: document.getElementById('email').value,
        content: document.getElementById('content').value
      };

      try {
        const response = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });

        const result = await response.json();
        
        if (result.success) {
          successMessage.textContent = '✅ Feedback analyzed and submitted successfully!';
          successMessage.style.display = 'block';
          document.getElementById('feedbackForm').reset();
          
          // Reload data
          await loadData();
        } else {
          alert('Error: ' + (result.error || 'Unknown error'));
        }
      } catch (error) {
        alert('Error submitting feedback: ' + error.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Analyze & Submit';
      }
    });

    // Initial load
    loadData();

    // Refresh every 30 seconds
    setInterval(loadData, 30000);
  </script>
</body>
</html>`;
}