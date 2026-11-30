// Asocia imágenes ilustrativas mientras el backend no ofrece fotos de productos.
// Se usan en WebP: pesan cerca de 140 KB frente a los 2,3 MB de los PNG originales.
// La general reutiliza la foto de la portada, que el navegador ya tiene descargada.
export function imagenIlustrativa(categoria: string): string {
  switch (categoria?.toUpperCase()) {
    case 'BEBIDAS': return '/assets/demo/limonada.webp';
    case 'PIQUEOS': return '/assets/demo/papas.webp';
    case 'COMBOS': return '/assets/demo/combo.webp';
    default: return '/assets/demo/hero-fast-food.webp';
  }
}
