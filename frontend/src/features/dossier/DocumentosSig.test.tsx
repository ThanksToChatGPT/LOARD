import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { Rol } from '@/features/acceso/Auth';
import { DocumentosSig } from './DocumentosSig';
import { dossierDePrueba } from './fixtures';

// La pantalla se prueba con datos fijos: el contexto real los pide al servidor.
const estado = vi.hoisted(() => ({ rol: 'calidad' as string }));
vi.mock('@/features/acceso/Auth', () => ({
  useAuth: () => ({ usuario: { id: 1, nombre: 'Prueba', correo: 'prueba@obra.co', rol: estado.rol, etiqueta: '' } }),
}));
vi.mock('./DossierContext', () => ({
  useDossier: () => ({ dossier: dossierDePrueba(), error: '', cargando: false, cargarVersiones: () => Promise.resolve() }),
}));

/** Dibuja la pantalla con la URL indicada y la sesión de ese perfil. */
function pantalla(url: string, rol: Rol = 'calidad') {
  estado.rol = rol;
  return renderToString(<MemoryRouter initialEntries={[url]}><DocumentosSig /></MemoryRouter>).replace(/<!-- -->/g, '');
}

describe('búsqueda de documentos vigentes', () => {
  it('lista solo las versiones vigentes', () => {
    const html = pantalla('/dossier/documentos');
    expect(html).toContain('4 documentos vigentes');
    expect(html).toContain('GT-FR64');
    expect(html).toContain('v3');
    expect(html).not.toContain('v2<');
  });
  it('filtra por nombre o código, carpeta y estado desde la URL', () => {
    const html = pantalla('/dossier/documentos?q=gt-fr&carpeta=4&estado=Observado');
    expect(html).toContain('1 de 4 documentos vigentes');
    expect(html).toContain('GT-FR64');
    expect(html).not.toContain('GT-FR08');
  });
  it('explica con claridad cuando no hay resultados', () => {
    const html = pantalla('/dossier/documentos?q=plano%20inexistente&carpeta=6');
    expect(html).toContain('0 de 4 documentos vigentes');
    expect(html).toContain('No hay documentos vigentes para «plano inexistente», la Carpeta 6.');
    expect(html).toContain('Limpiar filtros');
  });
  it.each(['toString', 'constructor', '__proto__', '99'])('ignora el filtro inválido %s y conserva la lista', (valor) => {
    const html = pantalla(`/dossier/documentos?carpeta=${valor}&estado=${valor}`);
    expect(html).toContain('4 documentos vigentes');
    expect(html).toContain('GC-FR40');
  });
  it('solo Calidad ve las acciones de publicación', () => {
    expect(pantalla('/dossier/documentos', 'calidad')).toContain('Publicar documento');
    expect(pantalla('/dossier/documentos', 'calidad')).toContain('Nueva versión');
    for (const rol of ['residente', 'gerencia'] as Rol[]) {
      const html = pantalla('/dossier/documentos', rol);
      expect(html).not.toContain('Publicar documento');
      expect(html).not.toContain('Nueva versión');
      expect(html).toContain('Historial');
    }
  });
});
