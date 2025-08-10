-- IMPORTANT: Run this in your Supabase SQL Editor to enable custom fields

-- 1. Add custom_fields column to clients table
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '[]';

-- 2. Add custom_extraction_rules to ai_configs (if table exists)
DO $$ 
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ai_configs') THEN
        ALTER TABLE ai_configs
        ADD COLUMN IF NOT EXISTS custom_extraction_rules JSONB DEFAULT '{}';
    END IF;
END $$;

-- 3. Verify the columns were added
SELECT 
    column_name, 
    data_type 
FROM 
    information_schema.columns 
WHERE 
    table_name = 'clients' 
    AND column_name = 'custom_fields';

-- You should see:
-- column_name    | data_type
-- custom_fields  | jsonb