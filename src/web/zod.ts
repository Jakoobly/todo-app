import { config } from 'zod';

// Zod would otherwise try to generate code at runtime, which the content security policy forbids.
config({ jitless: true });
