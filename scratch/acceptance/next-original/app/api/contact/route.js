// Pretend server: addresses at example.com are refused.
export async function POST(request) {
  const form = await request.formData();
  const email = String(form.get('email') ?? '');
  await new Promise((r) => setTimeout(r, 300));
  return new Response(null, { status: email.endsWith('@example.com') ? 422 : 204 });
}
