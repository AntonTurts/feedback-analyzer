/**
 * Mock Data Generator
 * Use this to populate your database with sample feedback for testing
 */

const mockFeedback = [
  {
    source: "support",
    content: "The Workers dashboard is confusing. I couldn't figure out how to bind my D1 database to my Worker. The UI should be more intuitive.",
    email: "developer@example.com"
  },
  {
    source: "discord",
    content: "Just deployed my first Worker and it was incredibly fast! The deployment took less than 10 seconds. Amazing platform!",
    email: "happy@customer.com"
  },
  {
    source: "github",
    content: "Documentation for Workers AI is incomplete. There's no clear example of how to use the Llama model with streaming responses.",
    email: "frustrated@dev.com"
  },
  {
    source: "twitter",
    content: "The D1 database query performance is excellent! Way better than I expected for a serverless SQL database.",
    email: null
  },
  {
    source: "email",
    content: "URGENT: Our Workers are experiencing intermittent 500 errors during peak traffic. This is affecting our production services.",
    email: "urgent@business.com"
  },
  {
    source: "forum",
    content: "Can we get better error messages in Wrangler? When deployment fails, it's hard to understand what went wrong.",
    email: "community@member.com"
  },
  {
    source: "support",
    content: "The pricing page doesn't clearly explain what happens when we exceed the free tier limits. More transparency would be helpful.",
    email: "concerned@startup.com"
  },
  {
    source: "discord",
    content: "Workers KV is perfect for our use case! We're caching API responses and seeing huge performance improvements.",
    email: "impressed@company.com"
  },
  {
    source: "github",
    content: "The Wrangler CLI documentation needs more real-world examples. The basic tutorials are good but advanced use cases are unclear.",
    email: null
  },
  {
    source: "twitter",
    content: "Just tried Workers AI and the response time is incredible. Running LLMs at the edge is a game changer!",
    email: "excited@ai-company.com"
  }
];

// Function to submit all mock feedback
async function submitMockData(baseUrl) {
  console.log('Submitting mock feedback data...\n');
  
  for (let i = 0; i < mockFeedback.length; i++) {
    const feedback = mockFeedback[i];
    console.log(`Submitting ${i + 1}/${mockFeedback.length}: ${feedback.source} - ${feedback.content.substring(0, 50)}...`);
    
    try {
      const response = await fetch(`${baseUrl}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(feedback)
      });
      
      const result = await response.json();
      if (result.success) {
        console.log(`✅ Success - Sentiment: ${result.analysis.sentiment}, Urgency: ${result.analysis.urgency}`);
      } else {
        console.log(`❌ Failed: ${result.error}`);
      }
    } catch (error) {
      console.log(`❌ Error: ${error.message}`);
    }
    
    // Small delay to avoid overwhelming the API
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n✅ Mock data submission complete!');
}

// Get base URL from command line or use default
const baseUrl = process.argv[2] || 'http://localhost:8787';
console.log(`Using base URL: ${baseUrl}\n`);

submitMockData(baseUrl);