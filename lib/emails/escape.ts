/** Makes a value typed by a person (a name, a brief title, a note) safe to
 *  put inside an email's HTML (audit M-8): it shows as text, never as
 *  links, buttons or images. */
export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
