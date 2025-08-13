/**
 * Quick Mistral API test
 */

import { Mistral } from '@mistralai/mistralai';
import dotenv from 'dotenv';

dotenv.config();

async function quickTest() {
  const client = new Mistral({
    apiKey: process.env.MISTRAL_API_KEY
  });
  
  console.log('Testing Mistral API...');
  
  try {
    // Test 1: Basic text completion
    console.log('\n1️⃣ Testing basic text completion...');
    const textResponse = await client.chat.complete({
      model: 'mistral-small-latest',
      messages: [
        {
          role: 'user',
          content: 'What is 2+2?'
        }
      ],
      max_tokens: 50
    });
    
    console.log('✅ Text response:', textResponse.choices[0].message.content);
    
    // Test 2: Vision capability test with a simple image URL
    console.log('\n2️⃣ Testing vision capability...');
    const visionResponse = await client.chat.complete({
      model: 'pixtral-12b-latest',  // Try the smaller model first
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'What do you see in this image?'
            },
            {
              type: 'image_url',
              imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Gfp-wisconsin-madison-the-nature-boardwalk.jpg/320px-Gfp-wisconsin-madison-the-nature-boardwalk.jpg'
            }
          ]
        }
      ],
      max_tokens: 100
    });
    
    console.log('✅ Vision response:', visionResponse.choices[0].message.content);
    
    console.log('\n✅ All tests passed! Mistral is working correctly.');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
    }
  }
}

quickTest();