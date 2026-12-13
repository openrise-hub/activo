export type Locale = "en" | "es";

export interface AppMessages {
  readonly skipToContent: string;
  readonly nav: {
    readonly dashboard: string;
    readonly items: string;
    readonly stock: string;
    readonly invoices: string;
    readonly clients: string;
    readonly settings: string;
  };
  readonly shell: {
    readonly workspaceSwitcher: string;
    readonly newWorkspace: string;
    readonly collapseSidebar: string;
    readonly expandSidebar: string;
    readonly online: string;
    readonly offline: string;
    readonly syncing: string;
    readonly localMode: string;
    readonly toggleTheme: string;
    readonly switchLocale: string;
    readonly signIn: string;
  };
  readonly onboarding: {
    readonly title: string;
    readonly subtitle: string;
    readonly submitLabel: string;
    readonly nameLabel: string;
    readonly namePlaceholder: string;
    readonly currencyLabel: string;
    readonly taxLabel: string;
    readonly thresholdLabel: string;
    readonly taxIdLabel: string;
    readonly addressLabel: string;
    readonly phoneLabel: string;
    readonly receiptSection: string;
    readonly receiptHint: string;
    readonly createdToast: string;
  };
  readonly settings: {
    readonly title: string;
    readonly subtitle: string;
    readonly generalTab: string;
    readonly teamTab: string;
    readonly saveButton: string;
    readonly savedToast: string;
    readonly membersHeading: string;
    readonly addMemberButton: string;
    readonly memberNameLabel: string;
    readonly memberEmailLabel: string;
    readonly memberRoleLabel: string;
    readonly removeMemberLabel: string;
    readonly removeConfirmTitle: string;
    readonly removeConfirmBody: string;
    readonly cancel: string;
    readonly confirmRemove: string;
    readonly lastOwnerError: string;
    readonly roleOwner: string;
    readonly roleManager: string;
    readonly roleMember: string;
  };
}

const EN_MESSAGES: AppMessages = {
  skipToContent: "Skip to main content",
  nav: {
    dashboard: "Dashboard",
    items: "Items",
    stock: "Stock",
    invoices: "Invoices",
    clients: "Clients",
    settings: "Settings",
  },
  shell: {
    workspaceSwitcher: "Active workspace",
    newWorkspace: "New Workspace",
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar",
    online: "Online",
    offline: "Offline",
    syncing: "Syncing",
    localMode: "Local mode",
    toggleTheme: "Toggle color theme",
    switchLocale: "Switch language",
    signIn: "Sign In",
  },
  onboarding: {
    title: "Create your community workspace",
    subtitle:
      "Configure currency, tax defaults, and receipt contact info for your shop, co-op, or community pantry.",
    submitLabel: "Create Workspace",
    nameLabel: "Workspace Name",
    namePlaceholder: "e.g. Cooperativa El Valle…",
    currencyLabel: "Currency",
    taxLabel: "Default Tax Rate (%)",
    thresholdLabel: "Default Low-Stock Threshold",
    taxIdLabel: "Tax ID / RIF (optional)",
    addressLabel: "Receipt Address (optional)",
    phoneLabel: "Contact Phone (optional)",
    receiptSection: "Receipt Header Details",
    receiptHint: "Printed at the top of invoices and thermal receipts.",
    createdToast: "Workspace created.",
  },
  settings: {
    title: "Workspace Settings",
    subtitle: "Manage company defaults, receipt details, and team access roles.",
    generalTab: "General",
    teamTab: "Team & Roles",
    saveButton: "Save Changes",
    savedToast: "Workspace settings saved.",
    membersHeading: "Team Members",
    addMemberButton: "Add Member",
    memberNameLabel: "Full Name",
    memberEmailLabel: "Email Address",
    memberRoleLabel: "Role",
    removeMemberLabel: "Remove",
    removeConfirmTitle: "Remove team member?",
    removeConfirmBody:
      "This member will immediately lose access to this workspace.",
    cancel: "Cancel",
    confirmRemove: "Remove Member",
    lastOwnerError: "A workspace must keep at least one owner.",
    roleOwner: "Owner",
    roleManager: "Manager",
    roleMember: "Member",
  },
};

const ES_MESSAGES: AppMessages = {
  skipToContent: "Ir al contenido principal",
  nav: {
    dashboard: "Inicio",
    items: "Artículos",
    stock: "Inventario",
    invoices: "Facturas",
    clients: "Clientes",
    settings: "Ajustes",
  },
  shell: {
    workspaceSwitcher: "Espacio activo",
    newWorkspace: "Nuevo Espacio",
    collapseSidebar: "Contraer barra lateral",
    expandSidebar: "Expandir barra lateral",
    online: "En línea",
    offline: "Sin conexión",
    syncing: "Sincronizando",
    localMode: "Modo local",
    toggleTheme: "Cambiar tema de color",
    switchLocale: "Cambiar idioma",
    signIn: "Iniciar sesión",
  },
  onboarding: {
    title: "Crea tu espacio comunitario",
    subtitle:
      "Configura la moneda, impuesto predeterminado y datos de recibo para tu tienda, cooperativa o despensa.",
    submitLabel: "Crear Espacio",
    nameLabel: "Nombre del Espacio",
    namePlaceholder: "ej. Cooperativa El Valle…",
    currencyLabel: "Moneda",
    taxLabel: "Impuesto Predeterminado (%)",
    thresholdLabel: "Umbral de Stock Bajo",
    taxIdLabel: "RIF / ID Fiscal (opcional)",
    addressLabel: "Dirección para Recibos (opcional)",
    phoneLabel: "Teléfono de Contacto (opcional)",
    receiptSection: "Encabezado de Recibos",
    receiptHint: "Se imprime en la parte superior de facturas y recibos.",
    createdToast: "Espacio creado.",
  },
  settings: {
    title: "Ajustes del Espacio",
    subtitle: "Administra datos de empresa, recibos y roles del equipo.",
    generalTab: "General",
    teamTab: "Equipo y Roles",
    saveButton: "Guardar Cambios",
    savedToast: "Ajustes guardados.",
    membersHeading: "Miembros del Equipo",
    addMemberButton: "Agregar Miembro",
    memberNameLabel: "Nombre Completo",
    memberEmailLabel: "Correo Electrónico",
    memberRoleLabel: "Rol",
    removeMemberLabel: "Quitar",
    removeConfirmTitle: "¿Quitar miembro del equipo?",
    removeConfirmBody:
      "Esta persona perderá acceso inmediato a este espacio de trabajo.",
    cancel: "Cancelar",
    confirmRemove: "Quitar Miembro",
    lastOwnerError: "El espacio debe conservar al menos un propietario.",
    roleOwner: "Propietario",
    roleManager: "Encargado",
    roleMember: "Miembro",
  },
};

export const MESSAGES: Record<Locale, AppMessages> = {
  en: EN_MESSAGES,
  es: ES_MESSAGES,
};
