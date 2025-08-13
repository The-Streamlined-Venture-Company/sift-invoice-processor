# Database Repository Pattern

## Overview

The database repository pattern provides a centralized, type-safe way to interact with the Supabase database. It consolidates all database operations, improves code reusability, and makes testing easier.

## Benefits

1. **Type Safety**: Full TypeScript support with proper types for all entities
2. **Error Handling**: Consistent error handling across all database operations
3. **Logging**: Integrated logging for all database operations
4. **Code Reuse**: Common operations are implemented once in base classes
5. **Testing**: Easy to mock for unit tests
6. **Transactions**: Unit of Work pattern for complex multi-table operations

## Usage Examples

### Basic CRUD Operations

```typescript
import { db } from '../repositories/database.repository';

// Find a client by ID
const client = await db.clients.findById('client-id');

// Find a client by email
const client = await db.clients.findByEmail('user@example.com');

// Update client custom fields
const updatedClient = await db.clients.updateCustomFields(
  'client-id',
  { field1: 'value1', field2: 'value2' }
);

// Create a new email record
const email = await db.emails.create({
  client_id: 'client-id',
  sender: 'sender@example.com',
  recipient: 'recipient@example.com',
  subject: 'Invoice',
  body: 'Please find attached...',
  processing_status: 'pending'
});

// Update email processing status
await db.emails.updateProcessingStatus(
  'email-id',
  'completed'
);
```

### Complex Operations

```typescript
// Process an email with multiple invoices
const { email, invoices } = await db.processEmailWithInvoices(
  {
    client_id: 'client-id',
    sender: 'sender@example.com',
    subject: 'Invoices',
    body: 'Multiple invoices attached',
    processing_status: 'processing'
  },
  [
    { filename: 'invoice1.pdf', data: {...}, confidence: 95 },
    { filename: 'invoice2.pdf', data: {...}, confidence: 92 }
  ]
);

// Get complete email details
const { email, invoices, logs } = await db.getEmailWithDetails('email-id');

// Get client dashboard data
const dashboardData = await db.getClientDashboardData('client-id');
```

### Queries with Filters

```typescript
// Get emails by client with pagination
const { emails, total } = await db.emails.findByClientId('client-id', {
  limit: 20,
  offset: 0,
  status: 'completed'
});

// Get recent emails (last 48 hours)
const recentEmails = await db.emails.getRecentEmails('client-id', 48);

// Get unexported invoices
const unexported = await db.invoices.getUnexportedInvoices();

// Check for duplicate emails
const isDuplicate = await db.emails.checkDuplicate(
  'client-id',
  'message-id'
);
```

### Error Handling

```typescript
import { DatabaseError } from '../repositories/database.repository';

try {
  const client = await db.clients.findById('client-id');
  // Process client...
} catch (error) {
  if (error instanceof DatabaseError) {
    console.error('Database error:', error.code, error.details);
    // Handle specific database errors
  } else {
    // Handle other errors
  }
}
```

## Migration Guide

### Before (Direct Supabase calls)

```javascript
// In various files...
const { data: client, error } = await supabase
  .from('clients')
  .select('*')
  .eq('email', email)
  .single();

if (error) {
  console.error('Error fetching client:', error);
  throw error;
}
```

### After (Repository pattern)

```typescript
// Using the repository
import { db } from '../repositories/database.repository';

const client = await db.clients.findByEmail(email);
// Error handling is built-in, logging is automatic
```

### Common Migrations

1. **Replace `supabase.from('clients').select()` with `db.clients.findAll()`**
2. **Replace `supabase.from('emails').insert()` with `db.emails.create()`**
3. **Replace `supabase.from('invoices').update()` with `db.invoices.update()`**
4. **Replace complex queries with repository methods**

## Adding New Repository Methods

To add custom methods to a repository:

```typescript
// In database.repository.ts
export class EmailRepository extends BaseRepository<Email> {
  // ... existing methods ...

  // Add custom method
  async findBySubjectPattern(pattern: string): Promise<Email[]> {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .ilike('subject', `%${pattern}%`)
        .order('created_at', { ascending: false });

      if (error) {
        this.handleError('findBySubjectPattern', error);
      }

      return (data as Email[]) || [];
    } catch (error) {
      this.handleError('findBySubjectPattern', error);
    }
  }
}
```

## Testing

The repository pattern makes testing much easier:

```typescript
// Mock the repository for testing
jest.mock('../repositories/database.repository', () => ({
  db: {
    clients: {
      findById: jest.fn().mockResolvedValue({ id: 'test-id', email: 'test@example.com' }),
      findByEmail: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'new-id' })
    },
    emails: {
      findAll: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'email-id' })
    }
  }
}));
```

## Best Practices

1. **Use the singleton instance**: Always import `db` rather than creating new instances
2. **Handle errors appropriately**: The repository throws `DatabaseError` with details
3. **Use TypeScript**: Take advantage of type safety for all operations
4. **Batch operations**: Use methods like `createMultiple` for bulk operations
5. **Complex operations**: Use the Unit of Work pattern for multi-table transactions

## Available Repositories

- **ClientRepository**: Manages client records
- **EmailRepository**: Manages email records
- **InvoiceRepository**: Manages invoice records
- **ProcessingLogRepository**: Manages processing logs

Each repository provides:
- `findById(id)`: Find by primary key
- `findAll(filters)`: Find all with optional filters
- `create(entity)`: Create new record
- `update(id, updates)`: Update existing record
- `delete(id)`: Delete record
- `exists(filters)`: Check if record exists
- Plus custom methods specific to each entity