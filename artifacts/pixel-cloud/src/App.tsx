import { type ReactNode, useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';
import { Storefront } from './store/Storefront';
import { MerchantCatalog } from './merchant/MerchantCatalog';
import { SignInPage, SignUpPage } from './merchant/AuthPages';

const queryClient = new QueryClient();

// REQUIRED — copy verbatim.
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// REQUIRED — copy verbatim. Empty in dev, auto-set in prod.
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#6E5A9E',
    colorForeground: '#3f3558',
    colorMutedForeground: '#6f6884',
    colorDanger: '#b0435e',
    colorBackground: '#F8F8FB',
    colorInput: '#ffffff',
    colorInputForeground: '#3f3558',
    colorNeutral: '#3f3558',
    fontFamily: "'DM Sans', sans-serif",
    borderRadius: '14px',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#F8F8FB] rounded-[26px] w-[440px] max-w-full overflow-hidden border border-[#C7CBD4] shadow-[0_24px_60px_rgba(81,65,116,0.16)]',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#4f3f7a] font-[Manrope] font-bold tracking-tight text-2xl',
    headerSubtitle: 'text-[#6f6884]',
    socialButtonsBlockButtonText: 'text-[#3f3558] font-semibold',
    formFieldLabel: 'text-[#3f3558] font-semibold',
    footerActionLink: 'text-[#6E5A9E] font-bold underline-offset-4 hover:underline',
    footerActionText: 'text-[#6f6884]',
    dividerText: 'text-[#6f6884]',
    identityPreviewEditButton: 'text-[#6E5A9E]',
    formFieldSuccessText: 'text-[#3d7a5c]',
    alertText: 'text-[#3f3558]',
    logoBox: 'justify-center h-12',
    logoImage: 'h-12 w-auto',
    socialButtonsBlockButton: 'bg-white border border-[#C7CBD4] rounded-full',
    formButtonPrimary: 'bg-[#6E5A9E] hover:bg-[#5d4b8b] text-[#F3F4F7] rounded-full shadow-none',
    formFieldInput: 'bg-white border-[#C7CBD4] text-[#3f3558] rounded-xl',
    footerAction: 'justify-center',
    dividerLine: 'bg-[#d9d4e4]',
    alert: 'bg-[#efe9f8] border border-[#d6cbec]',
    otpCodeFieldInput: 'border-[#C7CBD4] text-[#3f3558]',
    formFieldRow: 'gap-2',
    main: 'gap-5',
  },
};

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Storefront} />
        <Route path="/merchant" component={MerchantCatalog} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Merchant sign in', subtitle: 'Open the Pixel Cloud catalog studio' } },
        signUp: { start: { title: 'Create your account', subtitle: 'Merchant access is granted separately by the store owner' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
