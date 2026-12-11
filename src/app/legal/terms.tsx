import { LegalPage } from '@/components/LegalPage';

export default function TermsPage() {
  return (
    <LegalPage
      title="Términos y condiciones"
      updatedAt="[PENDIENTE DE REVISIÓN LEGAL]"
      sections={[
        {
          heading: 'Titular y contacto',
          body: 'Titular de LSJ Campus Living: [PENDIENTE DE REVISIÓN LEGAL]. Domicilio, datos fiscales y canal de contacto: [PENDIENTE DE REVISIÓN LEGAL].',
        },
        {
          heading: 'Objeto del servicio',
          body: 'LSJ Campus Living facilita la publicación y búsqueda de anuncios de alojamiento para estudiantes. La plataforma actúa como espacio de contacto entre usuarios y no es parte de los contratos de arrendamiento que estos puedan celebrar.',
        },
        {
          heading: 'Cuentas y uso responsable',
          body: 'La persona usuaria debe proporcionar información veraz, mantener la confidencialidad de sus credenciales y utilizar el servicio conforme a la ley. No debe publicar contenido engañoso, ilícito, discriminatorio o que infrinja derechos de terceros.',
        },
        {
          heading: 'Anuncios y relaciones entre usuarios',
          body: 'Quien publica un anuncio es responsable de la exactitud y vigencia de su contenido, así como de disponer de autorización para ofrecer el alojamiento. La persona interesada debe verificar la identidad del anunciante, las condiciones del inmueble y cualquier acuerdo antes de realizar pagos o compartir documentación.',
        },
        {
          heading: 'Moderación y disponibilidad',
          body: 'LSJ puede revisar, limitar o retirar contenidos que infrinjan estos términos o la normativa aplicable. El servicio se ofrece según disponibilidad y puede modificarse para mantener su seguridad y funcionamiento.',
        },
        {
          heading: 'Ley aplicable y reclamaciones',
          body: 'La ley aplicable, jurisdicción, procedimiento de reclamación y canales de atención quedan [PENDIENTE DE REVISIÓN LEGAL] hasta que se confirme el titular y su domicilio.',
        },
      ]}
    />
  );
}
