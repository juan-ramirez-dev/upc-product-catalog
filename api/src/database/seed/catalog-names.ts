/**
 * The CSV only carries codes. These display names were deduced from the products in each
 * subcategory (assumption documented in the README). Unknown codes simply get no name.
 */
export const CATEGORY_NAMES: Record<string, string> = {
  BEB: 'Bebidas',
  LAC: 'Lácteos',
  SNK: 'Snacks',
  LIM: 'Limpieza',
  PAN: 'Panadería',
};

export const SUBCATEGORY_NAMES: Record<string, string> = {
  'BEB-AGU': 'Agua',
  'BEB-ENE': 'Energizantes e hidratantes',
  'BEB-GAS': 'Gaseosas',
  'BEB-JUG': 'Jugos',
  'LAC-LEC': 'Leches',
  'LAC-QUE': 'Quesos',
  'LAC-YOG': 'Yogures',
  'SNK-DUL': 'Dulces',
  'SNK-GAL': 'Galletas',
  'SNK-NUE': 'Frutos secos',
  'SNK-PAP': 'Papas',
  'LIM-DES': 'Desinfectantes',
  'LIM-DET': 'Detergentes',
  'LIM-PAP': 'Papel',
  'PAN-DUL': 'Pan dulce',
  'PAN-MOL': 'Pan de molde',
  'PAN-TOR': 'Tortillas y tostadas',
};
