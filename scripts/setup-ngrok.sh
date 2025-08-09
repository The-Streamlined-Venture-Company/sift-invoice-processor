#!/bin/bash

echo "🔧 Setting up ngrok for AgentMail webhook..."

# Add your ngrok authtoken (get it from https://dashboard.ngrok.com/get-started/your-authtoken)
read -p "Enter your ngrok authtoken: " NGROK_TOKEN
ngrok config add-authtoken $NGROK_TOKEN

# Start ngrok tunnel
echo "📡 Starting ngrok tunnel on port 3001..."
ngrok http 3001 &

sleep 3

# Get the public URL
echo "📋 Your ngrok URL will appear at: http://localhost:4040"
echo ""
echo "Once you have the HTTPS URL (e.g., https://abc123.ngrok.io):"
echo "1. Go to AgentMail dashboard"
echo "2. Register webhook URL: https://YOUR-NGROK-URL.ngrok.io/webhook/agentmail"
echo "3. Set webhook secret: sift_webhook_secret_2025"
echo ""
echo "Then send an invoice email to: sift@agentmail.to"