// Test-only transport substitute. It prevents integration tests from sending real email.
import { appendFileSync } from 'node:fs';
if (process.env.NODE_ENV !== 'test' || !process.env.TEST_EMAIL_CAPTURE) {
  throw new Error('The contact email test transport requires NODE_ENV=test and TEST_EMAIL_CAPTURE.');
}
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (String(input) !== 'https://api.resend.com/emails') return realFetch(input, init);
  const body = JSON.parse(String(init?.body));
  appendFileSync(process.env.TEST_EMAIL_CAPTURE, JSON.stringify({body, key: init?.headers?.['Idempotency-Key']}) + '\n');
  return new Response(JSON.stringify({id: 'test-message-id'}), {status: 200, headers: {'content-type': 'application/json'}});
};
