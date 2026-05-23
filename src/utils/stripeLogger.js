/** Dev-only Stripe logs; production only surfaces errors (no account IDs). */

const PREFIX = '[Stripe]';

export function maskStripeId(id) {
  if (!id || typeof id !== 'string') return '—';
  if (id.length <= 10) return '***';
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

export function stripeLog(...args) {
  if (__DEV__) console.log(PREFIX, ...args);
}

export function stripeWarn(...args) {
  if (__DEV__) console.warn(PREFIX, ...args);
}

export function stripeError(message, err) {
  const detail = err?.message || (typeof err === 'string' ? err : '');
  if (detail) console.error(PREFIX, message, detail);
  else console.error(PREFIX, message);
}

/** User-safe message from Supabase edge function invoke errors */
export async function parseStripeInvokeError(error) {
  if (!error) return 'Stripe request failed';
  if (error instanceof Error && !error?.context) {
    return error.message || 'Stripe request failed';
  }

  if (error?.context?.json) {
    try {
      const body = await error.context.json();
      if (typeof body?.error === 'string') return body.error;
      if (typeof body?.message === 'string') return body.message;
    } catch (_) {
      /* body consumed or not JSON */
    }
  }

  return error.message || 'Stripe Connect unavailable';
}
