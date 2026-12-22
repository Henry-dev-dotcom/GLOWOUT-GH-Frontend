import { useStore } from '../../context/StoreContext';
import { Card, PageHero } from '../../components/Common';

function sections(type, store) {
  const name = store.settings.storeName || 'GlowOut gh';
  const email = store.settings.email || 'support@glowoutgh.com';
  if (type === 'privacy') {
    return {
      eyebrow: 'Legal',
      title: 'Privacy Policy',
      intro: `This policy explains what personal data ${name} collects, why, who it is shared with, how long it is kept and the rights you have under Ghana's Data Protection Act, 2012 (Act 843). ${name} is the data controller.`,
      blocks: [
        ['What we collect', `When you order, create an account or contact us: your name, email, phone number and delivery address, what you ordered and how you paid, and what you write to us. To keep accounts safe we also record the network address (IP) and device type when someone signs in, and failed sign-in attempts. If you turn on notifications, we keep the address your browser gives this device for them. We do not see or keep your card or Mobile Money PIN: Paystack handles payments.`],
        ['Why we use it', `To take, deliver and support your orders and returns (needed to fulfil our contract with you); to keep the shop and your account secure and prevent fraud (our legitimate interest); to keep accounting and tax records (a legal obligation); and, only if you agree, to send you offers. We do not sell your data.`],
        ['Who we share it with', `Only the services that run the shop: Paystack (payments), delivery couriers (name, phone and address for your delivery), Cloudflare (database and photo storage), Render and Vercel (hosting), Resend (sending our emails), Google, if you choose Google sign-in, and, if you turn on notifications, the service of your browser or phone that delivers them (Google, Apple, Mozilla or Microsoft), which cannot read them. Some of these store data outside Ghana, for example in the European Union and the United States; we use providers that protect it with security measures and contracts. We also share data where the law requires it.`],
        ['Cookies and storage', `We use three cookies that the shop needs to work: one keeps you signed in, one protects your forms against forgery, and one remembers that you have signed in on this browser before, so a stranger guessing your password cannot lock you out. Your cart and saved items are kept in your own browser. We use no advertising or tracking cookies.`],
        ['How long we keep it', `Orders and payment records: 6 years, for accounting and tax. If you delete your account earlier, those orders stay but your name, phone, email and address are removed from them. Your account and saved details: until you delete them. Sign-ups never confirmed by email, with no orders: 30 days. Messages to us: 12 months. Notifications: until you turn them off, sign out or delete your account; for an order you follow without an account, 90 days after its last change; for a sold-out product, until we tell you it is back, or 180 days. Security records (sign-ins, staff changes): 12 months. Password and email links: 7 days after they expire.`],
        ['Your rights', `You may see the data we hold about you, have it corrected, have it deleted, and object to marketing at any time. With an account, do it yourself in My account, Profile: Download my data, edit your details, or Delete my account. Without an account, email us from the address you ordered with and we will answer promptly. If you are not satisfied, you can complain to Ghana's Data Protection Commission (dataprotection.org.gh).`],
        ['Security', `Passwords are stored only as secure hashes, connections are encrypted, staff see only what their role needs, every staff change is logged, and accounts are locked after repeated wrong passwords. If a breach puts your data at risk, we will tell you and the Data Protection Commission.`],
        ['Changes', `We will post any change to this policy here, with its date.`],
        ['Contact', `For questions or data requests, email ${email}.`]
      ]
    };
  }
  return {
    eyebrow: 'Legal',
    title: 'Terms of Service',
    intro: `These terms govern your use of the ${name} website and your purchases from us. By placing an order you agree to these terms.`,
    blocks: [
      ['Orders', `An order is an offer to buy. We confirm orders once payment is received or, for cash on delivery, once the order is verified. We may decline or cancel an order if an item is unavailable, a pricing error occurs, or payment cannot be confirmed.`],
      ['Pricing & payment', `All prices are shown in Ghana Cedis (GH₵) and include applicable taxes where stated. Delivery fees are shown at checkout. We accept Mobile Money, card, bank transfer and, in selected areas, cash on delivery.`],
      ['Delivery', `Delivery times are estimates and may vary. Risk in the goods passes to you on delivery. Please provide accurate delivery details — we are not responsible for delays caused by incorrect information.`],
      ['Returns & refunds', `Eligible items may be returned in line with our Returns Policy. Used, damaged, altered or hygiene-sensitive items (such as opened skincare or worn wigs) may not be eligible. Approved refunds are made to your original payment method.`],
      ['Product information', `We work to describe products accurately, but colours and finishes may vary slightly from images. Products are intended for normal personal use; follow any usage or care instructions provided.`],
      ['Acceptable use', `You agree not to misuse the website, attempt to gain unauthorised access, or use it for unlawful purposes.`],
      ['Liability', `To the extent permitted by law, ${name} is not liable for indirect or consequential loss. Nothing in these terms limits rights you have under applicable consumer law.`],
      ['Changes', `We may update these terms from time to time. The version shown here applies to your current use of the site.`],
      ['Contact', `Questions about these terms? Email us at ${email}.`]
    ]
  };
}

export function LegalPage({ type = 'terms' }) {
  const store = useStore();
  const { eyebrow, title, intro, blocks } = sections(type, store);
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title}>{intro}</PageHero>
      <section className="pb-16">
        <div className="container-lux max-w-3xl space-y-5">
          {blocks.map(([heading, body]) => (
            <Card key={heading} className="p-6">
              <h2 className="font-display text-2xl font-normal text-gold">{heading}</h2>
              <p className="mt-3 leading-8 text-fg/80">{body}</p>
            </Card>
          ))}
          <p className="px-2 text-sm text-muted">Last updated {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}. This is a general template — have it reviewed by a qualified professional before launch to match your business and local law.</p>
        </div>
      </section>
    </>
  );
}
