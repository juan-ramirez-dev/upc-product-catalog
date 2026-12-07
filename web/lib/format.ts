const dateFormatter = new Intl.DateTimeFormat('es', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

/** The API sends UTC ISO 8601; the screen shows it readable and says it is UTC. */
export function formatDate(iso: string | null): string {
  if (!iso) {
    return 'Sin fecha';
  }
  return `${dateFormatter.format(new Date(iso))} UTC`;
}

export function categoryLabel(code: string, name: string | null): string {
  return name ? `${name} (${code})` : code;
}
