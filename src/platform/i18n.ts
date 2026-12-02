import esStrings from '../i18n/es.json';

export type I18nDictionary = typeof esStrings;

const numberFormatter = new Intl.NumberFormat('es-ES');

export function getStrings(): I18nDictionary {
  return esStrings;
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}
