/** Formato de porcentajes del tablero: «68,5 %» o «Sin datos» cuando el servidor no lo puede calcular. */
export const porcentaje = (n: number | null | undefined) => n == null ? 'Sin datos' : `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`;
