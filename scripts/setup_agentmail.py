#\!/usr/bin/env python3
"""
AgentMail Setup Script for Sift

This script sets up the AgentMail inbox and webhook for receiving emails.
First, create a virtual environment and install agentmail:

python3 -m venv venv
source venv/bin/activate
pip install agentmail python-dotenv

Then run this script:
python scripts/setup_agentmail.py
"""

import os
import sys
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Your AgentMail API key
AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23"

try:
    from agentmail import AgentMail
except ImportError:
    print("❌ AgentMail SDK not installed!")
    print("\nTo install:")
    print("1. python3 -m venv venv")
    print("2. source venv/bin/activate")
    print("3. pip install agentmail")
    print("4. python scripts/setup_agentmail.py")
    sys.exit(1)

def setup_agentmail():
    print("🚀 Setting up AgentMail for Sift...")
    
    try:
        # Initialize the client
        client = AgentMail(api_key=AGENTMAIL_API_KEY)
        
        # Check if inbox already exists
        print("\n📧 Checking existing inboxes...")
        try:
            inboxes_response = client.inboxes.list()
            # Handle different response types
            if hasattr(inboxes_response, 'data'):
                inboxes = inboxes_response.data
            elif isinstance(inboxes_response, list):
                inboxes = inboxes_response
            else:
                inboxes = [inboxes_response] if inboxes_response else []
                
            print(f"Found {len(inboxes)} existing inbox(es)")
        except Exception as e:
            print(f"Could not list inboxes: {e}")
            inboxes = []
        
        sift_inbox = None
        for inbox in inboxes:
            # Handle different inbox object types
            inbox_name = getattr(inbox, 'name', None) or getattr(inbox, 'address', '').split('@')[0]
            inbox_email = getattr(inbox, 'email', None) or getattr(inbox, 'address', None)
            
            if inbox_name == 'sift' or inbox_email == 'sift@agentmail.to':
                sift_inbox = inbox
                print(f"✅ Found existing inbox: {inbox_email}")
                break
        
        # Create inbox if it doesn't exist
        if not sift_inbox:
            print("📧 Creating new inbox: sift@agentmail.to")
            sift_inbox = client.inboxes.create(name='sift')
            print(f"✅ Created inbox: {sift_inbox.email}")
        
        # Set up webhook
        print("\n🔗 Setting up webhook...")
        
        # Get your webhook URL
        print("\nChoose webhook URL option:")
        print("1. Local development with ngrok (e.g., https://abc123.ngrok.io)")
        print("2. Production URL (e.g., https://sift.is)")
        
        choice = input("\nEnter choice (1 or 2): ")
        
        if choice == '1':
            ngrok_url = input("Enter your ngrok URL (without path): ")
            webhook_url = f"{ngrok_url}/webhook/agentmail"
        else:
            domain = input("Enter your domain (e.g., sift.is): ")
            webhook_url = f"https://{domain}/webhook/agentmail"
        
        # List existing webhooks
        webhooks = client.webhooks.list()
        
        # Check if webhook already exists
        existing_webhook = None
        for webhook in webhooks:
            if webhook.url == webhook_url:
                existing_webhook = webhook
                print(f"✅ Webhook already exists: {webhook.url}")
                break
        
        # Create webhook if it doesn't exist
        if not existing_webhook:
            webhook = client.webhooks.create(
                url=webhook_url,
                events=['message.received'],
                inbox_id=sift_inbox.id
            )
            print(f"✅ Created webhook: {webhook.url}")
        
        print("\n" + "="*50)
        print("✅ AgentMail Setup Complete!")
        print("="*50)
        print(f"\n📧 Email Address: sift@agentmail.to")
        print(f"🔗 Webhook URL: {webhook_url}")
        print("\nYou can now:")
        print("1. Send an invoice email to: sift@agentmail.to")
        print("2. Check your dashboard at: http://localhost:5174")
        print("\nMake sure your server is running: npm run dev")
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        print("\nTroubleshooting:")
        print("1. Check your API key is correct")
        print("2. Make sure you have internet connection")
        print("3. Contact support@agentmail.to if issues persist")

if __name__ == "__main__":
    setup_agentmail()