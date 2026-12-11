import { LegalPage } from '@/components/LegalPage';

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      updatedAt="[PENDIENTE DE REVISIÓN LEGAL]"
      sections={[
        {
          heading: 'Responsable del tratamiento',
          body: 'Responsable: [PENDIENTE DE REVISIÓN LEGAL]. Datos fiscales, domicilio y contacto para privacidad: [PENDIENTE DE REVISIÓN LEGAL].',
        },
        {
          heading: 'Datos que podemos tratar',
          body: 'Según las funciones utilizadas, pueden tratarse datos de cuenta y contacto, información de perfil, anuncios y fotografías, mensajes entre usuarios, favoritos, reportes y datos técnicos necesarios para la seguridad del servicio.',
        },
        {
          heading: 'Finalidades y base jurídica',
          body: 'Los datos se utilizan para crear y gestionar cuentas, ofrecer las funciones solicitadas, facilitar comunicaciones sobre alojamientos, atender incidencias y proteger la plataforma. Las bases jurídicas, plazos y necesidad de cada tratamiento deben ser confirmados por el responsable: [PENDIENTE DE REVISIÓN LEGAL].',
        },
        {
          heading: 'Destinatarios y conservación',
          body: 'Los datos pueden ser tratados por proveedores tecnológicos necesarios para alojar y operar el servicio, sujetos a las garantías contractuales y legales aplicables. Los destinatarios concretos, transferencias internacionales y periodos de conservación están [PENDIENTE DE REVISIÓN LEGAL].',
        },
        {
          heading: 'Derechos de las personas',
          body: 'Puedes solicitar acceso, rectificación, supresión, oposición, limitación o portabilidad cuando proceda, y retirar el consentimiento cuando el tratamiento se base en él. Para ejercer tus derechos, utiliza el contacto del responsable, que está [PENDIENTE DE REVISIÓN LEGAL]. También puedes reclamar ante la autoridad de protección de datos competente.',
        },
        {
          heading: 'Seguridad y cambios',
          body: 'Se aplican medidas técnicas y organizativas razonables para proteger la información. Esta política puede actualizarse; la versión vigente y la fecha de entrada en vigor se publicarán en esta página.',
        },
      ]}
    />
  );
}
