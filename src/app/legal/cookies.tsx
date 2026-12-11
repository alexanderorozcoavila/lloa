import { LegalPage } from '@/components/LegalPage';

export default function CookiesPage() {
  return (
    <LegalPage
      title="Política de cookies"
      updatedAt="[PENDIENTE DE REVISIÓN LEGAL]"
      sections={[
        {
          heading: 'Qué son las cookies',
          body: 'Las cookies y tecnologías similares son pequeños archivos o identificadores que un sitio puede almacenar en el navegador para mantener funciones, recordar preferencias o medir el uso.',
        },
        {
          heading: 'Tecnologías utilizadas',
          body: 'LSJ Campus Living puede utilizar almacenamiento técnico necesario para la sesión y el funcionamiento de la aplicación. La lista completa de cookies, almacenamiento local, proveedores, duración y finalidades está [PENDIENTE DE REVISIÓN LEGAL] y debe verificarse antes de publicar.',
        },
        {
          heading: 'Gestión de preferencias',
          body: 'Puedes configurar el navegador para bloquear o eliminar cookies; algunas funciones que requieren sesión podrían dejar de funcionar. Si se incorporan cookies no esenciales, se habilitará el mecanismo de información y consentimiento que corresponda antes de activarlas.',
        },
        {
          heading: 'Contacto',
          body: 'Titular y contacto para consultas sobre cookies: [PENDIENTE DE REVISIÓN LEGAL].',
        },
      ]}
    />
  );
}
