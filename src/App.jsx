import { lazy, Suspense, useMemo } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Seo } from './components/Seo';
import { StoreLayout } from './components/Layout';
import { useRouter } from './hooks/useRouter';
import { AccountPage, AboutPage, BlogPage, CartPage, CategoriesPage, CheckoutPage, ContactPage, FAQPage, HomeClosing, HomePage, LegalPage, LoginPage, OrderConfirmationPage, PaymentStatusPage, ProductDetailPage, ResetPasswordPage, ReturnsPolicyPage, VerifyEmailPage, ReviewsPage, ShopPage, TrackingPage, WishlistPage } from './pages/storefront';
// The admin is loaded only when someone opens it, so shoppers never download it.
const loadAdmin = () => import('./pages/admin');
const adminPage = (name) => lazy(() => loadAdmin().then((m) => ({ default: m[name] })));
const AdminDashboard = adminPage('AdminDashboard');
const ProductManager = adminPage('ProductManager');
const CategoryManager = adminPage('CategoryManager');
const OrdersManager = adminPage('OrdersManager');
const ReturnsManager = adminPage('ReturnsManager');
const CustomersManager = adminPage('CustomersManager');
const MessagesPage = adminPage('MessagesPage');
const AnalyticsPage = adminPage('AnalyticsPage');
const MarketingPage = adminPage('MarketingPage');
const FinancePage = adminPage('FinancePage');
const SettingsPage = adminPage('SettingsPage');
const TeamPage = adminPage('TeamPage');
const ActivityLogPage = adminPage('ActivityLogPage');
const AdminLayout = lazy(() => import('./components/AdminLayout').then((m) => ({ default: m.AdminLayout })));

function AdminLoading() {
  return <div className="admin-loading" role="status" aria-live="polite"><span className="admin-loading__dot" aria-hidden="true" />Opening the admin…</div>;
}
import { can, PAGE_PERMISSION } from './utils/access';
import { Button } from './components/Common';

function RequireAdmin({ view, navigate, children }) {
  const { currentUser } = useStore();
  if (currentUser?.type !== 'admin') {
    return <StoreLayout view="login" navigate={navigate}><LoginPage navigate={navigate} mode="login" /></StoreLayout>;
  }
  if (!can(currentUser, PAGE_PERMISSION[view])) {
    return <AdminLayout view={view} navigate={navigate} title="Not part of your role">
      <div className="max-w-xl rounded-2xl border border-gold/20 bg-surface-1 p-6">
        <p className="text-[#D9D0C7]">Your role ({currentUser.role}) does not include this page. Ask the store owner if you need it.</p>
        <Button className="mt-5" onClick={() => navigate('admin.dashboard')}>Back to the overview</Button>
      </div>
    </AdminLayout>;
  }
  return children;
}

function AppRouter() {
  const { route, navigate } = useRouter();
  const { view, params } = route;

  const adminPages = useMemo(() => ({
    'admin.dashboard': <AdminDashboard view={view} navigate={navigate} params={params} />,
    'admin.products': <ProductManager view={view} navigate={navigate} params={params} />,
    'admin.categories': <CategoryManager view={view} navigate={navigate} params={params} />,
    'admin.orders': <OrdersManager view={view} navigate={navigate} params={params} />,
    'admin.returns': <ReturnsManager view={view} navigate={navigate} params={params} />,
    'admin.customers': <CustomersManager view={view} navigate={navigate} params={params} />,
    'admin.messages': <MessagesPage view={view} navigate={navigate} params={params} />,
    'admin.analytics': <AnalyticsPage view={view} navigate={navigate} params={params} />,
    'admin.marketing': <MarketingPage view={view} navigate={navigate} params={params} />,
    'admin.finance': <FinancePage view={view} navigate={navigate} params={params} />,
    'admin.settings': <SettingsPage view={view} navigate={navigate} params={params} />,
    'admin.team': <TeamPage view={view} navigate={navigate} params={params} />,
    'admin.activity': <ActivityLogPage view={view} navigate={navigate} params={params} />
  }), [view, navigate, params]);

  // hasOwn: an address like /constructor is not a page
  if (Object.hasOwn(adminPages, view)) return <><Seo view={view} params={params} /><ErrorBoundary key={view}><Suspense fallback={<AdminLoading />}><RequireAdmin view={view} navigate={navigate}>{adminPages[view]}</RequireAdmin></Suspense></ErrorBoundary></>;

  let page;
  switch (view) {
    case 'shop': page = <ShopPage navigate={navigate} params={params} />; break;
    case 'categories': page = <CategoriesPage navigate={navigate} />; break;
    case 'product': page = <ProductDetailPage navigate={navigate} params={params} />; break;
    case 'cart': page = <CartPage navigate={navigate} />; break;
    case 'checkout': page = <CheckoutPage navigate={navigate} />; break;
    case 'order-confirmation': page = <OrderConfirmationPage navigate={navigate} params={params} />; break;
    case 'payment-status': page = <PaymentStatusPage navigate={navigate} params={params} />; break;
    case 'wishlist': page = <WishlistPage navigate={navigate} />; break;
    case 'tracking': page = <TrackingPage params={params} />; break;
    case 'login': page = <LoginPage navigate={navigate} mode="login" params={params} />; break;
    case 'register': page = <LoginPage navigate={navigate} mode="register" />; break;
    case 'forgot-password': page = <LoginPage navigate={navigate} mode="forgot" />; break;
    case 'reset-password': page = <ResetPasswordPage navigate={navigate} params={params} />; break;
    case 'verify-email': page = <VerifyEmailPage navigate={navigate} params={params} />; break;
    case 'account': page = <AccountPage navigate={navigate} params={params} />; break;
    case 'contact': page = <ContactPage />; break;
    case 'about': page = <AboutPage navigate={navigate} />; break;
    case 'faq': page = <FAQPage navigate={navigate} />; break;
    case 'returns': page = <ReturnsPolicyPage navigate={navigate} />; break;
    case 'terms': page = <LegalPage type="terms" />; break;
    case 'privacy': page = <LegalPage type="privacy" />; break;
    case 'reviews': page = <ReviewsPage navigate={navigate} />; break;
    case 'blog': page = <BlogPage navigate={navigate} params={params} />; break;
    default:
      page = <HomePage navigate={navigate} />;
  }

  const home = !['shop','categories','product','cart','checkout','order-confirmation','payment-status','wishlist','tracking','login','register','forgot-password','reset-password','verify-email','account','contact','about','faq','returns','terms','privacy','reviews','blog'].includes(view);
  return <><Seo view={view} params={params} /><StoreLayout view={home ? 'home' : view} navigate={navigate} closing={home ? <HomeClosing navigate={navigate} /> : null}><ErrorBoundary key={`${view}:${JSON.stringify(params)}`}>{page}</ErrorBoundary></StoreLayout></>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider><AppRouter /></StoreProvider>
    </ErrorBoundary>
  );
}
