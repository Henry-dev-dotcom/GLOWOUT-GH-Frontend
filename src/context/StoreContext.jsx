import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { defaultCategories, defaultProducts, defaultReturns, defaultSettings, defaultTeam, demoCustomers } from '../data/defaultData';
import { downloadFile, isPaystackUrl, normalizeProduct, safeNumber, slugify, soundOr, todayISO, uid } from '../utils/helpers';
import {
  BACKEND_ENABLED,
  clearAuthToken,
  readStorefront,
  authApi,
  productApi,
  categoryApi,
  orderApi,
  paymentApi,
  returnApi,
  customerApi,
  settingsApi,
  marketingApi,
  teamApi,
  backendProductToLocal,
  localProductToBackend,
  backendCategoryToLocal,
  localCategoryToBackend,
  backendUserToLocal,
  localTeamUserToBackend,
  backendCustomerToLocal,
  localCustomerToBackend,
  backendOrderToLocal,
  checkoutToBackend,
  backendReturnToLocal,
  localReturnToBackend,
  backendCampaignToLocal,
  localCampaignToBackend,
  backendSettingsToLocal,
  localSettingsToBackend
} from '../services';
import { can } from '../utils/access';
import { keepOn, readPush, signedOut } from '../utils/push';

const StoreContext = createContext(null);
const LS_PREFIX = 'glowoutgh_react_';

function useLocalState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(LS_PREFIX + key);
      return raw ? soundOr(JSON.parse(raw), initialValue) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(LS_PREFIX + key, JSON.stringify(value)); } catch {}
  }, [key, value]);
  return [value, setValue];
}

