# 📊 Google Sheets Integration Setup

## Quick Setup (10 minutes)

### Step 1: Create Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Click "Select a project" → "New Project"
3. Name it "Sift" and create

### Step 2: Enable Google Sheets API
1. In your project, go to "APIs & Services" → "Library"
2. Search for "Google Sheets API"
3. Click and press "Enable"

### Step 3: Create Service Account
1. Go to "APIs & Services" → "Credentials"
2. Click "Create Credentials" → "Service Account"
3. Fill in:
   - Name: `sift-service`
   - ID: `sift-service` (auto-generated)
   - Description: "Sift invoice processing service"
4. Click "Create and Continue"
5. Skip role selection (click "Continue")
6. Click "Done"

### Step 4: Generate JSON Key
1. Click on your new service account
2. Go to "Keys" tab
3. Click "Add Key" → "Create New Key"
4. Choose "JSON" format
5. Click "Create" - file downloads automatically
6. **Save as `google-service-account.json` in your Sift root folder**

### Step 5: Get Service Account Email
1. Go back to service account details
2. Copy the email (looks like: `sift-service@your-project.iam.gserviceaccount.com`)
3. Save this for the next step

### Step 6: Share Your Google Sheet
1. Open Google Sheets
2. Create a new sheet or open existing one
3. Click "Share" button
4. Paste the service account email
5. Set permission to "Editor"
6. Uncheck "Notify people"
7. Click "Share"

### Step 7: Get Sheet ID
1. Look at your sheet URL:
   ```
   https://docs.google.com/spreadsheets/d/SHEET_ID_HERE/edit
   ```
2. Copy the SHEET_ID part
3. Add to your `.env`:
   ```
   DEFAULT_GOOGLE_SHEET_ID=your_sheet_id_here
   ```

## Testing the Integration

Run this test script:

```javascript
// test-sheets.js
import { addToGoogleSheet } from './src/services/googleSheetsService.js';

const testData = {
  vendor: "Test Company",
  invoice_number: "TEST-001",
  date: "2024-01-15",
  total: 100.00
};

addToGoogleSheet('your_sheet_id', testData)
  .then(() => console.log('✅ Sheet updated!'))
  .catch(err => console.error('❌ Error:', err));
```

## Troubleshooting

### "Permission denied" error
- Make sure you shared the sheet with the service account email
- Check that permission is set to "Editor" not "Viewer"

### "File not found" error  
- Ensure `google-service-account.json` is in project root
- Check the path in `.env` is correct

### "API not enabled" error
- Go back to Google Cloud Console
- Make sure Google Sheets API is enabled for your project

## Security Notes
- Never commit `google-service-account.json` to git
- It's already in `.gitignore`
- For production, use environment variables for the JSON content