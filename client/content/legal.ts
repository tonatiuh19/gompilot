/** Legal copy for the public pages (Meta's app review needs all three URLs). Plain data: { h, p[] } per section. */
export type LegalPage = "privacy" | "terms" | "dataDeletion";
type Section = { h: string; p: string[] };
type Doc = { title: string; intro: string; sections: Section[] };
export const LEGAL_UPDATED = "2026-12-22";
export const LEGAL_EMAIL = "hello@gompilot.com";

export const legal: Record<"en" | "es", Record<LegalPage, Doc>> = {
  en: {
    privacy: {
      title: "Privacy",
      intro: "Gompilot is a product of Disrupting Labs. This page explains what we collect, why, and how to have it deleted.",
      sections: [
        { h: "What we collect", p: ["Your name and email, so you can sign in with a one-time code. We never ask for a password.", "What you create in Gompilot: brands, posts, images, videos, designs, approvals and the people you invite.", "When you connect Facebook or Instagram, the name, username and picture of the Pages and professional accounts you pick, and an access token that lets us publish for you. Tokens are stored encrypted.", "Results of the posts published through Gompilot (reach, views, interactions) and the comments on them, only if you grant those permissions."] },
        { h: "What we use it for", p: ["To schedule and publish the posts you approve, show their results, and let you answer comments.", "To send service emails: sign-in codes, invitations, approvals, publishing problems and billing.", "To protect the service from abuse. For that we keep a one-way hash of IP addresses, never the address itself."] },
        { h: "Who processes it for us", p: ["Vercel (hosting and file storage), TiDB Cloud (database), Resend (email), Stripe (payments; we never see your card), and Meta (publishing).", "If you use AI features, your brief, brand voice and the images you choose go to Anthropic (text) and fal.ai (images and video) to create the result.", "We don't sell your data, and we don't use data from Meta for advertising."] },
        { h: "How long we keep it", p: ["While your workspace exists. Sign-in codes are deleted within days, and expired sessions are removed daily.", "When you disconnect an account, its access token is erased right away."] },
        { h: "Your choices", p: [`You can edit or delete your content at any time. To get a copy of your data, correct it or delete it, write to ${LEGAL_EMAIL}.`] },
      ],
    },
    terms: {
      title: "Terms",
      intro: "By using Gompilot you accept these terms.",
      sections: [
        { h: "Your account", p: ["You need to be of legal age and give a real email. You're responsible for who you invite and what they do in your workspace."] },
        { h: "Your content", p: ["What you upload and create is yours. You give us permission to store it, adapt it and publish it where you tell us to.", "You need to have the rights to everything you publish, and follow Meta's rules and the law. We can suspend workspaces that don't."] },
        { h: "AI features", p: ["AI can be wrong. Review every text, image and video before publishing it: the decision to publish is always yours.", "Each result uses credits. If a job fails on our side, its credits come back."] },
        { h: "Plans and payments", p: ["Paid plans renew every month until you cancel. You can cancel at any time from Billing and keep the plan until the end of the period.", "Monthly credits renew with each month and don't accumulate. Payments are processed by Stripe."] },
        { h: "Service", p: ["We work to publish on time, but we depend on Meta's services and can't guarantee every publication. To the extent the law allows, our liability is limited to what you paid in the last three months."] },
        { h: "Contact", p: [`Questions? ${LEGAL_EMAIL}`] },
      ],
    },
    dataDeletion: {
      title: "Data deletion",
      intro: "You can delete the data Gompilot has about you, including everything that came from Facebook and Instagram.",
      sections: [
        { h: "Remove Facebook and Instagram access", p: ["In Gompilot, open Social accounts and choose Disconnect. The access token is erased right away.", "You can also remove Gompilot in Facebook: Settings, Business integrations, Gompilot, Remove."] },
        { h: "Delete everything", p: [`Write to ${LEGAL_EMAIL} from the email you sign in with, with the subject "Delete my data".`, "We confirm the request, and within 30 days we delete your account, workspaces, brands, posts, files, comments and results. We only keep the payment records the law requires."] },
      ],
    },
  },
  es: {
    privacy: {
      title: "Privacidad",
      intro: "Gompilot es un producto de Disrupting Labs. Aquí te explicamos qué datos guardamos, para qué, y cómo pedir que se eliminen.",
      sections: [
        { h: "Qué guardamos", p: ["Tu nombre y correo, para que entres con un código de un solo uso. Nunca te pedimos contraseña.", "Lo que creas en Gompilot: marcas, publicaciones, imágenes, videos, diseños, aprobaciones y las personas que invitas.", "Cuando conectas Facebook o Instagram, el nombre, usuario y foto de las páginas y cuentas profesionales que eliges, y un token de acceso que nos deja publicar por ti. Los tokens se guardan cifrados.", "Los resultados de lo que publicas con Gompilot (alcance, vistas, interacciones) y sus comentarios, solo si das esos permisos."] },
        { h: "Para qué lo usamos", p: ["Para programar y publicar lo que apruebas, mostrarte resultados y ayudarte a responder comentarios.", "Para enviarte correos del servicio: códigos de acceso, invitaciones, aprobaciones, problemas al publicar y facturación.", "Para proteger el servicio de abusos. Para eso guardamos un hash irreversible de la dirección IP, nunca la dirección."] },
        { h: "Quién lo procesa por nosotros", p: ["Vercel (hospedaje y archivos), TiDB Cloud (base de datos), Resend (correo), Stripe (pagos; nunca vemos tu tarjeta) y Meta (publicación).", "Si usas las funciones de IA, tu idea, la voz de tu marca y las imágenes que eliges se envían a Anthropic (texto) y fal.ai (imagen y video) para crear el resultado.", "No vendemos tus datos ni usamos datos de Meta para publicidad."] },
        { h: "Cuánto tiempo", p: ["Mientras exista tu espacio de trabajo. Los códigos de acceso se borran en días y las sesiones vencidas se eliminan a diario.", "Cuando desconectas una cuenta, su token se borra de inmediato."] },
        { h: "Tus opciones", p: [`Puedes editar o borrar tu contenido cuando quieras. Para pedir una copia de tus datos, corregirlos o eliminarlos, escribe a ${LEGAL_EMAIL}.`] },
      ],
    },
    terms: {
      title: "Términos",
      intro: "Al usar Gompilot aceptas estos términos.",
      sections: [
        { h: "Tu cuenta", p: ["Debes ser mayor de edad y dar un correo real. Eres responsable de a quién invitas y de lo que hace en tu espacio."] },
        { h: "Tu contenido", p: ["Lo que subes y creas es tuyo. Nos das permiso para guardarlo, adaptarlo y publicarlo donde nos indiques.", "Debes tener los derechos de todo lo que publicas y cumplir las reglas de Meta y la ley. Podemos suspender espacios que no lo hagan."] },
        { h: "Funciones de IA", p: ["La IA puede equivocarse. Revisa cada texto, imagen y video antes de publicarlo: la decisión siempre es tuya.", "Cada resultado usa créditos. Si un trabajo falla de nuestro lado, los créditos regresan."] },
        { h: "Planes y pagos", p: ["Los planes de pago se renuevan cada mes hasta que canceles. Puedes cancelar cuando quieras en Facturación y conservas el plan hasta el final del periodo.", "Los créditos mensuales se renuevan cada mes y no se acumulan. Stripe procesa los pagos."] },
        { h: "Servicio", p: ["Trabajamos para publicar a tiempo, pero dependemos de los servicios de Meta y no podemos garantizar cada publicación. Hasta donde la ley lo permite, nuestra responsabilidad se limita a lo que pagaste en los últimos tres meses."] },
        { h: "Contacto", p: [`¿Dudas? ${LEGAL_EMAIL}`] },
      ],
    },
    dataDeletion: {
      title: "Eliminación de datos",
      intro: "Puedes eliminar los datos que Gompilot tiene sobre ti, incluido todo lo que vino de Facebook e Instagram.",
      sections: [
        { h: "Quitar el acceso a Facebook e Instagram", p: ["En Gompilot, abre Cuentas sociales y elige Desconectar. El token de acceso se borra de inmediato.", "También puedes quitar Gompilot en Facebook: Configuración, Integraciones comerciales, Gompilot, Eliminar."] },
        { h: "Eliminar todo", p: [`Escribe a ${LEGAL_EMAIL} desde el correo con el que entras, con el asunto "Eliminar mis datos".`, "Confirmamos la solicitud y en un máximo de 30 días borramos tu cuenta, espacios, marcas, publicaciones, archivos, comentarios y resultados. Solo conservamos los registros de pago que exige la ley."] },
      ],
    },
  },
};
