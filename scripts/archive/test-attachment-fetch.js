#!/usr/bin/env node

import fetch from 'node-fetch';
import https from 'https';
import http from 'http';
import { URL } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const AGENTMAIL_API_KEY = process.env.AGENTMAIL_API_KEY || '6284e52bf96636cf6c709860ceb50ade38389ecb1c21b958c6f0b216de7b8e23';

// Test fetching an attachment using different methods
async function testAttachmentFetch() {
  // Use the attachment from the recent email
  const url = 'https://api.agentmail.to/v0/inboxes/siftmail@agentmail.to/threads/fa29ca58-50b6-4cfe-8a74-adffc87002ea/attachments/2e552f9f-fca8-456a-b3f6-51881ea4b294';
  
  console.log('🔍 Testing attachment fetch methods...\n');
  
  // Method 1: node-fetch with explicit redirect following
  console.log('1️⃣ Testing node-fetch with redirect: follow...');
  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      },
      redirect: 'follow',
      follow: 20 // Maximum redirects
    });
    
    console.log('   Status:', response.status);
    console.log('   Headers:', Object.fromEntries(response.headers.entries()));
    
    if (response.ok) {
      const buffer = await response.buffer();
      console.log('   ✅ Success! Downloaded', buffer.length, 'bytes');
    } else {
      const text = await response.text();
      console.log('   ❌ Failed with body:', text.substring(0, 200));
    }
  } catch (error) {
    console.log('   ❌ Error:', error.message);
  }
  
  console.log('\n2️⃣ Testing node-fetch with manual redirect handling...');
  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      },
      redirect: 'manual' // Don't follow redirects automatically
    });
    
    console.log('   Initial status:', response.status);
    
    if (response.status === 302 || response.status === 301) {
      const location = response.headers.get('location');
      console.log('   Redirect to:', location);
      
      // Follow the redirect manually
      const redirectResponse = await fetch(location, {
        redirect: 'follow'
      });
      
      console.log('   Redirect status:', redirectResponse.status);
      
      if (redirectResponse.ok) {
        const buffer = await redirectResponse.buffer();
        console.log('   ✅ Success! Downloaded', buffer.length, 'bytes via redirect');
      } else {
        const text = await redirectResponse.text();
        console.log('   ❌ Redirect failed with:', text.substring(0, 200));
      }
    }
  } catch (error) {
    console.log('   ❌ Error:', error.message);
  }
  
  console.log('\n3️⃣ Testing with native https module...');
  await new Promise((resolve) => {
    const parsedUrl = new URL(url);
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      }
    };
    
    https.get(options, (res) => {
      console.log('   Status:', res.statusCode);
      console.log('   Headers:', res.headers);
      
      if (res.statusCode === 302 || res.statusCode === 301) {
        const location = res.headers.location;
        console.log('   Redirect to:', location);
        
        // Follow redirect
        https.get(location, (redirectRes) => {
          console.log('   Redirect status:', redirectRes.statusCode);
          
          let data = [];
          redirectRes.on('data', chunk => data.push(chunk));
          redirectRes.on('end', () => {
            const buffer = Buffer.concat(data);
            console.log('   ✅ Downloaded', buffer.length, 'bytes via redirect');
            resolve();
          });
        }).on('error', (err) => {
          console.log('   ❌ Redirect error:', err.message);
          resolve();
        });
      } else {
        let data = [];
        res.on('data', chunk => data.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(data);
          if (res.statusCode === 200) {
            console.log('   ✅ Downloaded', buffer.length, 'bytes directly');
          } else {
            console.log('   ❌ Failed with body:', buffer.toString().substring(0, 200));
          }
          resolve();
        });
      }
    }).on('error', (err) => {
      console.log('   ❌ Error:', err.message);
      resolve();
    });
  });
  
  console.log('\n4️⃣ Testing with axios (alternative HTTP client)...');
  try {
    const axios = (await import('axios')).default;
    const response = await axios.get(url, {
      headers: {
        'Authorization': `Bearer ${AGENTMAIL_API_KEY}`
      },
      maxRedirects: 5,
      responseType: 'arraybuffer'
    });
    
    console.log('   Status:', response.status);
    console.log('   ✅ Success! Downloaded', response.data.length, 'bytes');
  } catch (error) {
    console.log('   ❌ Error:', error.message);
    if (error.response) {
      console.log('   Response status:', error.response.status);
      console.log('   Response data:', error.response.data?.toString?.().substring(0, 200));
    }
  }
}

testAttachmentFetch().catch(console.error);