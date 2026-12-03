// Shared Tailwind classes for the contact + newsletter forms.
// 16px text on phones: iOS Safari zooms the page when focusing inputs smaller than that.
export const fieldClass =
  'block w-full rounded-xl border border-ink/15 bg-white px-4 text-base text-ink shadow-[inset_0_1px_2px_rgb(1_22_30/0.04)] transition-colors placeholder:text-ink/45 hover:border-ink/30 focus:border-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 aria-[invalid=true]:border-primary';
export const inputClass = `${fieldClass} h-12`;
export const textareaClass = `${fieldClass} min-h-36 resize-y py-3 leading-relaxed`;
export const labelClass = 'mb-1.5 block text-sm font-semibold text-ink';
export const errorClass = 'mt-1.5 hidden text-sm text-primary';
export const cardClass = 'rounded-3xl border border-line bg-white p-6 shadow-card md:p-8';
