export enum ORGANIZATIONS {
  ORGANIZATIONS_READ = 'organizations.read',
  ORGANIZATIONS_WRITE = 'organizations.write',
  ORGANIZATIONS_DELETE = 'organizations.delete',
}

export enum PRODUCTION_CENTERS {
  CENTERS_READ = 'centers.read',
  CENTERS_WRITE = 'centers.write',
  CENTERS_DELETE = 'centers.delete',
}

export enum CATEGORIES {
  CATEGORIES_READ = 'categories.read',
  CATEGORIES_WRITE = 'categories.write',
  CATEGORIES_DELETE = 'categories.delete',
}

export enum INVENTORY {
  INVENTORY_READ = 'inventory.read',
  INVENTORY_WRITE = 'inventory.write',
  INVENTORY_DELETE = 'inventory.delete',
  INVENTORY_EXPORT = 'inventory.export',
}

export enum LICENSES {
  LICENSES_READ = 'licenses.read',
  LICENSES_WRITE = 'licenses.write',
  LICENSES_DELETE = 'licenses.delete',
}

export enum MOVEMENTS {
  MOVEMENTS_READ = 'movements.read',
  MOVEMENTS_WRITE = 'movements.write',
  MOVEMENTS_APPROVE = 'movements.approve',
}

export enum MAINTENANCE {
  MAINTENANCE_READ = 'maintenance.read',
  MAINTENANCE_WRITE = 'maintenance.write',
  MAINTENANCE_ASSIGN = 'maintenance.assign',
  MAINTENANCE_RESOLVE = 'maintenance.resolve',
}

export enum REPORTS {
  REPORTS_READ = 'reports.read',
  REPORTS_EXPORT = 'reports.export',
}

export enum ROLES {
  ROLES_READ = 'roles.read',
  ROLES_WRITE = 'roles.write',
  ROLES_DELETE = 'roles.delete',
}

export enum USERS {
  USERS_READ = 'users.read',
  USERS_WRITE = 'users.write',
  USERS_DELETE = 'users.delete',
}

export enum CONFIGS {
  CONFIGS_READ = 'configs.read',
  CONFIGS_WRITE = 'configs.write',
}

export type ALL_PERMISSIONS =
  | ORGANIZATIONS
  | PRODUCTION_CENTERS
  | CATEGORIES
  | INVENTORY
  | LICENSES
  | MOVEMENTS
  | MAINTENANCE
  | REPORTS
  | ROLES
  | USERS
  | CONFIGS;

export const PERMISSION_LABELS: Record<string, string> = {
  // Organizaciones
  'organizations.read':   'Ver organizaciones',
  'organizations.write':  'Crear/editar organizaciones',
  'organizations.delete': 'Eliminar organizaciones',
  // Centros de producción
  'centers.read':   'Ver centros de producción',
  'centers.write':  'Crear/editar centros de producción',
  'centers.delete': 'Eliminar centros de producción',
  // Categorías
  'categories.read':   'Ver categorías',
  'categories.write':  'Crear/editar categorías',
  'categories.delete': 'Eliminar categorías',
  // Inventario
  'inventory.read':   'Ver inventario',
  'inventory.write':  'Crear/editar activos',
  'inventory.delete': 'Eliminar activos',
  'inventory.export': 'Exportar inventario',
  // Licencias
  'licenses.read':   'Ver licencias',
  'licenses.write':  'Crear/editar licencias',
  'licenses.delete': 'Eliminar licencias',
  // Movimientos
  'movements.read':    'Ver movimientos',
  'movements.write':   'Registrar movimientos',
  'movements.approve': 'Aprobar/rechazar movimientos',
  // Mantenimiento
  'maintenance.read':    'Ver tickets de mantenimiento',
  'maintenance.write':   'Crear/editar tickets',
  'maintenance.assign':  'Asignar tickets a técnicos',
  'maintenance.resolve': 'Resolver tickets',
  // Reportes
  'reports.read':   'Ver reportes',
  'reports.export': 'Exportar reportes',
  // Roles
  'roles.read':   'Ver roles',
  'roles.write':  'Crear/editar roles',
  'roles.delete': 'Eliminar roles',
  // Usuarios
  'users.read':   'Ver usuarios',
  'users.write':  'Crear/editar usuarios',
  'users.delete': 'Desactivar usuarios',
  // Configuración
  'configs.read':  'Ver configuración',
  'configs.write': 'Editar configuración',
};

export const ALL_PERMISSIONS_LIST: string[] = [
  ...Object.values(ORGANIZATIONS),
  ...Object.values(PRODUCTION_CENTERS),
  ...Object.values(CATEGORIES),
  ...Object.values(INVENTORY),
  ...Object.values(LICENSES),
  ...Object.values(MOVEMENTS),
  ...Object.values(MAINTENANCE),
  ...Object.values(REPORTS),
  ...Object.values(ROLES),
  ...Object.values(USERS),
  ...Object.values(CONFIGS),
];
