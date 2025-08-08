# Streamlined Sift - AI-Powered Document Processing

An intelligent document processing service that automatically extracts data from invoices and adds it to Google Sheets using AI.

## Features

- 📧 **AgentMail Integration** - Receive forwarded emails automatically
- 🤖 **AI-Powered Extraction** - Uses Anthropic's Claude to extract invoice data
- 📊 **Google Sheets Sync** - Automatically adds data to your spreadsheets
- 🎨 **Customizable Processing** - Configure AI extraction rules and sheet layouts
- 📈 **Real-time Dashboard** - Monitor processing status and analytics
- 🔒 **Secure Authentication** - Powered by Supabase Auth

## Tech Stack

- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Node.js + Express
- **Database**: Supabase (PostgreSQL)
- **AI**: Anthropic Claude API
- **Email**: AgentMail API
- **Spreadsheets**: Google Sheets API

## Prerequisites

- Node.js 18+ and npm
- Supabase account
- Anthropic API key
- Google Cloud account with Sheets API enabled
- AgentMail account (optional for email forwarding)

## Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/streamlined-sift.git
cd streamlined-sift
```

### 2. Database Setup (Supabase)

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Run the SQL commands in `supabase-schema.sql` in your Supabase SQL editor
3. Copy your Supabase URL and keys for the environment variables

### 3. Google Sheets API Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing
3. Enable Google Sheets API
4. Create a service account and download the JSON key
5. Save the JSON key as `google-service-account.json` in the backend folder

### 4. Backend Setup

```bash
cd backend
npm install

# Create .env file based on .env.example
cp .env.example .env

# Edit .env with your credentials
nano .env
```

Required environment variables:
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_ANON_KEY` - Supabase anonymous key
- `SUPABASE_SERVICE_KEY` - Supabase service key
- `ANTHROPIC_API_KEY` - Your Anthropic API key
- `AGENTMAIL_WEBHOOK_SECRET` - AgentMail webhook secret
- `GOOGLE_SERVICE_ACCOUNT_PATH` - Path to Google service account JSON

Start the backend:
```bash
npm run dev
```

### 5. Frontend Setup

```bash
cd ../frontend
npm install

# Create .env file
cp .env.example .env

# Edit .env with your Supabase credentials
nano .env
```

Required environment variables:
- `VITE_SUPABASE_URL` - Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous key

Start the frontend:
```bash
npm run dev
```

### 6. AgentMail Setup (Optional)

1. Create an AgentMail account
2. Set up email forwarding to your AgentMail inbox
3. Configure webhook to point to: `https://your-backend-url/webhook/agentmail`
4. Add webhook secret to your backend `.env` file

## Usage

1. **Register an Account**: Navigate to `http://localhost:5173/register`
2. **Configure AI Settings**: Customize extraction rules and confidence thresholds
3. **Set Up Google Sheets**: Add your Google Sheet ID in Sheet Designer
4. **Forward Invoices**: Send invoices to your AgentMail address
5. **Monitor Processing**: View real-time updates in the dashboard

## Project Structure

```
streamlined-sift/
├── frontend/               # React dashboard
│   ├── src/
│   │   ├── components/    # Reusable components
│   │   ├── pages/        # Page components
│   │   └── utils/        # Utilities
│   └── package.json
├── backend/               # Express API server
│   ├── src/
│   │   ├── routes/       # API routes
│   │   ├── services/     # Business logic
│   │   ├── middleware/   # Express middleware
│   │   └── utils/        # Utilities
│   └── package.json
└── supabase-schema.sql   # Database schema
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/session` - Get current session

### Client Management
- `GET /api/clients/:id` - Get client details
- `GET /api/clients/:id/emails` - List processed emails
- `PUT /api/clients/:id/ai-config` - Update AI configuration
- `PUT /api/clients/:id/sheet-config` - Update sheet configuration
- `POST /api/clients/:id/reprocess` - Reprocess an email

### Webhooks
- `POST /webhook/agentmail` - AgentMail webhook endpoint

## Development

### Running Tests
```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

### Building for Production
```bash
# Backend
cd backend
npm run build

# Frontend
cd frontend
npm run build
```

## Deployment

### Backend (Railway/Render)
1. Connect your GitHub repository
2. Set environment variables
3. Deploy with `npm start`

### Frontend (Vercel/Netlify)
1. Connect your GitHub repository
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Add environment variables

## Security Considerations

- All API endpoints require authentication (except webhooks)
- Webhook signatures are verified
- Sensitive data is encrypted in the database
- API rate limiting is enabled
- CORS is configured for production domains

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions, please open a GitHub issue or contact support@streamlinedsift.com