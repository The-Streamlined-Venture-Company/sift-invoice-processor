#!/bin/bash

echo "🔄 Quick AgentMail Webhook Update"
echo "================================="
echo ""
echo "Make sure ngrok is running: ngrok http 3001"
echo ""
read -p "Enter your ngrok HTTPS URL (e.g., https://abc123.ngrok.io): " NGROK_URL

if [ -z "$NGROK_URL" ]; then
    echo "❌ No URL provided"
    exit 1
fi

echo ""
echo "Updating webhook to: $NGROK_URL/webhook/agentmail"
echo ""

source venv/bin/activate 2>/dev/null || true

python3 << EOF
from agentmail import AgentMail

client = AgentMail(api_key='6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23')

# Delete existing webhooks
webhooks = client.webhooks.list()
for w in webhooks.webhooks:
    try:
        client.webhooks.delete(webhook_id=w.webhook_id if hasattr(w, 'webhook_id') else w.id)
        print(f"Deleted old webhook: {w.url}")
    except:
        pass

# Create new webhook
webhook = client.webhooks.create(
    url=f"$NGROK_URL/webhook/agentmail",
    event_types=['message.received'],
    inbox_ids=['siftmail@agentmail.to']
)

print(f"✅ Webhook updated successfully!")
print(f"")
print(f"📧 Now send an invoice email to: siftmail@agentmail.to")
print(f"🔗 Webhook is listening at: $NGROK_URL/webhook/agentmail")
print(f"")
print(f"The email should appear in your dashboard within seconds!")
EOF