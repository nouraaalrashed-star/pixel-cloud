import { useQueryClient } from "@tanstack/react-query";
import { getGetStoreCartQueryKey, useChangeStoreCart, useGetStoreCart, useListStoreProducts } from "@workspace/api-client-react";
import { PixelCloud } from "./PixelCloud";
import "./_group.css";

export function Storefront() {
  const client = useQueryClient();
  const catalog = useListStoreProducts({ query: { staleTime: 30_000, refetchOnWindowFocus: true } });
  const cart = useGetStoreCart({ query: { staleTime: 0, refetchInterval: 30_000, refetchOnWindowFocus: true, retry: 1 } });
  const mutation = useChangeStoreCart({
    mutation: {
      onSuccess: (data) => client.setQueryData(getGetStoreCartQueryKey(), data),
      onSettled: () => client.invalidateQueries({ queryKey: getGetStoreCartQueryKey() }),
    },
  });

  if (catalog.isLoading) return <main className="pc-store pc-status" aria-busy="true"><h1>pixel cloud</h1><p>Finding your frequency…</p></main>;
  if (catalog.isError || !catalog.data) return <main className="pc-store pc-status"><h1>Your space is a moment away.</h1><p role="alert">The collection couldn’t load. Please try again.</p><button className="pc-primary" onClick={() => void catalog.refetch()}>Try again</button></main>;
  if (!catalog.data.length) return <main className="pc-store pc-status"><h1>A little quiet here.</h1><p>The Pixel Cloud collection is being prepared. Payments are not available.</p><button className="pc-primary" onClick={() => void catalog.refetch()}>Refresh collection</button></main>;

  return <PixelCloud
    products={catalog.data.map((product) => ({ ...product, price: product.priceFils / 1000 }))}
    cart={cart.data}
    cartError={cart.isError}
    cartReady={!!cart.data && !cart.isError}
    busy={mutation.isPending || cart.isLoading}
    retryCart={() => void cart.refetch()}
    changeLine={async (productId, delta) => {
      await mutation.mutateAsync({ data: { productId, delta } });
    }}
  />;
}