// Staff see every customer's name, phone and address. Those lists stay in this browser tab (a reload is
// still instant) and go when it closes, instead of being written to the disk of a phone or shared computer.
function useStaffState(key, initialValue) {
  const read = () => { try { const raw = sessionStorage.getItem(LS_PREFIX + key); return raw ? soundOr(JSON.parse(raw), initialValue) : initialValue; } catch { return initialValue; } };
  const [value, setValue] = useState(read);
  useEffect(() => {
    try {
      localStorage.removeItem(LS_PREFIX + key); // left by earlier versions of the shop
      sessionStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}
const usePrivateState = BACKEND_ENABLED ? useStaffState : useLocalState; // without a server this browser is the only copy

// Orders: a shopper's own stay on their device so they can come back to them; staff's list does not.
function useOrders() {
  const isStaff = () => { try { return JSON.parse(localStorage.getItem(LS_PREFIX + 'current_user'))?.type === 'admin'; } catch { return false; } };
  const [value, setValue] = useState(() => { try { return soundOr(JSON.parse(sessionStorage.getItem(LS_PREFIX + 'orders') || localStorage.getItem(LS_PREFIX + 'orders')), []); } catch { return []; } });
  useEffect(() => {
    try {
      const [here, gone] = BACKEND_ENABLED && isStaff() ? [sessionStorage, localStorage] : [localStorage, sessionStorage];
      gone.removeItem(LS_PREFIX + 'orders');
      here.setItem(LS_PREFIX + 'orders', JSON.stringify(value));
    } catch {}
  }, [value]);
  return [value, setValue];
}

const toApiOrderStatus = (status) => String(status || 'PROCESSING').toUpperCase().replaceAll(' ', '_');
const toApiPaymentStatus = (status) => String(status || 'UNPAID').toUpperCase().replaceAll(' ', '_');

export function StoreProvider({ children }) {
  const [settings, setSettingsLocal] = useLocalState('settings', defaultSettings);
  const [products, setProducts] = useLocalState('products_v3', defaultProducts);
  const [categories, setCategories] = useLocalState('categories_v2', defaultCategories);
  const [cart, setCart] = useLocalState('cart', []);
  const [wishlist, setWishlist] = useLocalState('wishlist', []);
  const [orders, setOrders] = useOrders();
  const [returns, setReturns] = usePrivateState('returns_v2', defaultReturns);
  const [team, setTeam] = usePrivateState('team_v2', defaultTeam);
  const [customersManual, setCustomersManual] = usePrivateState('customers_v2', demoCustomers);
  const [campaigns, setCampaignsLocal] = useLocalState('campaigns', [
    { id: 'camp_1', title: 'Weekend Glow Drop', description: 'Feature perfumes and skincare bundles for the weekend.', active: true },
    { id: 'camp_2', title: 'Wig Care Week', description: 'Promote wig units with care instructions and bundle offer.', active: false }
  ]);
  const [currentUser, setCurrentUser] = useLocalState('current_user', null);
  const [savedAddresses, setSavedAddresses] = useLocalState('saved_addresses', []);
  const [apiStatus, setApiStatus] = useState({ enabled: BACKEND_ENABLED, connected: false, loading: false, message: BACKEND_ENABLED ? 'Backend not checked yet.' : 'Backend integration disabled.', lastSync: '', lastError: '' });

  const fulfilmentTimers = useRef({});
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const productsById = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const visibleCategories = useMemo(() => categories.filter((c) => c.visible).sort((a, b) => safeNumber(a.order) - safeNumber(b.order)), [categories]);

  function apiTask(label, task, { silent = false, resync = false } = {}) {
    if (!BACKEND_ENABLED) return Promise.resolve(null);
    if (!silent) setApiStatus((s) => ({ ...s, loading: true, message: `${label}...`, lastError: '' }));
    return Promise.resolve()
      .then(task)
      .then((result) => {
        setApiStatus((s) => ({ ...s, connected: true, loading: false, message: `${label} completed.`, lastSync: new Date().toISOString(), lastError: '' }));
        return result;
      })
      .catch((error) => {
        const answered = Boolean(error?.status);
        setApiStatus((s) => ({ ...s, connected: answered, loading: false, message: answered ? `${label} failed.` : 'Using local fallback data.', lastError: error?.message || String(error) }));
        // the server said no: reload its copy so the screen never shows a change that was not saved
        if (resync && answered) setTimeout(() => { syncPublicData().then(() => { if (currentUserRef.current?.type === 'admin') syncAdminData(); }); }, 0);
        return null;
      });
  }

  // What the shop shows. Shoppers get it in one request that Vercel answers from its copy; staff ask the API
  // itself, because they also see hidden products and must see their own changes at once.
  // `fresh`: today's prices and stock (cart and checkout). `again`: how often an old copy was asked for again.
  const publicTurn = useRef({ asked: 0, shown: 0 });
  async function readPublic(fresh, staff) {
    if (!staff) return readStorefront({ fresh });
    const [apiProducts, apiCategories, apiSettings, apiCampaigns] = await Promise.all([productApi.list(), categoryApi.list(), settingsApi.read(), marketingApi.list()].map((p, i) => (i ? p.catch(() => null) : p)));
    return { products: apiProducts, categories: apiCategories, settings: apiSettings, campaigns: apiCampaigns };
  }
  async function syncPublicData({ fresh = false, again = 0, staff = currentUserRef.current?.type === 'admin' } = {}) {
    if (!BACKEND_ENABLED) return { ok: false, message: 'Backend disabled.' };
    const turn = ++publicTurn.current.asked;
    setApiStatus((s) => ({ ...s, loading: true, message: 'Syncing public storefront data…', lastError: '' }));
    try {
      const { products: apiProducts, categories: apiCategories, settings: apiSettings, campaigns: apiCampaigns, old } = await readPublic(fresh, staff);
      // Vercel's copy was past its time, and a new one is on its way: ask again soon (the API may need a minute to wake)
      if (old && again < 3) setTimeout(() => syncPublicData({ again: again + 1 }), [3000, 15000, 60000][again]);
      if (turn < publicTurn.current.shown) return { ok: true }; // a later question was answered first
      publicTurn.current.shown = turn;
      if (Array.isArray(apiProducts)) setProducts(apiProducts.map(backendProductToLocal));
      if (Array.isArray(apiCategories)) setCategories(apiCategories.map(backendCategoryToLocal));
      if (apiSettings && typeof apiSettings === 'object' && !Array.isArray(apiSettings)) setSettingsLocal((old) => ({ ...old, ...backendSettingsToLocal(apiSettings) }));
      if (Array.isArray(apiCampaigns)) setCampaignsLocal(apiCampaigns.map(backendCampaignToLocal));
      setApiStatus({ enabled: true, connected: true, loading: false, message: 'Backend public data synced.', lastSync: new Date().toISOString(), lastError: '' });
      return { ok: true };
    } catch (error) {
      setApiStatus({ enabled: true, connected: false, loading: false, message: 'Backend unavailable. The frontend is using local fallback data.', lastSync: '', lastError: error?.message || String(error) });
      return { ok: false, message: error?.message || String(error) };
    }
  }

  async function syncAdminData(forUser) {
    if (!BACKEND_ENABLED) return { ok: false, message: 'Backend disabled.' };
    return apiTask('Syncing admin data', async () => {
      // ask only for what this role may read
      const user = forUser || currentUserRef.current;
      const may = (p) => can(user, p);
      const [apiOrders, apiReturns, apiCustomers, apiTeam] = await Promise.all([
        may('orders.manage') || may('finance.view') ? orderApi.list().catch(() => null) : null,
        may('returns.manage') ? returnApi.list().catch(() => null) : null,
        may('customers.manage') ? customerApi.list().catch(() => null) : null,
        may('team.manage') ? teamApi.list().catch(() => null) : null
      ]);
      if (Array.isArray(apiOrders)) setOrders(apiOrders.map(backendOrderToLocal));
      if (Array.isArray(apiReturns)) setReturns(apiReturns.map(backendReturnToLocal));
      if (Array.isArray(apiCustomers)) setCustomersManual(apiCustomers.map(backendCustomerToLocal));
      if (Array.isArray(apiTeam)) setTeam(apiTeam.map(backendUserToLocal));
      return { ok: true };
    }, { silent: false }) || { ok: false };
  }

  async function syncCustomerData() {
    if (!BACKEND_ENABLED) return null;
    return apiTask('Loading your orders', async () => {
      const [apiOrders, apiReturns] = await Promise.all([orderApi.list().catch(() => null), returnApi.list().catch(() => null)]);
      if (Array.isArray(apiOrders)) setOrders(apiOrders.map(backendOrderToLocal));
      if (Array.isArray(apiReturns)) setReturns(apiReturns.map(backendReturnToLocal));
    }, { silent: true });
  }
  // someone has just signed in: staff also get the hidden products a shopper's copy leaves out
  const syncSignedIn = (user) => { keepOn(user, true); return Promise.all([syncForUser(user), user?.type === 'admin' && syncPublicData({ staff: true })]); };
  const syncForUser = (user) => (user?.type === 'admin' ? syncAdminData(user) : syncCustomerData());

  async function syncWithBackend() {
    const publicResult = await syncPublicData();
    if (currentUser) await syncForUser(currentUser);
    return publicResult;
  }

  useEffect(() => {
    syncPublicData();
    if (BACKEND_ENABLED && !currentUser) keepOn(null);
    if (!BACKEND_ENABLED || !currentUser) return;
    authApi.profile().then((data) => {
      const user = backendUserToLocal(data?.user || data);
      keepOn(user);
      setCurrentUser((old) => ({ ...old, ...user }));
      syncForUser(user);
    }).catch((error) => { if (error?.status === 401) clearPrivateData(); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // a notification arrived while the shop is open: show the order as it is now
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const news = (event) => { if (event.data === 'refresh' && currentUserRef.current) syncForUser(currentUserRef.current); };
    navigator.serviceWorker.addEventListener('message', news);
    return () => navigator.serviceWorker.removeEventListener('message', news);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function upsertProduct(raw) {
    const product = normalizeProduct({
      ...raw,
      id: raw.id || uid('p'),
      sku: raw.sku || `GOGH-${Date.now().toString().slice(-5)}`,
      createdAt: raw.createdAt || todayISO()
    });
    setProducts((list) => list.some((p) => p.id === product.id) ? list.map((p) => p.id === product.id ? product : p) : [product, ...list]);
    apiTask('Saving product to backend', async () => {
      const payload = localProductToBackend(product);
      // stock that was not edited is left alone: sales since this list was loaded must still count
      if (raw.id && products.some((p) => p.id === raw.id && safeNumber(p.stock) === product.stock)) delete payload.stock;
      const saved = raw.id ? await productApi.update(raw.id, payload) : await productApi.create(payload);
      const mapped = backendProductToLocal(saved);
      setProducts((list) => list.map((p) => p.id === product.id ? mapped : p));
      return mapped;
    }, { silent: true, resync: true });
    return product;
  }
  // shows or hides products in the shop, and nothing else about them
  function setAvailability(ids, available) {
    setProducts((list) => list.map((p) => (ids.includes(p.id) ? { ...p, available } : p)));
    ids.forEach((id) => apiTask(available ? 'Showing the product' : 'Hiding the product', () => productApi.updateAvailability(id, available ? 'ACTIVE' : 'HIDDEN'), { silent: true, resync: true }));
  }
  function deleteProduct(id) {
    setProducts((list) => list.filter((p) => p.id !== id));
    setCart((list) => list.filter((item) => item.productId !== id));
    setWishlist((list) => list.filter((x) => x !== id));
    apiTask('Deleting product from backend', () => productApi.remove(id), { silent: true, resync: true });
  }
  function duplicateProduct(product) {
    if (BACKEND_ENABLED && product.id) {
      apiTask('Duplicating product in backend', async () => {
        const copy = backendProductToLocal(await productApi.duplicate(product.id));
        setProducts((list) => [copy, ...list]);
        return copy;
      }, { silent: true });
    }
    return upsertProduct({ ...product, id: '', name: `${product.name} Copy`, sku: `${product.sku || 'SKU'}-COPY`, createdAt: todayISO() });
  }

  function upsertCategory(raw) {
    const oldCategory = categories.find((c) => c.id === raw.id);
    const slug = raw.slug ? slugify(raw.slug) : slugify(raw.name);
    const category = { ...raw, id: raw.id || uid('cat'), slug, createdAt: raw.createdAt || todayISO(), order: safeNumber(raw.order, categories.length + 1) };
    setCategories((list) => list.some((c) => c.id === category.id) ? list.map((c) => c.id === category.id ? category : c) : [...list, category]);
    if (oldCategory && oldCategory.slug !== category.slug) setProducts((list) => list.map((product) => product.category === oldCategory.slug ? { ...product, category: category.slug } : product));
    apiTask('Saving category to backend', async () => {
      const payload = localCategoryToBackend(category);
      const saved = raw.id ? await categoryApi.update(raw.id, payload) : await categoryApi.create(payload);
      const mapped = backendCategoryToLocal(saved);
      setCategories((list) => list.map((c) => c.id === category.id ? mapped : c));
      return mapped;
    }, { silent: true, resync: true });
    return category;
  }
  function deleteCategory(id) {
    const category = categories.find((c) => c.id === id);
    if (!category || category.core) return false;
    if (products.some((p) => p.category === category.slug)) return false;
    setCategories((list) => list.filter((c) => c.id !== id));
    setProducts((list) => list.map((p) => p.category === category.slug ? { ...p, category: 'perfumes' } : p));
    apiTask('Deleting category from backend', () => categoryApi.remove(id), { silent: true, resync: true });
    return true;
  }
  function toggleCategory(id, field) {
    setCategories((list) => list.map((c) => {
      if (c.id !== id) return c;
      const next = { ...c, [field]: !c[field] };
      apiTask('Updating category status', () => categoryApi.update(id, localCategoryToBackend(next)), { silent: true, resync: true });
      return next;
    }));
  }
  function resetCategories() { setCategories(defaultCategories); }

  function addToCart(productId, qty = 1) {
    const product = productsById[productId];
    if (!product || !product.available || product.stock <= 0) return false;
    setCart((list) => {
      const existing = list.find((item) => item.productId === productId);
      if (existing) return list.map((item) => item.productId === productId ? { ...item, qty: Math.min(item.qty + qty, product.stock) } : item);
      return [...list, { productId, qty: Math.min(qty, product.stock) }];
    });
    return true;
  }
  function updateCartQty(productId, qty) {
    const product = productsById[productId];
    const nextQty = Math.max(0, Math.min(safeNumber(qty), product?.stock || 0));
    setCart((list) => nextQty === 0 ? list.filter((item) => item.productId !== productId) : list.map((item) => item.productId === productId ? { ...item, qty: nextQty } : item));
  }
  function removeFromCart(productId) { setCart((list) => list.filter((item) => item.productId !== productId)); }
  function clearCart() { setCart([]); }
  function toggleWishlist(productId) { setWishlist((list) => list.includes(productId) ? list.filter((id) => id !== productId) : [...list, productId]); }
  function saveForLater(productId) { toggleWishlist(productId); removeFromCart(productId); }

  const cartItems = useMemo(() => cart.map((item) => ({ ...item, product: productsById[item.productId] })).filter((item) => item.product), [cart, productsById]);
  const cartTotals = useMemo(() => {
    const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0);
    const shipping = subtotal <= 0 || subtotal >= safeNumber(settings.freeDeliveryThreshold) ? 0 : safeNumber(settings.deliveryFee);
    const tax = subtotal * safeNumber(settings.taxRate) / 100;
    const total = subtotal + shipping + tax;
    return { subtotal, shipping, discount: 0, tax, total };
  }, [cartItems, settings]);

  // Places an order. Returns { ok, order, message }.
  //
  // When the backend is enabled it is the single source of truth: the order is
  // only considered placed if the server creates it (the server also re-prices
  // everything from the database, so client totals can't be tampered with). If
  // the API call fails we surface the error and DO NOT fabricate a local order
  // or decrement local stock — a "successful" checkout that only ever existed
  // in the shopper's browser would be an order we could never fulfil.
  //
  // The local-only path runs solely when the backend is disabled (offline demo
  // mode), where saving to localStorage is the intended behaviour.
  async function placeOrder(customer, paymentMethod = 'Mobile Money', checkoutDetails = {}) {
    if (!cartItems.length) return { ok: false, message: 'Your cart is empty.' };
    const totals = checkoutDetails.totals || cartTotals;

    if (BACKEND_ENABLED) {
      let errorMessage = '';
      const backendOrder = await apiTask('Placing your order', () =>
        orderApi.checkout(checkoutToBackend(customer, cartItems, paymentMethod, { ...checkoutDetails, totals }))
          .catch((error) => { errorMessage = error?.message || ''; throw error; }), { silent: false });
      if (!backendOrder) {
        return { ok: false, message: errorMessage || 'We could not place your order. Please check your connection and try again.' };
      }
      const finalOrder = backendOrderToLocal(backendOrder);
      setOrders((list) => [finalOrder, ...list]);
      // Refresh stock from the server's authoritative product list so the
      // storefront reflects the decrement the backend already performed.
      syncPublicData({ fresh: true });
      clearCart();
      return { ok: true, order: finalOrder };
    }

    const paymentStatus = checkoutDetails.paymentStatus || (paymentMethod === 'Cash on Delivery' ? 'unpaid' : 'pending');
    const localOrder = {
      id: `GH-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      status: checkoutDetails.status || 'processing',
      paid: paymentStatus === 'paid', paymentStatus, paymentMethod,
      deliveryMethod: checkoutDetails.deliveryMethod || 'Standard delivery', deliveryWindow: checkoutDetails.deliveryWindow || '', deliveryFee: safeNumber(totals.shipping),
      paymentReference: checkoutDetails.paymentReference || '', paymentDetails: checkoutDetails.paymentDetails || {}, courier: '', trackingCode: '', notes: checkoutDetails.notes || '', customer,
      items: cartItems.map((item) => ({ productId: item.product.id, name: item.product.name, qty: item.qty, price: item.product.price, image: item.product.images?.[0] || '' })),
      subtotal: safeNumber(totals.subtotal), shipping: safeNumber(totals.shipping), tax: safeNumber(totals.tax), discount: safeNumber(totals.discount), total: safeNumber(totals.total)
    };
    setOrders((list) => [localOrder, ...list]);
    setProducts((list) => list.map((product) => {
      const bought = cartItems.find((item) => item.product.id === product.id);
      return bought ? { ...product, stock: Math.max(0, safeNumber(product.stock) - bought.qty) } : product;
    }));
    clearCart();
    return { ok: true, order: localOrder };
  }
  // Starts a Paystack transaction for a backend order and returns the hosted
  // checkout URL the customer should be redirected to.
  async function startPaystackPayment(order) {
    if (!BACKEND_ENABLED || !order?.backendId) {
      return { ok: false, message: 'Online payment is unavailable right now. Our team will contact you to complete payment.' };
    }
    try {
      const data = await paymentApi.initialize(order.backendId);
      if (isPaystackUrl(data?.authorization_url)) return { ok: true, url: data.authorization_url, reference: data.reference || '' };
      return { ok: false, message: 'Could not start the payment. Please try again.' };
    } catch (error) {
      return { ok: false, message: error?.message || 'Could not start the payment. Please try again.' };
    }
  }

  // Verifies a Paystack payment by reference (used when the customer returns
  // from the hosted payment page) and syncs the local copy of the order.
  async function verifyPayment(reference) {
    if (!BACKEND_ENABLED || !reference) return { ok: false, message: 'Payment verification is unavailable.' };
    try {
      const payment = await paymentApi.verify(reference);
      const status = String(payment?.status || '').toLowerCase();
      const orderNumber = payment?.order?.orderNumber || '';
      setOrders((list) => list.map((o) => (o.backendId && o.backendId === payment?.orderId) || (orderNumber && o.id === orderNumber)
        ? { ...o, paid: status === 'paid', paymentStatus: status || o.paymentStatus, paymentReference: payment?.reference || o.paymentReference, status: status === 'paid' ? 'processing' : o.status }
        : o));
      return { ok: true, status, orderId: orderNumber, payment };
    } catch (error) {
      return { ok: false, message: error?.message || 'Could not verify the payment.' };
    }
  }

  // sends only what changed; typed courier details wait for a pause in typing; the server's copy wins
  function upsertOrder(order) {
    const prev = orders.find((o) => o.id === order.id) || {};
    setOrders((list) => list.some((o) => o.id === order.id) ? list.map((o) => o.id === order.id ? order : o) : [order, ...list]);
    const targetId = order.backendId || order.id;
    const apply = (saved) => { if (saved) { const mapped = backendOrderToLocal(saved); setOrders((list) => list.map((o) => o.id === mapped.id ? { ...o, ...mapped } : o)); } };
    if (order.status !== prev.status || order.paymentStatus !== prev.paymentStatus) {
      apiTask('Updating the order', async () => {
        if (order.status !== prev.status) apply(await orderApi.updateStatus(targetId, toApiOrderStatus(order.status)));
        if (order.paymentStatus !== prev.paymentStatus) apply(await orderApi.updatePayment(targetId, toApiPaymentStatus(order.paymentStatus)));
      }, { silent: true, resync: true });
    }
    if (order.courier !== prev.courier || order.trackingCode !== prev.trackingCode || order.notes !== prev.notes) {
      clearTimeout(fulfilmentTimers.current[order.id]);
      fulfilmentTimers.current[order.id] = setTimeout(() => {
        apiTask('Saving courier details', async () => apply(await orderApi.updateFulfillment(targetId, { courierName: order.courier || '', trackingCode: order.trackingCode || '', fulfillmentNote: order.notes || '' })), { silent: true, resync: true });
      }, 700);
    }
  }
  function deleteOrder(id) {
    const order = orders.find((o) => o.id === id);
    setOrders((list) => list.filter((o) => o.id !== id));
    apiTask('Deleting backend order', () => orderApi.remove(order?.backendId || id), { silent: true, resync: true });
  }


  function upsertReturn(raw) {
    const ret = { ...raw, id: raw.id || `RET-${Date.now().toString().slice(-5)}`, createdAt: raw.createdAt || todayISO() };
    setReturns((list) => list.some((r) => r.id === ret.id) ? list.map((r) => r.id === ret.id ? ret : r) : [ret, ...list]);
    apiTask('Saving return to backend', async () => {
      const payload = localReturnToBackend(ret);
      const saved = raw.id ? await returnApi.update(raw.id, payload) : await returnApi.create(payload);
      const mapped = backendReturnToLocal(saved);
      setReturns((list) => list.map((r) => r.id === ret.id ? mapped : r));
      return mapped;
    }, { silent: true, resync: true });
    return ret;
  }
  // a buyer's return request waits for the server, which checks the order is theirs
  async function requestReturn(raw) {
    if (!BACKEND_ENABLED) return { ok: true, ret: upsertReturn(raw) };
    try {
      const saved = backendReturnToLocal(await returnApi.create(localReturnToBackend({ ...raw, status: undefined })));
      setReturns((list) => [saved, ...list.filter((r) => r.id !== saved.id)]);
      return { ok: true, ret: saved };
    } catch (error) {
      return { ok: false, message: error?.message || 'Your request was not sent. Try again.' };
    }
  }
  function deleteReturn(id) { setReturns((list) => list.filter((r) => r.id !== id)); apiTask('Deleting return from backend', () => returnApi.remove(id), { silent: true, resync: true }); }

  const customers = useMemo(() => {
    const map = new Map(customersManual.map((c) => [c.email, { ...c }]));
    orders.forEach((order) => {
      const email = order.customer?.email || `guest-${order.id}@local`;
      const existing = map.get(email) || { id: uid('cust'), name: order.customer?.name || 'Guest Customer', email, phone: order.customer?.phone || '', city: order.customer?.city || '', vip: false, blocked: false, orders: 0, spend: 0 };
      existing.orders = safeNumber(existing.orders) + 1;
      existing.spend = safeNumber(existing.spend) + safeNumber(order.total);
      map.set(email, existing);
    });
    return [...map.values()];
  }, [customersManual, orders]);
  function upsertCustomer(raw) {
    const customer = { ...raw, id: raw.id || uid('cust'), email: String(raw.email || '').trim().toLowerCase() };
    setCustomersManual((list) => list.some((c) => c.id === customer.id || c.email?.toLowerCase() === customer.email) ? list.map((c) => (c.id === customer.id || c.email?.toLowerCase() === customer.email) ? { ...c, ...customer } : c) : [customer, ...list]);
    apiTask('Updating backend customer', () => customerApi.update(customer.id, localCustomerToBackend(customer)), { silent: true, resync: true });
    return customer;
  }
  function deleteCustomer(id) { setCustomersManual((list) => list.filter((c) => c.id !== id)); }

  // team changes wait for the server, so the owner sees its answer (a duplicate email, the last-owner rule)
  async function upsertTeamUser(raw) {
    const isNew = !raw.id || !team.some((u) => u.id === raw.id);
    const { password, ...localUser } = { ...raw, id: raw.id || uid('user') };
    if (!BACKEND_ENABLED) {
      setTeam((list) => list.some((u) => u.id === localUser.id) ? list.map((u) => u.id === localUser.id ? localUser : u) : [localUser, ...list]);
      return { ok: true, user: localUser };
    }
    try {
      const payload = localTeamUserToBackend({ ...localUser, password });
      const saved = backendUserToLocal(isNew ? await teamApi.create(payload) : await teamApi.update(raw.id, payload));
      setTeam((list) => list.some((u) => u.id === saved.id) ? list.map((u) => u.id === saved.id ? saved : u) : [saved, ...list]);
      return { ok: true, user: saved };
    } catch (error) {
      return { ok: false, message: error?.message || 'The team change was not saved. Try again.' };
    }
  }
  async function deleteTeamUser(id) {
    if (id === currentUser?.id) return { ok: false, message: 'You cannot remove yourself.' };
    if (BACKEND_ENABLED) {
      try { await teamApi.remove(id); } catch (error) { return { ok: false, message: error?.message || 'Not removed. Try again.' }; }
    }
    setTeam((list) => list.filter((u) => u.id !== id));
    return { ok: true };
  }

  async function login(email, password) {
    const normalEmail = String(email || '').trim().toLowerCase();
    const normalPassword = String(password || '');
    if (!BACKEND_ENABLED) return { ok: false, message: 'Login is temporarily unavailable. Please try again shortly.' };
    let errorMessage = '';
    const backendResult = await apiTask('Logging in', () => authApi.login({ email: normalEmail, password: normalPassword }).catch((error) => { errorMessage = error?.message || ''; throw error; }), { silent: false });
    if (backendResult?.user) {
      const user = backendUserToLocal(backendResult.user);
      setCurrentUser(user);
      await syncSignedIn(user);
      return { ok: true, user, source: 'backend' };
    }
    return { ok: false, message: errorMessage || 'Login failed. Check your email and password, then try again.' };
  }

  async function loginWithGoogle(credential) {
    if (!credential) return { ok: false, message: 'Google sign-in was cancelled.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Google sign-in requires the backend API to be enabled.' };
    const backendResult = await apiTask('Verifying Google sign-in', () => authApi.google(credential), { silent: false });
    if (backendResult?.user) {
      const user = backendUserToLocal(backendResult.user);
      setCurrentUser(user);
      await syncSignedIn(user);
      return { ok: true, user, source: 'backend' };
    }
    return { ok: false, message: 'Google sign-in failed. Make sure you already have an account with this email.' };
  }

  async function registerCustomer(raw) {
    const email = String(raw.email || '').trim().toLowerCase();
    if (!raw.name || !email || !raw.password) return { ok: false, message: 'Name, email and password are required.' };
    if (raw.password.length < 8) return { ok: false, message: 'Password must be at least 8 characters.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Registration is temporarily unavailable. Please try again shortly.' };
    let errorMessage = '';
    const backendResult = await apiTask('Creating account', () => authApi.register({ name: raw.name, email, phone: raw.phone || undefined, password: raw.password, role: 'CUSTOMER' }).catch((error) => { errorMessage = error?.message || ''; throw error; }), { silent: false });
    if (backendResult?.user) {
      const user = backendUserToLocal(backendResult.user);
      setCurrentUser(user);
      keepOn(user, true);
      await syncCustomerData();
      return { ok: true, user, source: 'backend' };
    }
    return { ok: false, message: errorMessage || 'Unable to create your account right now. Please try again.' };
  }

  async function updateCurrentUserProfile(raw) {
    if (!currentUser) return { ok: false, message: 'No active account.' };
    // the email is changed only through changeEmail (password + a link to the new address)
    const updated = { ...currentUser, name: raw.name || currentUser.name, phone: raw.phone ?? currentUser.phone };
    if (!BACKEND_ENABLED) { setCurrentUser(updated); return { ok: true, user: updated }; }
    try {
      const data = await authApi.updateProfile({ name: updated.name, phone: raw.phone, address: raw.address, city: raw.city, region: raw.region });
      const user = { ...updated, ...backendUserToLocal(data?.user || data) };
      setCurrentUser(user);
      return { ok: true, user };
    } catch (error) {
      return { ok: false, message: error?.message || 'We could not save your details. Try again.' };
    }
  }

  async function changePassword(currentPassword, nextPassword) {
    if (!currentUser) return { ok: false, message: 'Login required.' };
    if (!nextPassword || nextPassword.length < 8) return { ok: false, message: 'New password must be at least 8 characters.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Password changes are temporarily unavailable. Please try again shortly.' };
    let errorMessage = '';
    const result = await apiTask('Updating password', () => authApi.changePassword({ currentPassword, newPassword: nextPassword }).catch((error) => { errorMessage = error?.message || ''; throw error; }), { silent: false });
    if (result !== null) { keepOn(currentUser, true); return { ok: true, message: 'Password updated.' }; } // a new password stops notifications everywhere else
    return { ok: false, message: errorMessage || 'Unable to update your password. Check your current password and try again.' };
  }

  // reloads the signed-in account (after confirming an email, for example) and the orders it can now see
  async function refreshAccount() {
    if (!BACKEND_ENABLED || !currentUser) return null;
    try {
      const data = await authApi.profile();
      const user = { ...currentUser, ...backendUserToLocal(data?.user || data) };
      setCurrentUser(user);
      await syncSignedIn(user);
      return user;
    } catch { return null; }
  }

  // confirms an email from a link: a new account's email, or a change of email (change = true)
  async function verifyEmail(token, change = false) {
    if (!token) return { ok: false, message: 'This link is missing its token.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Email confirmation is temporarily unavailable.' };
    try {
      await (change ? authApi.confirmEmailChange(token) : authApi.verifyEmail(token));
      await refreshAccount();
      return { ok: true };
    } catch (error) {
      return { ok: false, code: error?.payload?.code, message: error?.message || 'This link is invalid or has expired.' };
    }
  }

  async function resendVerification() {
    if (!BACKEND_ENABLED || !currentUser) return { ok: false, message: 'Sign in first.' };
    try {
      await authApi.resendVerification();
      return { ok: true, message: `We sent a new link to ${currentUser.email}. Check your inbox and spam folder.` };
    } catch (error) {
      return { ok: false, message: error?.message || 'The email was not sent. Try again in a few minutes.' };
    }
  }

  async function changeEmail(newEmail, currentPassword) {
    if (!currentUser) return { ok: false, message: 'Sign in first.' };
    const email = String(newEmail || '').trim().toLowerCase();
    if (!email) return { ok: false, message: 'Enter the new email.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Email changes are temporarily unavailable.' };
    try {
      await authApi.changeEmail({ newEmail: email, currentPassword });
      return { ok: true, message: `We sent a link to ${email}. Your email changes when you open it.` };
    } catch (error) {
      return { ok: false, message: error?.message || 'Your email was not changed. Try again.' };
    }
  }

  // the signed-in person's data, as a file they keep (Ghana's Data Protection Act: the right of access)
  async function downloadMyData() {
    if (!BACKEND_ENABLED || !currentUser) return { ok: false, message: 'Sign in first.' };
    try {
      const data = await authApi.myData();
      downloadFile(`glowout-my-data-${todayISO()}.json`, JSON.stringify(data, null, 2));
      return { ok: true, message: 'Your data is downloaded: a JSON file you can open in any text editor.' };
    } catch (error) {
      return { ok: false, message: error?.message || 'The download did not start. Try again.' };
    }
  }

  async function deleteMyAccount(currentPassword, confirm) {
    if (!BACKEND_ENABLED || !currentUser) return { ok: false, message: 'Sign in first.' };
    try {
      await authApi.deleteAccount({ currentPassword, confirm });
      logout();
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error?.message || 'Your account was not deleted. Try again.' };
    }
  }

  // staff: a customer's data request (export or erase)
  async function exportCustomerData(customer) {
    try {
      const data = await customerApi.exportData(customer.id);
      downloadFile(`customer-data-${customer.email}-${todayISO()}.json`, JSON.stringify(data, null, 2));
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error?.message || 'The export did not download. Try again.' };
    }
  }
  async function eraseCustomer(customer) {
    try {
      const result = await customerApi.erase(customer.id);
      setCustomersManual((list) => list.filter((c) => c.id !== customer.id));
      await syncForUser(currentUser);
      return { ok: true, message: `${customer.name}'s personal data is erased. ${result?.orders || 0} past order(s) are kept for the accounts without their details.` };
    } catch (error) {
      return { ok: false, message: error?.message || 'Nothing was erased. Try again.' };
    }
  }

  async function requestPasswordReset(email) {
    const normalEmail = String(email || '').trim().toLowerCase();
    if (!normalEmail) return { ok: false, message: 'Enter your email address.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Password reset is temporarily unavailable. Please contact support.' };
    try {
      await authApi.requestPasswordReset(normalEmail);
    } catch {
      // The backend always returns success to avoid leaking which emails
      // exist; a thrown error here means a network/server problem, not a
      // missing account. We still show the same neutral message.
    }
    return { ok: true, message: 'If an account exists for that email, a reset link has been sent. Check your inbox.' };
  }

  async function resetPassword(token, newPassword) {
    if (!token) return { ok: false, message: 'This reset link is missing its token.' };
    if (!newPassword || newPassword.length < 8) return { ok: false, message: 'New password must be at least 8 characters.' };
    if (!BACKEND_ENABLED) return { ok: false, message: 'Password reset requires the backend API to be enabled.' };
    try {
      await authApi.resetPassword(token, newPassword);
      return { ok: true, message: 'Password updated. You can now sign in with your new password.' };
    } catch (error) {
      return { ok: false, message: error?.message || 'This reset link is invalid or has expired.' };
    }
  }

  function upsertAddress(raw) {
    if (!currentUser) return null;
    const address = { ...raw, id: raw.id || uid('addr'), userEmail: currentUser.email, createdAt: raw.createdAt || todayISO() };
    setSavedAddresses((list) => list.some((item) => item.id === address.id) ? list.map((item) => item.id === address.id ? address : item) : [address, ...list]);
    return address;
  }
  function deleteAddress(id) { setSavedAddresses((list) => list.filter((address) => address.id !== id)); }

  function logout() {
    // Clears the httpOnly auth cookie server-side. Local state is cleared at once, whatever the network
    // does; the promise lets a caller who signs in again right after wait for the old session to end.
    const done = BACKEND_ENABLED ? apiTask('Signing out', () => authApi.logout(readPush().endpoint), { silent: true, resync: true }).catch(() => {}) : Promise.resolve();
    signedOut();
    clearAuthToken();
    clearPrivateData();
    return done;
  }
  function clearPrivateData() {
    setCurrentUser(null);
    setOrders([]);
    setReturns([]);
    setCustomersManual([]);
    setTeam([]);
    setSavedAddresses([]);
    if (!BACKEND_ENABLED) return;
    // staff also see hidden products and unpublished campaigns: those do not stay on this device
    setProducts((list) => list.filter((p) => p.available));
    setCategories((list) => list.filter((c) => c.visible));
    setCampaignsLocal((list) => list.filter((c) => c.active));
  }

  function setSettings(nextSettings) {
    setSettingsLocal(nextSettings);
    apiTask('Saving settings to backend', () => settingsApi.update(localSettingsToBackend(nextSettings)), { silent: true, resync: true });
  }
  function setCampaigns(nextCampaigns) {
    if (typeof nextCampaigns === 'function') setCampaignsLocal((old) => nextCampaigns(old));
    else setCampaignsLocal(nextCampaigns);
  }
  function upsertCampaign(raw) {
    const localCampaign = { ...raw, id: raw.id || uid('camp'), createdAt: raw.createdAt || todayISO() };
    setCampaignsLocal((list) => list.some((c) => c.id === localCampaign.id) ? list.map((c) => c.id === localCampaign.id ? localCampaign : c) : [localCampaign, ...list]);
    apiTask('Saving campaign to backend', async () => {
      const payload = localCampaignToBackend(localCampaign);
      const saved = raw.id ? await marketingApi.update(raw.id, payload) : await marketingApi.create(payload);
      const mapped = backendCampaignToLocal(saved);
      setCampaignsLocal((list) => list.map((c) => c.id === localCampaign.id ? mapped : c));
      return mapped;
    }, { silent: true, resync: true });
    return localCampaign;
  }
  function deleteCampaign(id) { setCampaignsLocal((list) => list.filter((c) => c.id !== id)); apiTask('Deleting campaign from backend', () => marketingApi.remove(id), { silent: true, resync: true }); }

  const analytics = useMemo(() => {
    const paidOrders = orders.filter((o) => o.paid && o.status !== 'cancelled');
    const revenue = paidOrders.reduce((sum, order) => sum + safeNumber(order.total), 0);
    const discounts = orders.reduce((sum, order) => sum + safeNumber(order.discount), 0);
    const tax = orders.reduce((sum, order) => sum + safeNumber(order.tax), 0);
    const refunds = returns.reduce((sum, ret) => ['approved', 'refunded'].includes(ret.status) ? sum + safeNumber(ret.refundAmount) : sum, 0);
    const openOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length;
    const lowStock = products.filter((p) => safeNumber(p.stock) <= safeNumber(settings.lowStockThreshold) && p.available).length;
    const productSales = {}; const categorySales = {};
    orders.forEach((order) => order.items.forEach((item) => {
      productSales[item.name] = (productSales[item.name] || 0) + item.qty;
      const product = productsById[item.productId];
      if (product) categorySales[product.category] = (categorySales[product.category] || 0) + item.qty * item.price;
    }));
    return { revenue, discounts, tax, refunds, netRevenue: revenue - refunds, openOrders, lowStock, aov: paidOrders.length ? revenue / paidOrders.length : 0, productSales, categorySales };
  }, [orders, products, productsById, returns, settings.lowStockThreshold]);

  const value = {
    settings, setSettings, products, setProducts, categories, setCategories, visibleCategories, cart, cartItems, wishlist, orders, setOrders, returns, setReturns, team, customers, campaigns, setCampaigns, currentUser, savedAddresses, apiStatus,
    syncWithBackend, syncPublicData, syncAdminData, syncCustomerData,
    upsertProduct, setAvailability, deleteProduct, duplicateProduct,
    upsertCategory, deleteCategory, toggleCategory, resetCategories,
    addToCart, updateCartQty, removeFromCart, clearCart, toggleWishlist, saveForLater, cartTotals, placeOrder, startPaystackPayment, verifyPayment,
    upsertOrder, deleteOrder,
    upsertReturn, deleteReturn, requestReturn,
    upsertCustomer, deleteCustomer,
    upsertTeamUser, deleteTeamUser, login, loginWithGoogle, registerCustomer, updateCurrentUserProfile, changePassword, requestPasswordReset, resetPassword, refreshAccount, verifyEmail, resendVerification, changeEmail, downloadMyData, deleteMyAccount, exportCustomerData, eraseCustomer, upsertAddress, deleteAddress, logout,
    upsertCampaign, deleteCampaign,
    analytics
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
};
