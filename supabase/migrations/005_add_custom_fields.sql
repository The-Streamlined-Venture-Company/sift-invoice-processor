-- Add custom fields configuration to clients table
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '[]';

-- Custom fields will be stored as an array of objects:
-- [
--   {
--     "id": "field_1",
--     "name": "Purchase Order",
--     "description": "Extract the PO number if present",
--     "type": "text",
--     "required": false,
--     "enabled": true
--   },
--   {
--     "id": "field_2", 
--     "name": "Cost Center",
--     "description": "Department or cost center code",
--     "type": "text",
--     "required": false,
--     "enabled": true
--   }
-- ]

-- Add custom extraction rules to ai_configs
ALTER TABLE ai_configs
ADD COLUMN IF NOT EXISTS custom_extraction_rules JSONB DEFAULT '{}';

-- Example custom extraction rules:
-- {
--   "purchase_order": "Look for PO#, Purchase Order, or P.O. followed by numbers",
--   "cost_center": "Extract department code or cost center if mentioned",
--   "approval_status": "Check if invoice is approved or pending approval"
-- }

COMMENT ON COLUMN clients.custom_fields IS 'User-defined fields to extract from invoices';
COMMENT ON COLUMN ai_configs.custom_extraction_rules IS 'AI instructions for extracting custom fields';