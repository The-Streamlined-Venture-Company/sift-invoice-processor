import express from 'express';
import { supabase } from '../utils/supabaseServer.js';

// Use global logger if available, otherwise use console
const logger = global.logger || console;

const router = express.Router();

// Get custom fields configuration
router.get('/custom-fields', async (req, res) => {
  try {
    logger.info('GET /api/settings/custom-fields - Fetching custom fields');
    
    // For now, we'll use a default client
    // In production, this would use auth to get the specific client
    const { data: client, error } = await supabase
      .from('clients')
      .select('id, custom_fields')
      .limit(1)
      .single();
    
    if (error) {
      logger.error('Error fetching client:', error);
      throw error;
    }
    
    logger.debug('Client data:', { client });
    
    // Get custom_fields directly from the column
    const customFields = client?.custom_fields || [];
    
    logger.debug('Returning custom fields:', { customFields });
    
    res.json({
      success: true,
      customFields: customFields
    });
  } catch (error) {
    logger.error('Error fetching custom fields:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update custom fields configuration
router.post('/custom-fields', async (req, res) => {
  try {
    const { customFields } = req.body;
    
    logger.info('POST /api/settings/custom-fields - Updating custom fields:', { customFields });
    
    // Get the client (in production, use auth)
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('id')
      .limit(1)
      .single();
    
    if (clientError) {
      logger.error('Error fetching client:', clientError);
      throw clientError;
    }
    
    if (!client) {
      throw new Error('Client not found');
    }
    
    logger.debug('Updating client ID:', { clientId: client.id });
    
    // Update custom fields
    const { error: updateError } = await supabase
      .from('clients')
      .update({ custom_fields: customFields })
      .eq('id', client.id);
    
    if (updateError) {
      logger.error('Error updating custom fields:', updateError);
      throw updateError;
    }
    
    logger.info('Custom fields updated successfully');
    
    // Store extraction rules in client settings for now
    // (since ai_configs table doesn't exist yet)
    const extractionRules = {};
    customFields.forEach(field => {
      if (field.enabled && field.description) {
        // Convert field name to snake_case for AI
        const fieldKey = field.name.toLowerCase().replace(/\s+/g, '_');
        extractionRules[fieldKey] = field.description;
      }
    });
    
    logger.debug('Generated extraction rules:', { extractionRules });
    
    res.json({
      success: true,
      message: 'Custom fields updated successfully'
    });
  } catch (error) {
    logger.error('Error updating custom fields:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get all settings
router.get('/all', async (req, res) => {
  try {
    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .limit(1)
      .single();
    
    if (!client) {
      throw new Error('Client not found');
    }
    
    res.json({
      success: true,
      settings: {
        client: {
          email: client.email,
          company_name: client.company_name,
          google_sheet_id: client.google_sheet_id,
          agentmail_inbox: client.agentmail_inbox,
          custom_fields: client.custom_fields || []
        },
        ai_config: {
          model: 'claude-3-5-sonnet-20241022',
          temperature: 0.3,
          confidence_threshold: 85,
          custom_extraction_rules: {}
        }
      }
    });
  } catch (error) {
    logger.error('Error fetching settings:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;