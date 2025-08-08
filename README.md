# 🎯 Sift - AI-Powered Invoice Processing on Autopilot

<p align="center">
  <img src="https://img.shields.io/badge/Status-Beta-yellow" alt="Status">
  <img src="https://img.shields.io/badge/License-MIT-blue" alt="License">
  <img src="https://img.shields.io/badge/Node-18+-green" alt="Node">
  <img src="https://img.shields.io/badge/React-18.2-61dafb" alt="React">
  <img src="https://img.shields.io/badge/AI-GPT--4-purple" alt="AI">
</p>

Transform your invoice processing workflow with AI. Forward invoices to your Sift inbox, and watch as they're automatically extracted and added to your Google Sheets - no manual data entry required.

## ✨ Features

- 📧 **Smart Email Reception** - Unique inbox via AgentMail for each user
- 🤖 **AI-Powered Extraction** - OpenAI GPT-4 extracts vendor, amounts, dates, line items
- 📊 **Google Sheets Integration** - Automatic spreadsheet population
- 📈 **Real-time Dashboard** - Monitor processing status and statistics
- 🎯 **High Accuracy** - 85-95% confidence on standard invoices
- 🔒 **Secure & Private** - Your data stays yours, encrypted and protected

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Supabase account (free tier works)
- OpenAI API key
- Google Cloud account (for Sheets API)
- AgentMail API key

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/sift.git
cd sift
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment**
```bash
cp .env.example .env
# Edit .env with your API keys
```

4. **Set up database**
```bash
# Run SQL from supabase/migrations/ in Supabase dashboard
# Or use Supabase CLI:
supabase db push --linked
```

5. **Start development server**
```bash
npm run dev
# App runs on http://localhost:5174
```

### Quick Configuration

Add these to your `.env`:
```env
# Already configured in your .env:
SUPABASE_URL=https://aezscqqitpruxopmzepb.supabase.co
SUPABASE_ANON_KEY=your_key
OPENAI_API_KEY=sk-proj-...
AGENTMAIL_API_KEY=6284e52b...

# Still needed:
GOOGLE_SERVICE_ACCOUNT_PATH=./google-service-account.json
```

## 📚 Documentation

### Core Documentation
- **[User Manual](./docs/USER-MANUAL.md)** - Complete guide for end users
- **[Architecture](./docs/ARCHITECTURE.md)** - Technical architecture & design

### Setup & Integration Guides
- **[Activation Checklist](./docs/guides/ACTIVATION_CHECKLIST.md)** - Step-by-step setup
- **[AgentMail Setup](./docs/guides/AGENTMAIL_SETUP.md)** - Email forwarding configuration
- **[API Documentation](./docs/guides/API.md)** - REST API reference (coming soon)

## 🏗️ Project Structure

```
sift/
├── src/
│   ├── pages/          # React page components
│   ├── components/     # Reusable UI components
│   ├── api/           # Backend API routes
│   ├── services/      # Business logic (AI, Sheets, etc.)
│   └── utils/         # Helper functions
├── scripts/           # Utility scripts
├── server.js         # Express server
└── vite.config.js    # Frontend build config
```

## 🎯 How It Works

1. **Forward Invoice** → Send invoice emails to your unique Sift inbox
2. **AI Processing** → GPT-4 extracts structured data automatically
3. **Sheet Update** → Data appears in your Google Sheets instantly
4. **Monitor Dashboard** → Track processing status and review extractions

## 🛠️ Technology Stack

- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Node.js + Express
- **Database**: Supabase (PostgreSQL)
- **AI**: OpenAI GPT-4
- **Email**: AgentMail webhooks
- **Sheets**: Google Sheets API

## 📦 Available Scripts

```bash
npm run dev          # Start development server
npm run build       # Build for production
npm run preview     # Preview production build
npm test            # Run tests (coming soon)
```

## 🔧 Configuration

### Required API Keys

| Service | Purpose | Get it from |
|---------|---------|-------------|
| Supabase | Database & Auth | [supabase.com](https://supabase.com) |
| OpenAI | AI Processing | [platform.openai.com](https://platform.openai.com) |
| AgentMail | Email Reception | [agentmail.to](https://agentmail.to) |
| Google | Sheets Integration | [console.cloud.google.com](https://console.cloud.google.com) |

### Environment Variables

See [.env.example](./.env.example) for all required variables.

## 🚢 Deployment

### Option 1: Vercel (Recommended)
```bash
npm run build
vercel
```

### Option 2: Traditional Hosting
- Frontend: Deploy `dist/` to any static host
- Backend: Deploy to Railway, Render, or similar

### Option 3: Docker (Coming Soon)
```bash
docker-compose up
```

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

### Development Workflow
1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## 📈 Roadmap

### Phase 1 (Current) ✅
- Basic invoice processing
- Dashboard interface
- Google Sheets integration

### Phase 2 (Q2 2025)
- Real-time processing updates
- Custom extraction templates
- Receipt processing
- QuickBooks/Xero integration

### Phase 3 (Q3 2025)
- Team collaboration
- Mobile app
- Advanced analytics
- Webhook API for integrations

## 🐛 Known Issues

- PDF password protection not supported
- Large attachments (>10MB) may timeout
- Some non-standard invoice formats need manual review

## 💬 Support

- **Documentation**: See `/docs` folder
- **Issues**: [GitHub Issues](https://github.com/yourusername/sift/issues)
- **Email**: support@sift.is
- **Discord**: Coming soon

## 📄 License

This project is licensed under the MIT License - see [LICENSE](./LICENSE) file for details.

## 🙏 Acknowledgments

- OpenAI for GPT-4 API
- Supabase for database infrastructure
- AgentMail for email forwarding
- The open-source community

## 🔒 Security

- All data encrypted in transit (HTTPS)
- Database encryption at rest
- JWT-based authentication
- Row-level security on all tables
- No data sharing with third parties

For security issues, please email security@sift.is

## 🎨 Design Philosophy

Sift follows a warm, minimalist design inspired by Notion:
- Clean, spacious layouts
- Subtle shadows and rounded corners
- Focus on content over chrome
- No purple colors (by design choice)

---

<p align="center">
  Built with ❤️ by the Sift Team
  <br>
  <a href="https://sift.is">sift.is</a> • <a href="https://twitter.com/siftapp">Twitter</a> • <a href="https://discord.gg/sift">Discord</a>
</p>