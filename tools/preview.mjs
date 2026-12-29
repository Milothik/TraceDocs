// Private Cloud preview serves the public assets and local Studio only.
// Never inherit provider credentials or enable remote access to retained data.
process.env.TRACEDOCS_HOST = '0.0.0.0';
process.env.PORT = '3000';
process.env.TRACEDOCS_STATIC_ONLY = '1';
delete process.env.TYPESAFE_API_KEY;
delete process.env.TRACEDOCS_NEXT_JEV_API_KEY;
delete process.env.TRACEDOCS_TOKEN;
delete process.env.TRACEDOCS_NEXT_JEV_MAX_CALLS;
await import('../app.mjs');
