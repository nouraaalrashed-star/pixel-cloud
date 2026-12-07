import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import {
  getGetStoreCartQueryKey,
  useChangeStoreCart,
  useGetStoreCart,
} from "@workspace/api-client-react";
import { getSupabaseClient } from "@/lib/supabase";
import { PixelCloud, type Product } from "./PixelCloud";
import "./_group.css";

type SupabaseProductRow = {
  id: string;
  name: string;
  category: string;
  price: number | string;
  description: string;
  image_url: string;
  created_at: string;
};

const PRODUCT_IMAGES_BY_NAME: Record<string, string> = {
  "halo 75": "images/pixel-cloud-hero.webp",
  "luna audio": "images/pixel-cloud-headset.webp",
  "drift": "images/pixel-cloud-mouse.webp",
  "echo studio": "images/pixel-cloud-mic.webp",
};

const PRODUCT_BADGES_BY_NAME: Record<string, string> = {
  "halo 75": "The signature",
  "luna audio": "Just arrived",
  "drift": "Light in motion",
  "echo studio": "Studio edit",
};

const PRODUCT_ORDER_BY_NAME: Record<string, number> = {
  "halo 75": 0,
  "luna audio": 1,
  "drift": 2,
  "echo studio": 3,
};

function resolveProductImage(name: string, imageUrl: string): string {
  const base = import.meta.env.BASE_URL;
  const matched = PRODUCT_IMAGES_BY_NAME[name.trim().toLowerCase()];
  if (matched) return `${base}${matched}`;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  const clean = imageUrl.replace(/^\/+/, "");
  return `${base}${clean}`;
}

function mapSupabaseProduct(row: SupabaseProductRow): Product {
  const key = row.name.trim().toLowerCase();
  return {
    id: row.id,
    name: row.name,
    detail: row.description,
    category: row.category,
    price: Number(row.price),
    image: resolveProductImage(row.name, row.image_url),
    badge: PRODUCT_BADGES_BY_NAME[key] ?? "",
  };
}

export function Storefront() {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    getSupabaseClient()
      .then(async (supabase) => {
        const { data } = await supabase.auth.getSession();
        if (active) {
          setUser(data.session?.user ?? null);
          setAuthReady(true);
        }
        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!active) return;
          const nextUser = session?.user ?? null;
          setUser(nextUser);
          setAuthReady(true);
          if (!nextUser) {
            client.removeQueries({ queryKey: ["supabase-favorites"] });
          } else {
            void client.invalidateQueries({ queryKey: ["supabase-favorites", nextUser.id] });
          }
        });
        unsubscribe = () => listener.subscription.unsubscribe();
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [client]);

  const catalog = useQuery({
    queryKey: ["supabase-products"],
    queryFn: async (): Promise<Product[]> => {
      const supabase = await getSupabaseClient();
      const { data, error } = await supabase
        .from("products")
        .select("id, name, category, price, description, image_url, created_at")
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      const mapped = (data as SupabaseProductRow[]).map(mapSupabaseProduct);
      return mapped.sort((a, b) => {
        const rankA = PRODUCT_ORDER_BY_NAME[a.name.trim().toLowerCase()] ?? 999;
        const rankB = PRODUCT_ORDER_BY_NAME[b.name.trim().toLowerCase()] ?? 999;
        return rankA - rankB;
      });
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const favoritesQuery = useQuery({
    queryKey: ["supabase-favorites", user?.id ?? null],
    enabled: !!user,
    queryFn: async (): Promise<string[]> => {
      if (!user) return [];
      const supabase = await getSupabaseClient();
      const { data, error } = await supabase
        .from("favorites")
        .select("product_id")
        .eq("user_id", user.id);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row: { product_id: string }) => row.product_id);
    },
    staleTime: 10_000,
  });

  const favoriteMutation = useMutation({
    mutationFn: async ({ productId, currentlyFavorite }: { productId: string; currentlyFavorite: boolean }) => {
      if (!user) throw new Error("Please log in to save favorites.");
      const supabase = await getSupabaseClient();
      if (currentlyFavorite) {
        const { error } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", productId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from("favorites")
          .insert({ user_id: user.id, product_id: productId });
        if (error && error.code !== "23505") throw new Error(error.message);
      }
      return { productId, currentlyFavorite };
    },
    onSuccess: ({ productId, currentlyFavorite }) => {
      if (!user) return;
      client.setQueryData<string[]>(["supabase-favorites", user.id], (prev = []) =>
        currentlyFavorite
          ? prev.filter((id) => id !== productId)
          : prev.includes(productId)
            ? prev
            : [...prev, productId],
      );
      void client.invalidateQueries({ queryKey: ["supabase-favorites", user.id] });
    },
  });

  const cart = useGetStoreCart({
    query: { staleTime: 0, refetchInterval: 30_000, refetchOnWindowFocus: true, retry: 1 },
  });
  const mutation = useChangeStoreCart({
    mutation: {
      onSuccess: (data) => client.setQueryData(getGetStoreCartQueryKey(), data),
      onSettled: () => client.invalidateQueries({ queryKey: getGetStoreCartQueryKey() }),
    },
  });

  const signIn = async (email: string, password: string) => {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (data.user) {
      setUser(data.user);
      void client.invalidateQueries({ queryKey: ["supabase-favorites", data.user.id] });
    }
  };

  const signUp = async (email: string, password: string): Promise<{ needsConfirmation: boolean }> => {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw new Error(error.message);
    if (data.session?.user) {
      setUser(data.session.user);
      void client.invalidateQueries({ queryKey: ["supabase-favorites", data.session.user.id] });
      return { needsConfirmation: false };
    }
    return { needsConfirmation: true };
  };

  const signOut = async () => {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    setUser(null);
    client.removeQueries({ queryKey: ["supabase-favorites"] });
  };

  if (catalog.isLoading) {
    return (
      <main className="pc-store pc-status" aria-busy="true">
        <h1>pixel cloud</h1>
        <p>Finding your frequency…</p>
      </main>
    );
  }
  if (catalog.isError || !catalog.data) {
    return (
      <main className="pc-store pc-status">
        <h1>Your space is a moment away.</h1>
        <p role="alert">The collection couldn’t load. Please try again.</p>
        <button className="pc-primary" onClick={() => void catalog.refetch()}>
          Try again
        </button>
      </main>
    );
  }

  const favorites = user ? (favoritesQuery.data ?? []) : [];

  return (
    <PixelCloud
      products={catalog.data}
      cart={cart.data}
      cartError={cart.isError}
      cartReady={!!cart.data && !cart.isError}
      busy={mutation.isPending || cart.isLoading}
      retryCart={() => void cart.refetch()}
      changeLine={async (productId, delta) => {
        await mutation.mutateAsync({ data: { productId, delta } });
      }}
      userEmail={user?.email ?? null}
      authReady={authReady}
      favorites={favorites}
      favoritesBusy={favoriteMutation.isPending}
      onToggleFavorite={async (productId, currentlyFavorite) => {
        await favoriteMutation.mutateAsync({ productId, currentlyFavorite });
      }}
      onSignIn={signIn}
      onSignUp={signUp}
      onSignOut={signOut}
    />
  );
}
