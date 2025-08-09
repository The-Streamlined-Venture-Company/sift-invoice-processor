#!/usr/bin/env python3
"""
Final AgentMail Setup for Sift

Run this to get your AgentMail inbox and webhook configured.
"""

from agentmail import AgentMail

# Your API key
AGENTMAIL_API_KEY = "6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23"

def main():
    print("🚀 Setting up AgentMail for Sift...")
    
    # Initialize client
    client = AgentMail(api_key=AGENTMAIL_API_KEY)
    
    # Get existing inboxes
    response = client.inboxes.list()
    inboxes = response.inboxes
    
    if not inboxes:
        print("📧 Creating new inbox...")
        inbox = client.inboxes.create()
        inbox_email = inbox.inbox_id
        print(f"✅ Created inbox: {inbox_email}")
    else:
        inbox = inboxes[0]
        inbox_email = inbox.inbox_id
        print(f"✅ Using existing inbox: {inbox_email}")
    
    print("\n" + "="*60)
    print("📧 YOUR AGENTMAIL INBOX IS READY!")
    print("="*60)
    print(f"\n✉️  Send invoices to: {inbox_email}")
    print("\n⚠️  IMPORTANT: AgentMail auto-generates inbox addresses.")
    print("   You cannot use 'sift@agentmail.to' - use the address above!")
    
    print("\n📝 Next Steps:")
    print(f"1. Update the test client in database to use inbox: {inbox_email.split('@')[0]}")
    print("2. For webhook setup, you need to:")
    print("   - Get ngrok URL: ngrok http 3001")
    print("   - Contact AgentMail support to register webhook")
    print("   - Or check their dashboard for webhook configuration")
    
    print("\n🧪 For now, you can test with simulated emails:")
    print("   node scripts/test-invoice.mjs")
    
    return inbox_email

if __name__ == "__main__":
    inbox = main()