// Tracking is retired. Old clients must never register endpoints or trigger sends.
Deno.serve(() => new Response(null, { status: 410 }));
