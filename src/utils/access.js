// Who may open which part of the dashboard. Mirrors ROLE_PERMISSIONS in the API (src/auth.js there),
// which is what actually enforces it; this copy only hides what a role cannot use.
export const PERMISSIONS = [
  { key: 'products.manage', label: 'Products and categories', desc: 'Add, edit, hide and delete products; upload photos; manage categories.' },
  { key: 'orders.manage', label: 'Orders', desc: 'See every order, record payments, add courier details, update and cancel.' },
  { key: 'returns.manage', label: 'Returns', desc: 'Review return requests, approve or decline, record refunds.' },
  { key: 'customers.manage', label: 'Customers', desc: 'See buyers, mark VIPs, block a buyer, keep notes.' },
  { key: 'messages.manage', label: 'Messages and reviews', desc: 'Read the contact form and product reviews, mark them handled.' },
  { key: 'marketing.manage', label: 'Marketing', desc: 'Create and schedule campaigns shown on the shop.' },
  { key: 'finance.view', label: 'Sales and finance', desc: 'See revenue, tax, refunds and the analytics reports.' },
  { key: 'settings.manage', label: 'Store settings', desc: 'Delivery fees, tax, contact details and the announcement banner.' },
  { key: 'team.manage', label: 'Team', desc: 'Add staff, change roles, suspend or remove accounts.' }
];
const ALL = PERMISSIONS.map((p) => p.key);

export const ROLE_PERMISSIONS = {
  OWNER: ALL,
  ADMIN: ALL.filter((k) => k !== 'team.manage'),
  PRODUCT_MANAGER: ['products.manage'],
  ORDER_MANAGER: ['orders.manage', 'returns.manage', 'customers.manage', 'messages.manage'],
  MARKETING_MANAGER: ['marketing.manage', 'customers.manage'],
  FINANCE_MANAGER: ['finance.view'],
  CUSTOMER_SUPPORT: ['orders.manage', 'returns.manage', 'customers.manage', 'messages.manage']
};

export const STAFF_ROLES = [
  { api: 'OWNER', label: 'Owner', desc: 'Runs the platform: everything, including the team.' },
  { api: 'ADMIN', label: 'Admin', desc: 'Runs the store day to day: everything except the team.' },
  { api: 'PRODUCT_MANAGER', label: 'Product Manager', desc: 'Products, photos and categories.' },
  { api: 'ORDER_MANAGER', label: 'Order Manager', desc: 'Orders, returns, customers and messages.' },
  { api: 'MARKETING_MANAGER', label: 'Marketing Manager', desc: 'Campaigns and customers.' },
  { api: 'FINANCE_MANAGER', label: 'Finance Manager', desc: 'Sales, tax and refund reports.' },
  { api: 'CUSTOMER_SUPPORT', label: 'Customer Support', desc: 'Orders, returns, customers and messages.' }
];

const byLabel = Object.fromEntries(STAFF_ROLES.map((r) => [r.label, r.api]));
export const roleKey = (role) => byLabel[role] || (role === 'Support' ? 'CUSTOMER_SUPPORT' : String(role || '').toUpperCase().replaceAll(' ', '_'));

export function permissionsOf(user) {
  if (!user || user.type !== 'admin') return [];
  if (Array.isArray(user.permissions) && user.permissions.length) return user.permissions;
  return ROLE_PERMISSIONS[roleKey(user.role)] || [];
}
export const can = (user, permission) => !permission || permissionsOf(user).includes(permission);

// the permission each dashboard page needs
export const PAGE_PERMISSION = {
  'admin.dashboard': null,
  'admin.products': 'products.manage',
  'admin.categories': 'products.manage',
  'admin.orders': 'orders.manage',
  'admin.returns': 'returns.manage',
  'admin.customers': 'customers.manage',
  'admin.messages': 'messages.manage',
  'admin.analytics': 'finance.view',
  'admin.marketing': 'marketing.manage',
  'admin.finance': 'finance.view',
  'admin.settings': 'settings.manage',
  'admin.team': 'team.manage',
  'admin.activity': 'team.manage'
};
