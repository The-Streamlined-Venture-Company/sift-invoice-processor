#!/usr/bin/env python3
"""
Update AgentMail webhook URL for local testing with ngrok

Usage:
1. Start ngrok: ngrok http 3001
2. Run this script: python scripts/update-webhook.py
3. Enter your ngrok URL when prompted
"""

from agentmail import AgentMail

AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23"

def main():
    client = AgentMail(api_key=AGENTMAIL_API_KEY)
    
    # List current webhooks
    print("🔍 Checking current webhooks...")
    webhooks = client.webhooks.list()
    
    if not webhooks.webhooks:
        print("❌ No webhooks found. Run setup_agentmail_final.py first!")
        return
    
    # Get the first webhook
    webhook = webhooks.webhooks[0]
    print(f"Current webhook URL: {webhook.url}")
    
    # Get new URL
    print("\nEnter your ngrok HTTPS URL (e.g., https://abc123.ngrok.io)")
    print("Or press Enter to keep current URL")
    new_url = input("New URL: ").strip()
    
    if new_url:
        # Delete old webhook
        print(f"\n🗑️  Deleting old webhook...")
        client.webhooks.delete(webhook_id=webhook.id)
        
        # Create new webhook with ngrok URL
        full_url = f"{new_url}/webhook/agentmail"
        print(f"📡 Creating new webhook: {full_url}")
        
        new_webhook = client.webhooks.create(
            url=full_url,
            event_types=['message.received'],
            inbox_ids=['pleasantmother183@agentmail.to']
        )
        
        print(f"✅ Webhook updated successfully!")
        print(f"\n📧 Ready to receive emails at: pleasantmother183@agentmail.to")
        print(f"🔗 Webhook URL: {full_url}")
    else:
        print("No changes made.")

if __name__ == "__main__":
    main()