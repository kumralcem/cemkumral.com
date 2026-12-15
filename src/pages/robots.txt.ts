import { isPrivateDraft } from '../lib/content';
export function GET() {
  return new Response(isPrivateDraft ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nAllow: /\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
