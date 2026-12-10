export type UserRole = 'admin' | 'manager' | 'technician' | 'employee';

export function getRoleHomePath(role: UserRole | string | null | undefined): string {
  switch (role) {
    case 'admin':
    case 'manager':
      return '/dashboard';
    case 'technician':
      return '/maintenance';
    case 'employee':
    default:
      return '/portal';
  }
}

export function canAccessRoute(pathname: string, role: UserRole): boolean {
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/analytics')) {
    return role === 'admin' || role === 'manager';
  }
  if (pathname.startsWith('/settings')) {
    return role === 'admin';
  }
  if (pathname.startsWith('/allocations')) {
    return role === 'admin' || role === 'manager';
  }
  if (pathname.startsWith('/approvals')) {
    return role === 'admin' || role === 'manager';
  }
  if (pathname.startsWith('/scan')) {
    return true;
  }
  if (pathname.startsWith('/assets')) {
    if (pathname === '/assets/new' || /^\/assets\/[^/]+\/edit(\/|$)/.test(pathname)) {
      return role === 'admin' || role === 'manager';
    }
    if (/^\/assets\/[^/]+(\/|$)/.test(pathname)) {
      return (
        role === 'admin' ||
        role === 'manager' ||
        role === 'technician' ||
        role === 'employee'
      );
    }
    return role === 'admin' || role === 'manager' || role === 'technician';
  }
  if (pathname.startsWith('/requests')) {
    return role === 'admin' || role === 'manager' || role === 'employee';
  }
  if (pathname.startsWith('/maintenance')) {
    return (
      role === 'admin' ||
      role === 'manager' ||
      role === 'technician' ||
      role === 'employee'
    );
  }
  if (pathname.startsWith('/portal')) {
    return true;
  }
  return true;
}

export function getRoleLabel(role: UserRole | string | null | undefined): string {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'manager':
      return 'Manager';
    case 'technician':
      return 'Technician';
    case 'employee':
      return 'Employee';
    default:
      return 'Member';
  }
}
