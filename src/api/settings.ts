import express, { Request, Response, Router } from 'express';
import { supabase } from '../utils/supabaseServer.js';
import { logger } from '../services/logger.js';

interface CustomField {
  name: string;
  type: string;
  enabled: boolean;
  description?: string;
  required?: boolean;
}

interface CustomFieldsBody {
  customFields: CustomField[];
}

interface ClientSettings {
  email: string;
  company_name: string;
  google_sheet_id?: string;
  agentmail_inbox?: string;
  custom_fields: CustomField[];
}

interface AIConfig {
  model: string;
  temperature: number;
  confidence_threshold: number;
  custom_extraction_rules: Record<string, string>;
}

interface AllSettings {
  client: ClientSettings;
  ai_config: AIConfig;
}

const router: Router = express.Router();

// Get custom fields configuration
router.get('/custom-fields', async (req: Request, res: Response) => {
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
    const customFields: CustomField[] = client?.custom_fields || [];
    
    logger.debug('Returning custom fields:', { customFields });
    
    res.json({
      success: true,
      customFields: customFields
    });
  } catch (error) {
    logger.error('Error fetching custom fields:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Update custom fields configuration
router.post('/custom-fields', async (req: Request<{}, {}, CustomFieldsBody>, res: Response) => {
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
    const extractionRules: Record<string, string> = {};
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
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get all settings
router.get('/all', async (req: Request, res: Response) => {
  try {
    const { data: client } = await supabase
      .from('clients')
      .select('*')
      .limit(1)
      .single();
    
    if (!client) {
      throw new Error('Client not found');
    }
    
    const settings: AllSettings = {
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
    };
    
    res.json({
      success: true,
      settings
    });
  } catch (error) {
    logger.error('Error fetching settings:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;