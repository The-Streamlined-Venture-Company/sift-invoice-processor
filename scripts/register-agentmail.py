#!/usr/bin/env python3
"""
Register AgentMail webhook for Sift
Run this to start receiving emails at sift@agentmail.to
"""

import requests
import json
import os
from dotenv import load_dotenv

load_dotenv()

# Your AgentMail API key
AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23"
WEBHOOK_SECRET = os.getenv("AGENTMAIL_WEBHOOK_SECRET", "sift_webhook_secret_2025")

def register_webhook():
    """Register webhook with AgentMail"""
    
    # For local development with ngrok
    print("=" * 50)
    print("AGENTMAIL WEBHOOK SETUP")
    print("=" * 50)
    
    print("\nFor LOCAL TESTING:")
    print("1. Install ngrok: brew install ngrok")
    print("2. Run: ngrok http 3001")
    print("3. Copy the HTTPS URL (e.g., https://abc123.ngrok.io)")
    print("4. Enter it below:")
    
    webhook_url = input("\nEnter your webhook URL (or 'skip' for production): ").strip()
    
    if webhook_url.lower() == 'skip':
        webhook_url = "https://sift.is/webhook/agentmail"
        print(f"Using production URL: {webhook_url}")
    else:
        webhook_url = f"{webhook_url}/webhook/agentmail"
        print(f"Using development URL: {webhook_url}")
    
    # AgentMail API endpoint (adjust based on their docs)
    api_url = "https://api.agentmail.to/v1/webhooks"
    
    headers = {
        "Authorization": f"Bearer {AGENTMAIL_API_KEY}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "inbox": "sift",
        "url": webhook_url,
        "events": ["email.received"],
        "secret": WEBHOOK_SECRET
    }
    
    print(f"\nRegistering webhook...")
    print(f"Inbox: sift@agentmail.to")
    print(f"URL: {webhook_url}")
    
    try:
        response = requests.post(api_url, headers=headers, json=payload)
        
        if response.status_code in [200, 201]:
            print("\n✅ Webhook registered successfully!")
            print(json.dumps(response.json(), indent=2))
        else:
            print(f"\n❌ Failed to register webhook")
            print(f"Status: {response.status_code}")
            print(f"Response: {response.text}")
            
    except Exception as e:
        print(f"\n❌ Error: {e}")
        print("\nNote: You may need to check AgentMail's API documentation")
        print("or contact their support for the correct endpoint.")
    
    print("\n" + "=" * 50)
    print("Next step: Send a test email to sift@agentmail.to")
    print("=" * 50)

if __name__ == "__main__":
    register_webhook()