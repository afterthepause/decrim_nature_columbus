/** Shown after a successful signup (inline with JS, or on /newsletter/thanks/ without). */
export const successMessage = (status: 'pending' | 'subscribed') =>
  status === 'pending'
    ? 'Thank you for subscribing! Please check your inbox to confirm your email address.'
    : 'Thank you for subscribing!';
