#!/usr/bin/env python3
"""
Setup AgentMail for Sift
This script configures the AgentMail inbox and webhook for receiving invoices
"""

import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23"
WEBHOOK_SECRET = os.getenv("AGENTMAIL_WEBHOOK_SECRET", "sift_webhook_secret_2025")

def setup_agentmail():
    """Setup AgentMail inbox and webhook"""
    
    # Note: Replace this with actual AgentMail Python SDK when available
    # Example implementation:
    """
    from agentmail import AgentMail
    
    # Initialize client
    client = AgentMail(api_key=AGENTMAIL_API_KEY)
    
    # Check if inbox exists, or create it
    try:
        inbox = client.inboxes.get(username="sift")
        print(f"✅ Inbox already exists: sift@agentmail.to")
    except:
        # Create inbox if it doesn't exist
        inbox = client.inboxes.create(
            username="sift",
            display_name="Sift",
            domain="agentmail.to"
        )
        print(f"✅ Created inbox: sift@agentmail.to")
    
    # Set up webhook
    webhook_url = "https://sift.is/webhook/agentmail"
    
    # For local development, use ngrok or similar:
    # webhook_url = "https://your-ngrok-url.ngrok.io/webhook/agentmail"
    
    webhook = client.webhooks.create(
        inbox_id=inbox.id,
        url=webhook_url,
        events=["email.received"],
        secret=WEBHOOK_SECRET
    )
    
    print(f"✅ Webhook configured: {webhook_url}")
    print(f"📧 Forward invoices to: sift@agentmail.to")
    """
    
    print("=" * 50)
    print("AgentMail Setup Information")
    print("=" * 50)
    print(f"API Key: {AGENTMAIL_API_KEY[:10]}...")
    print(f"Inbox: sift@agentmail.to")
    print(f"Webhook Secret: {WEBHOOK_SECRET}")
    print("\nFor production:")
    print("  Webhook URL: https://sift.is/webhook/agentmail")
    print("\nFor local development:")
    print("  1. Install ngrok: brew install ngrok")
    print("  2. Run: ngrok http 3001")
    print("  3. Use the ngrok URL for webhook")
    print("=" * 50)

if __name__ == "__main__":
    setup_agentmail()